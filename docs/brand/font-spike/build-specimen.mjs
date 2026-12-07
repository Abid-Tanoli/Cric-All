// Builds the CricAll font test page with the exact Fontsource woff2 files inlined.
// Usage: node build-specimen.mjs <folder with unpacked Fontsource packages> <out.html>. Package versions: 5.3.0.
import fs from 'node:fs'
import path from 'node:path'

const FONTS_DIR = process.argv[2]
const OUT = process.argv[3]
const f = (pkg, file) => path.join(FONTS_DIR, pkg, 'package', 'files', file)
const faces = [
  ['Atkinson Next', f('fontsource-variable-atkinson-hyperlegible-next-5.3.0', 'atkinson-hyperlegible-next-latin-wght-normal.woff2'), '200 800'],
  ['Inter Test', f('fontsource-variable-inter-5.3.0', 'inter-latin-wght-normal.woff2'), '100 900'],
  ['Big Shoulders Test', f('fontsource-variable-big-shoulders-display-5.3.0', 'big-shoulders-display-latin-wght-normal.woff2'), '100 900'],
  ['Barlow SC Test', f('fontsource-barlow-semi-condensed-5.3.0', 'barlow-semi-condensed-latin-700-normal.woff2'), '700'],
  ['Sofia SC Test', f('fontsource-variable-sofia-sans-condensed-5.3.0', 'sofia-sans-condensed-latin-wght-normal.woff2'), '1 1000'],
  ['Urdu One', f('fontsource-variable-noto-naskh-arabic-5.3.0', 'noto-naskh-arabic-arabic-wght-normal.woff2'), '400 700'],
  ['Urdu Two', f('fontsource-variable-noto-nastaliq-urdu-5.3.0', 'noto-nastaliq-urdu-arabic-wght-normal.woff2'), '400 700'],
  ['Urdu Three', f('fontsource-gulzar-5.3.0', 'gulzar-arabic-400-normal.woff2'), '400'],
]
const fontCss = faces
  .map(([name, file, weight]) => {
    const b64 = fs.readFileSync(file).toString('base64')
    return `@font-face{font-family:"${name}";src:url(data:font/woff2;base64,${b64}) format("woff2");font-weight:${weight};font-style:normal;font-display:swap}`
  })
  .join('\n')
const kb = (file) => Math.round(fs.statSync(file).size / 1024)
const size = Object.fromEntries(faces.map(([n, file]) => [n, kb(file)]))

