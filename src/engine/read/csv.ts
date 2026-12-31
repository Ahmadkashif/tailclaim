/** One line of a comma file. Quotes may hold commas. */
export function csvLine(line: string) {
  const out: string[] = []; let cell = '', quoted = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]!
    if (quoted) { if (c === '"') { if (line[i + 1] === '"') { cell += '"'; i++ } else quoted = false } else cell += c }
    else if (c === '"' && !cell.trim()) { quoted = true; cell = '' }
    else if (c === ',') { out.push(cell.trim()); cell = '' }
    else cell += c
  }
  return [...out, cell.trim()]
}
