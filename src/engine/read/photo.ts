import fs from 'node:fs'
import path from 'node:path'
import type * as Ort from 'onnxruntime-node'
import sharp from 'sharp'
import type { Word } from './types.ts'

// PP-OCRv5 text finder and English reader (Apache 2.0). They run on this server. Pictures are never sent anywhere.
type Loaded = { ort: typeof Ort; finder: Ort.InferenceSession; reader: Ort.InferenceSession; letters: string[] }
let loaded: Promise<Loaded> | null = null
export const modelDir = () => process.env.TAILCLAIM_MODELS ?? path.join(process.cwd(), 'models')

export function loadModels(): Promise<Loaded> {
  loaded ??= (async () => {
    // The library can send usage data to Microsoft. This turns that off, and it must happen before the library loads.
    process.env.ORT_DISABLE_TELEMETRY = '1'
    const ort = await import('onnxruntime-node'), dir = modelDir()
    const open = (f: string) => ort.InferenceSession.create(path.join(dir, f), { intraOpNumThreads: 2, interOpNumThreads: 1, logSeverityLevel: 3 })
    return { ort, finder: await open('finder.onnx'), reader: await open('reader.onnx'), letters: JSON.parse(fs.readFileSync(path.join(dir, 'reader-letters.json'), 'utf8')) as string[] }
  })()
  loaded.catch(() => { loaded = null })
  return loaded
}

type Raw = { data: Buffer; w: number; h: number }
type Box = { x0: number; y0: number; x1: number; y1: number }
const LONG = 1920

/** Words from a picture of a printed page. `angle` is how far the page was turned to make its lines level. */
export async function photoWords(image: Buffer, page = 1): Promise<{ words: Word[]; width: number; height: number; angle: number; picture: Buffer }> {
  // Follow the camera's own "this way up" note, and keep the size in bounds.
  const upright = await sharp(image, { limitInputPixels: 60e6 }).rotate().flatten({ background: '#fff' }).resize(2600, 2600, { fit: 'inside', withoutEnlargement: true }).png({ compressionLevel: 1 }).toBuffer()
  let picture = upright, angle = 0, found = await find(upright)
  const lean = slope(found.boxes)
  if (Math.abs(lean) > 0.25) {
    angle = -lean
    picture = await sharp(upright).rotate(angle, { background: '#fff' }).png({ compressionLevel: 1 }).toBuffer()
    found = await find(picture)
  }
  const full = await raw(picture), words: Word[] = []
  for (const b of found.boxes) words.push(...await readBox(full, b.box, page))
  return { words, width: full.w, height: full.h, angle, picture }
}

async function raw(image: Buffer, w?: number, h?: number): Promise<Raw> {
  const s = sharp(image); if (w && h) s.resize(w, h, { fit: 'fill' })
  const { data, info } = await s.toColourspace('srgb').removeAlpha().raw().toBuffer({ resolveWithObject: true })
  return { data, w: info.width, h: info.height }
}