const html = `<title>CricAll Font Test</title>
<meta name="claude:viewport-fit-sides" content="cover">
<style>
${fontCss}
/* Layout: one narrow column, phone first: the test is run on a phone. */
:root {
  --page: #f7f9fc; --sheet: #ffffff; --ink: #14213d; --soft: #4f5b72; --rule: #dfe4ee;
  --tape: #ffc20e; --on-tape: #14213d; --link: #1f4fd1; --good: #1e7d4f; --bad: #d7263d;
  --ui: "Atkinson Next", "Atkinson Hyperlegible", system-ui, sans-serif;
}
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --page:#0e1729; --sheet:#16213a; --ink:#eef2f8; --soft:#b3bdd0; --rule:#2a3758; --link:#8fb0ff; --good:#5fd39a; --bad:#ff8a98; color-scheme: dark; } }
:root[data-theme="dark"] { --page:#0e1729; --sheet:#16213a; --ink:#eef2f8; --soft:#b3bdd0; --rule:#2a3758; --link:#8fb0ff; --good:#5fd39a; --bad:#ff8a98; color-scheme: dark; }
body { background: var(--page); color: var(--ink); font-family: var(--ui); font-size: 16px; line-height: 1.5; }
main { max-width: 42rem; margin-inline: auto; padding-block: 2rem 4rem; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); display: flex; flex-direction: column; gap: 2.25rem; }
h1, h2 { margin: 0; line-height: 1.2; text-wrap: balance; }
h1 { font-size: 1.75rem; } h2 { font-size: 1.25rem; }
p { margin: 0; }
.soft { color: var(--soft); }
section { display: flex; flex-direction: column; gap: 0.875rem; }
.card { background: var(--sheet); border: 1px solid var(--rule); border-radius: 12px; padding: 1rem; display: flex; flex-direction: column; gap: 0.75rem; }
button { font: inherit; font-weight: 700; min-height: 48px; padding: 0 1.25rem; border-radius: 10px; border: 0; background: var(--tape); color: var(--on-tape); cursor: pointer; box-shadow: inset 0 -3px 0 rgba(20,33,61,0.25); }
button:focus-visible { outline: 3px solid var(--link); outline-offset: 2px; }
button.ghost { background: transparent; color: var(--ink); border: 2px solid var(--rule); box-shadow: none; }
.score-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 0.75rem; padding-block: 0.5rem; border-top: 1px solid var(--rule); }
.score-row:first-of-type { border-top: 0; }
.score-name { display: flex; flex-direction: column; font-size: 0.875rem; color: var(--soft); min-width: 0; }
.score-name b { color: var(--ink); font-size: 1rem; }
.score { font-size: 3rem; line-height: 1; text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.score small { font-family: var(--ui); font-size: 0.875rem; color: var(--soft); margin-left: 0.25rem; }
.verdict { font-weight: 700; }
.ok { color: var(--good); } .no { color: var(--bad); }
.para { font-size: 1rem; }
.conf { font-size: 1.75rem; letter-spacing: 0.04em; }
.field { display: flex; flex-direction: column; gap: 0.375rem; }
.field label { font-weight: 700; }
.field .box { min-height: 52px; border: 2px solid #64748b; border-radius: 10px; display: flex; align-items: center; padding: 0 0.75rem; color: var(--soft); background: var(--sheet); }
.urdu { font-size: 1.0625rem; line-height: 2.1; direction: rtl; text-align: right; }
.tally { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
.count { font-variant-numeric: tabular-nums; font-weight: 700; min-width: 2ch; }
table { border-collapse: collapse; width: 100%; font-size: 0.9375rem; font-variant-numeric: tabular-nums; }
th, td { text-align: left; padding: 0.5rem 0.5rem; border-bottom: 1px solid var(--rule); vertical-align: top; }
.tablewrap { overflow-x: auto; }
</style>

<main>
  <header style="display:flex;flex-direction:column;gap:0.5rem">
    <h1>CricAll font test</h1>
    <p class="soft">Yahan wohi font files hain jo app mein jayengi. Score wala hissa aap khud dekhein; Urdu wala hissa 3-5 logon ko phone par dikha kar poochhein: "Kaunsi line sab se aasani se parhi?"</p>
  </header>

  <section aria-labelledby="s1">
    <h2 id="s1">1. Score: kya hindse hilte hain?</h2>
    <p class="soft">"Next ball" dabaein aur dekhein: jin fonts mein tabular hindse nahi, un ka score daayen kinare par aage peeche hota hai.</p>
    <div class="card" id="scores">
      ${[
        ['Big Shoulders Test', 'Big Shoulders Display', 'Tabular hindse nahi', false],
        ['Barlow SC Test', 'Barlow Semi Condensed', 'Tabular hindse hain', true],
        ['Sofia SC Test', 'Sofia Sans Condensed', 'Tabular hindse hain', true],
        ['Atkinson Next', 'Atkinson Hyperlegible Next (bold)', 'Tabular hindse hain', true],
      ]
        .map(
          ([fam, label, note, ok]) => `<div class="score-row">
        <div class="score-name"><b>${label}</b><span class="verdict ${ok ? 'ok' : 'no'}">${note}</span><span>${size[fam]} KB</span></div>
        <div class="score" style="font-family:'${fam}', sans-serif;font-weight:${fam === 'Atkinson Next' ? 800 : 700}"><span data-runs>186/4</span><small data-overs>(19.3 ov)</small></div>
      </div>`,
        )
        .join('\n      ')}
      <div style="display:flex;gap:0.75rem;flex-wrap:wrap">
        <button type="button" id="next-ball">Next ball</button>
        <button type="button" class="ghost" id="reset-ball">Reset</button>
      </div>
    </div>
  </section>

  <section aria-labelledby="s2">
    <h2 id="s2">2. Parhne wala text</h2>
    <div class="card">
      <b>Atkinson Hyperlegible Next</b>
      <p class="para" style="font-family:'Atkinson Next'">Model Town CC need 23 runs from 14 balls. Start a match, add players, follow live.</p>
      <p class="conf" style="font-family:'Atkinson Next'">Il1 O0 rn m 5S 8B</p>
      <span class="soft">${size['Atkinson Next']} KB · tabular hindse hain</span>
    </div>
    <div class="card">
      <b>Inter</b>
      <p class="para" style="font-family:'Inter Test'">Model Town CC need 23 runs from 14 balls. Start a match, add players, follow live.</p>
      <p class="conf" style="font-family:'Inter Test'">Il1 O0 rn m 5S 8B</p>
      <span class="soft">${size['Inter Test']} KB · tabular hindse hain</span>
    </div>
    <p class="soft">Dekhein: "Il1" aur "O0" mein kaunsa font teenon haroof alag dikhata hai.</p>
  </section>

  <section aria-labelledby="s3">
    <h2 id="s3">3. Urdu madad line (logon se poochhein)</h2>
    <p class="soft">Naam chhupaye gaye hain taake raye par asar na ho. Har shakhs ke jawab par us font ka button dabaein; ginti isi phone par yaad rehti hai.</p>
    ${['Urdu One', 'Urdu Two', 'Urdu Three']
      .map(
        (fam, i) => `<div class="card">
      <b>Font ${i + 1}</b>
      <div class="field">
        <label>Team name</label>
        <div class="box">Model Town CC</div>
        <p class="urdu" lang="ur" style="font-family:'${fam}', serif">ٹیم کا نام لکھیں</p>
      </div>
      <p class="urdu" lang="ur" style="font-family:'${fam}', serif">انٹرنیٹ بند ہے۔ اسکور محفوظ ہے، نیٹ آنے پر خود بھیج دیا جائے گا۔</p>
      <p class="urdu" lang="ur" style="font-family:'${fam}', serif">کیا آپ یہ میچ ختم کرنا چاہتے ہیں؟</p>
      <div class="tally"><button type="button" data-vote="${i + 1}">Is ko chuna</button><span>Ginti: <span class="count" data-count="${i + 1}">0</span></span></div>
    </div>`,
      )
      .join('\n    ')}
    <button type="button" class="ghost" id="reset-votes" style="align-self:flex-start">Ginti saaf karein</button>
  </section>

  <section aria-labelledby="s4">
    <h2 id="s4">4. Naap (Fontsource files)</h2>
    <div class="tablewrap"><table>
      <thead><tr><th>Font</th><th>Kaam</th><th>File</th><th>Tabular hindse</th></tr></thead>
      <tbody>
        <tr><td>Atkinson Hyperlegible Next</td><td>UI text</td><td>${size['Atkinson Next']} KB (variable 200-800)</td><td class="ok">Haan</td></tr>
        <tr><td>Inter</td><td>UI text (doosra option)</td><td>${size['Inter Test']} KB (variable)</td><td class="ok">Haan</td></tr>
        <tr><td>Barlow Semi Condensed 700</td><td>Score</td><td>${size['Barlow SC Test']} KB (ek weight)</td><td class="ok">Haan</td></tr>
        <tr><td>Sofia Sans Condensed</td><td>Score</td><td>${size['Sofia SC Test']} KB (variable 1-1000)</td><td class="ok">Haan</td></tr>
        <tr><td>Big Shoulders Display</td><td>Score / wordmark</td><td>${size['Big Shoulders Test']} KB</td><td class="no">Nahi</td></tr>
        <tr><td>Font 1 (Urdu)</td><td>Form madad</td><td>${size['Urdu One']} KB</td><td>—</td></tr>
        <tr><td>Font 2 (Urdu)</td><td>Form madad</td><td>${size['Urdu Two']} KB</td><td>—</td></tr>
        <tr><td>Font 3 (Urdu)</td><td>Form madad</td><td>${size['Urdu Three']} KB</td><td>—</td></tr>
      </tbody>
    </table></div>
    <p class="soft">Urdu font sirf us page par download hota hai jahan Urdu line ho.</p>
  </section>
</main>

<script>
(function () {
  var balls = [1, 0, 4, 1, 6, 0, 2, 1, 4, 1];
  var start = { runs: 186, wkts: 4, balls: 117 };
  var state = { runs: start.runs, wkts: start.wkts, balls: start.balls, i: 0 };
  function render() {
    var overs = Math.floor(state.balls / 6) + '.' + (state.balls % 6);
    document.querySelectorAll('[data-runs]').forEach(function (el) { el.textContent = state.runs + '/' + state.wkts; });
    document.querySelectorAll('[data-overs]').forEach(function (el) { el.textContent = '(' + overs + ' ov)'; });
  }
  document.getElementById('next-ball').addEventListener('click', function () {
    state.runs += balls[state.i % balls.length]; state.balls += 1; state.i += 1;
    if (state.i % 7 === 0) state.wkts = Math.min(9, state.wkts + 1);
    render();
  });
  document.getElementById('reset-ball').addEventListener('click', function () {
    state = { runs: start.runs, wkts: start.wkts, balls: start.balls, i: 0 }; render();
  });
  var KEY = 'cricall-urdu-font-votes';
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }
  var votes = load();
  function show() { document.querySelectorAll('[data-count]').forEach(function (el) { el.textContent = votes[el.getAttribute('data-count')] || 0; }); }
  document.querySelectorAll('[data-vote]').forEach(function (b) {
    b.addEventListener('click', function () { var k = b.getAttribute('data-vote'); votes[k] = (votes[k] || 0) + 1; save(votes); show(); });
  });
  document.getElementById('reset-votes').addEventListener('click', function () { votes = {}; save(votes); show(); });
  show();
})();
</script>
`
fs.writeFileSync(OUT, html)
console.log('wrote', OUT, Math.round(fs.statSync(OUT).size / 1024), 'KB')
