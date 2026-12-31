# Licences of data, models and fonts

Read on 2026-12-31.

## In this product
| What | Licence | Source |
|---|---|---|
| `models/finder.onnx` (PP-OCRv5 mobile text finder by PaddlePaddle) | Apache 2.0, stated on its page as "license: apache-2.0". Text in `models/LICENSE-Apache-2.0.txt`. We did not change the model | https://huggingface.co/PaddlePaddle/PP-OCRv5_mobile_det_onnx |
| `models/reader.onnx` (PP-OCRv5 English mobile reader by PaddlePaddle), and its list of letters, taken from its settings | The same | https://huggingface.co/PaddlePaddle/en_PP-OCRv5_mobile_rec_onnx |
| Gabarito | SIL Open Font License 1.1, `licenses/Gabarito-OFL.txt` | https://github.com/naipefoundry/gabarito |
| Instrument Sans | SIL Open Font License 1.1, `licenses/InstrumentSans-OFL.txt` | https://github.com/Instrument/instrument-sans |
| The sample workspace, `public/sample-statement.pdf` and every page used in the tests | Made up by us | |

Sha256 of the models: finder `a431985659dc921974177a95adcfbb90fd9e51989a5e04d70d0b75f597b6e61d`, reader `b5f833dfc5d0eb71da397b4efa06ebeee9b431b690a47d6af40d77d8eabc557f`.

## State laws
We wrote short summaries and rules from the states' own text. No copy of the text is in this product. The links are in `src/engine/law.ts` and on the "State laws" page.

| State | Law | Read at |
|---|---|---|
| Arizona | A.R.S. 44-1798 to 44-1798.04 | https://www.azleg.gov |
| Kansas | K.S.A. 44-341 to 44-347 | https://ksrevisor.gov |
| Maryland | Labor and Employment 3-601 to 3-607 | https://mgaleg.maryland.gov |
| Minnesota | Minn. Stat. 325E.37 and 181.145 | https://www.revisor.mn.gov |
| South Carolina | S.C. Code 39-65-10 to 39-65-80 | https://www.scstatehouse.gov |

**Visiting again:** Arizona's site asks automated visitors to wait 120 seconds between pages. We opened five pages faster than that by mistake. Read it in a browser from now on.
