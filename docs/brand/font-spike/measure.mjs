// Needs fontkit (npm i fontkit@2 in a scratch folder). Usage: node measure.mjs <folder with unpacked Fontsource packages>
import * as fontkit from 'fontkit'
import fs from 'node:fs'
import path from 'node:path'
const dir = process.argv[2]
for (const d of fs.readdirSync(dir).filter((x) => fs.statSync(path.join(dir, x)).isDirectory())) {
  const files = path.join(dir, d, 'package', 'files')
  if (!fs.existsSync(files)) continue
  const pick = fs.readdirSync(files).find((x) => /-latin-(wght-normal|wdth-normal|standard-normal|700-normal)\.woff2$/.test(x)) || fs.readdirSync(files).find((x) => /-latin-.*normal\.woff2$/.test(x))
  if (!pick) continue
  const f = fontkit.openSync(path.join(files, pick))
  const feats = f.availableFeatures || []
  const digits = [...'0123456789'].map((c) => f.glyphForCodePoint(c.charCodeAt(0)).advanceWidth)
  const tab = feats.includes('tnum') ? [...new Set(f.layout('0123456789', ['tnum']).positions.map((p) => p.xAdvance))] : null
  const axes = f.variationAxes ? Object.entries(f.variationAxes).map(([k, v]) => `${k} ${v.min}-${v.max}`).join(', ') : 'static'
  const kb = Math.round(fs.statSync(path.join(files, pick)).size / 1024)
  // condensedness: average digit width / unitsPerEm
  const avg = (tab ? tab[0] : digits.reduce((a, b) => a + b) / 10) / f.unitsPerEm
  console.log(`${d.replace(/^fontsource-(variable-)?/, '').replace(/-5\..*$/, '').padEnd(26)} ${pick.padEnd(46)} ${String(kb).padStart(3)}KB  axes: ${axes.padEnd(24)} tnum: ${tab ? 'YES ' + tab.join('/') : 'no  (default ' + (new Set(digits).size === 1 ? 'tabular' : 'proportional') + ')'}  digit width ${avg.toFixed(2)}em`)
}
