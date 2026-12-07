# Font spike (plan task 1.1)

Tareekh: 2 Dec 2026 · Rasta B (Tape Ball) · Plan: [03-PLAN.md](03-PLAN.md)

**Sawal:** kya chune hue fonts mein barabar chaurai ke hindse (tabular figures, `tnum`) hain, taake live score badalne par number na hilein? File kitni bari? Phone par kaise lagte hain?

**Tareeqa:** wohi files jo app mein jayengi (Fontsource npm packages, v5.3.0, Latin ya Arabic subset, woff2). `fontkit` se OpenType features aur har hindse ki chaurai naapi. Phir ek test page (font test artifact) 360px par browser mein khola, "Next ball" se score badla, aur 48px par teen score ki chaurai naapi.

## Natije

| Font | Kaam | File | `tnum` | 48px par "111/1" / "186/4" / "888/8" |
|---|---|---|---|---|
| **Atkinson Hyperlegible Next** (variable 200-800) | UI text | 33 KB | Haan | 143.6 / 143.6 / 143.6 px |
| Inter (variable) | UI (doosra option) | 47 KB | Haan | — |
| **Barlow Semi Condensed 700** | Score | 23 KB | Haan | 121.4 / 121.4 / 121.4 px |
| Sofia Sans Condensed (variable 1-1000) | Score (backup) | 40 KB | Haan | 116.8 / 116.8 / 116.8 px |
| Roboto Condensed (variable) | Score | 50 KB | Haan | — |
| Big Shoulders Display | Score | 35 KB | **Nahi** | **63.1 / 92.1 / 100.8 px** |
| Big Shoulders (naya, opsz) | Score | 57 KB | Nahi | — |
| Oswald | Score | 28 KB | Nahi | — |
| League Gothic | Score | 18 KB | Nahi | — |
| Noto Naskh Arabic (Urdu) | Form madad | 91 KB | — | — |
| Noto Nastaliq Urdu | Form madad | 233 KB | — | — |
| Gulzar | Form madad | 203 KB | — | — |

Big Shoulders ka score 48px par 38px tak chaura-patla hota hai: har run par number daayen kinare par khiskta hai. Live scoreboard ke liye yeh nahi chalega.

Atkinson mein I, l aur 1 teeno ki chaurai alag (392 / 262 / 407) aur 0 aur O alag shakal; Inter mein I aur l takreeban ek jaise (550 / 496). Kam parhe likhe users ke liye Atkinson behtar.

## Sifarish (aap ki haan baqi, F4)
- **UI text: Atkinson Hyperlegible Next** (variable, ek file, 33 KB Latin).
- **Score aur bari headings: Barlow Semi Condensed 700** (23 KB). Agar headings ke liye kai weight chahiyein to Sofia Sans Condensed (ek variable file, 40 KB).
- **Big Shoulders sirf wordmark ka khayal** ho sakta hai (logo ke haroof, jo kabhi badalte nahi), score mein nahi.
- **Urdu:** teeno ka faisla asli logon se (task 1.2). Urdu font sirf us page par download ho jahan Urdu line ho (Fontsource ki `unicode-range`); Nastaliq ko ~2.1 line-height chahiye.
- Kul (Latin): Atkinson 33 + Barlow 23 = **56 KB**, aaj ke Google Fonts (Inter + Rajdhani, CSS + kai files) se kam, aur offline bhi.

## Dobara chalana
`docs/brand/font-spike/`: `measure.mjs` (features aur chaurai) aur `build-specimen.mjs` (test page, fonts andar). Fontsource packages `npm pack` se ek alag folder mein kholein, phir `node measure.mjs <folder>` aur `node build-specimen.mjs <folder> out.html`.