type Found = { boxes: { box: Box; tilt: number; long: number }[] }
async function find(image: Buffer): Promise<Found> {
  const { ort, finder } = await loadModels(), m = await sharp(image).metadata()
  const k = Math.min(LONG / Math.max(m.width!, m.height!), 1.6), W = Math.max(32, Math.round((m.width! * k) / 32) * 32), H = Math.max(32, Math.round((m.height! * k) / 32) * 32)
  const { data } = await raw(image, W, H), x = new Float32Array(3 * H * W), mean = [0.485, 0.456, 0.406], sd = [0.229, 0.224, 0.225]
  for (let c = 0; c < 3; c++) for (let i = 0; i < H * W; i++) x[c * H * W + i] = (data[i * 3 + 2 - c]! / 255 - mean[c]!) / sd[c]!
  const p = (await finder.run({ [finder.inputNames[0]!]: new ort.Tensor('float32', x, [1, 3, H, W]) }))[finder.outputNames[0]!]!.data as Float32Array
  const seen = new Uint8Array(H * W), boxes: Found['boxes'] = [], sx = m.width! / W, sy = m.height! / H, stack: number[] = []
  for (let s = 0; s < H * W; s++) {
    if (seen[s] || p[s]! < 0.3) continue
    let n = 0, sum = 0, x0 = W, x1 = 0, y0 = H, y1 = 0, mx = 0, my = 0, xx = 0, xy = 0
    stack.push(s); seen[s] = 1
    while (stack.length) {
      const i = stack.pop()!, cx = i % W, cy = (i / W) | 0
      n++; sum += p[i]!; mx += cx; my += cy; xx += cx * cx; xy += cx * cy
      if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (cy < y0) y0 = cy; if (cy > y1) y1 = cy
      for (const j of [cx > 0 ? i - 1 : -1, cx < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < H * W && !seen[j] && p[j]! >= 0.3) { seen[j] = 1; stack.push(j) }
    }
    if (n < 12 || sum / n < 0.55) continue
    const w = x1 - x0 + 1, h = y1 - y0 + 1, tilt = (xy / n - (mx / n) * (my / n)) / (xx / n - (mx / n) ** 2 || 1)
    // The model marks the middle of the letters. Grow the box back to their full size.
    const grow = ((w * h) / (2 * (w + h))) * 1.6
    boxes.push({ tilt, long: w / h, box: { x0: Math.max(0, (x0 - grow) * sx), y0: Math.max(0, (y0 - grow) * sy), x1: Math.min(m.width!, (x1 + 1 + grow) * sx), y1: Math.min(m.height!, (y1 + 1 + grow) * sy) } })
  }
  return { boxes }
}

/** How far the lines lean, in degrees: the middle value over the long pieces of text. */
function slope(boxes: Found['boxes']) {
  const t = boxes.filter((b) => b.long > 4).map((b) => (Math.atan(b.tilt) * 180) / Math.PI).sort((a, b) => a - b)
  return t.length < 5 ? 0 : t[t.length >> 1]!
}

const RH = 48
async function readBox(full: Raw, b: Box, page: number): Promise<Word[]> {
  const { ort, reader, letters } = await loadModels()
  const left = Math.floor(b.x0), top = Math.floor(b.y0), width = Math.min(full.w - left, Math.ceil(b.x1 - b.x0)), height = Math.min(full.h - top, Math.ceil(b.y1 - b.y0))
  if (width < 4 || height < 6 || height > width * 4) return []
  const w = Math.max(16, Math.min(3200, Math.round((RH * width) / height))), W = Math.max(w, 320)
  const data = await sharp(full.data, { raw: { width: full.w, height: full.h, channels: 3 } }).extract({ left, top, width, height }).resize(w, RH, { fit: 'fill' }).raw().toBuffer()
  const x = new Float32Array(3 * RH * W)
  for (let c = 0; c < 3; c++) for (let y = 0; y < RH; y++) for (let k = 0; k < w; k++) x[c * RH * W + y * W + k] = data[(y * w + k) * 3 + 2 - c]! / 127.5 - 1
  const out = (await reader.run({ [reader.inputNames[0]!]: new ort.Tensor('float32', x, [1, 3, RH, W]) }))[reader.outputNames[0]!]!
  const p = out.data as Float32Array, steps = out.dims[1]!, classes = out.dims[2]!, step = (W / steps) * (width / w)
  const words: Word[] = []; let last = 0, word = '', from = 0, to = 0, sure = 1
  const end = () => { if (word) words.push({ text: word, x0: left + from * step, x1: left + (to + 1) * step, y0: b.y0, y1: b.y1, page, sure }); word = ''; sure = 1 }
  for (let t = 0; t < steps; t++) {
    let best = 0, v = -1
    for (let c = 0; c < classes; c++) { const q = p[t * classes + c]!; if (q > v) { v = q; best = c } }
    if (best && best !== last) {
      const ch = letters[best] ?? ''
      if (/^\s*$/.test(ch)) end()
      else { if (!word) from = t; word += ch; to = t; sure = Math.min(sure, v) }
    } else if (best) to = t
    last = best
  }
  end()
  return words
}
