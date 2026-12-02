# Designer ko logo ka kaam dena

Tareekh: 2 Dec 2026 · Faisla F2: logo **designer** banayega, brief se · Plan: [03-PLAN.md](03-PLAN.md) task 1.3

## 1. Designer ko kya dena hai
- **PDF:** [CricAll-Logo-Brief.pdf](CricAll-Logo-Brief.pdf) (5 pages, A4). WhatsApp ya email par seedha bhej sakte hain.
- **Ya link:** logo brief ka artifact (link chat mein). Abhi sirf aap khol sakte hain; designer ko dene se pehle page ke **Share** menu se share karein.
- Designer wala brief English mein hai, aur us mein andar ke repo links ya AI prompts nahi hain. Poora andar wala brief: [02-BRAND-BRIEF.md](02-BRAND-BRIEF.md).

## 2. Designer kahan dhoondein
- **Fiverr / Upwork:** "logo design" + "app icon" + "sports". Fixed price, milestone ke saath.
- **Behance / Dribbble:** Pakistan ke designers dhoond kar seedha message.
- **Local studio / freelancer** (Lahore, Karachi, Islamabad): jersey aur banner print ka tajurba bhi faida dega.

**Portfolio mein yeh dekhein:**
1. Saade, flat vector logo (gradient aur 3D wale kam).
2. App icon ya favicon ka kaam: chhote size par logo dikhaya ho.
3. Ek rang (black/white) wale version dikhaye hon.
4. Sports ya youth brand ka koi kaam (zaroori nahi).
5. Har logo alag ho; sab ek hi template jaise na lagen.

**Shak ki nishaniyan:** sirf PNG/JPG deta hai (SVG nahi); "1 ghante mein 10 logo"; har sample mein glow aur gradient; source files ya copyright dene se inkar.

## 3. Pehla message (copy karein)

> Hi! I'm looking for a designer for the logo of **CricAll** (cricall.online), a free app for grassroots cricket in Pakistan: clubs, schools and companies use it to score matches live.
>
> I need a **symbol + wordmark "CricAll"** in a direction we call **Tape Ball** (the tape-wrapped tennis ball of street cricket), plus an **app icon and favicon**. The symbol must work at 16 px and in one colour. Full brief attached (PDF, 5 pages).
>
> Process: **3 concepts** → my feedback → **1 refined concept** → final files (SVG, print PDF, app icons, favicon, social, a short guide), **editable source files and full copyright transfer**.
>
> Could you share 2-3 relevant logos from your portfolio (ideally ones shown small, as app icons), your price for this scope, how many revision rounds are included, and your timeline? Thanks!

## 4. Kaam pakka karne se pehle (in par likhit haan lein)
| Baat | Kyun |
|---|---|
| 3 concept, phir 1 refine, kitne revision rounds (kam se kam 2) | Baad mein "extra charge" ka jhagra na ho |
| **SVG** (text outlines mein) aur editable source (AI / Figma) | App mein SVG chahiye; baad mein tabdeeli ke liye source |
| **Poora copyright CricAll ko** | Logo aap ka ho; jersey, banner, trademark sab mein azaadi |
| Kisi stock icon / template ya AI image ki copy nahi | Trademark aur pehchan ka masla na bane |
| Brief ki "Files we need" table ki har file | Kuch reh na jaye |
| Paisa milestone par: concepts par hissa, finals par baqi | Dono ke liye mehfooz |

Fee aur waqt aap aur designer tay karenge; brief jaan boojh kar in par khamosh hai.

## 5. Concepts aayen to kaise parkhein
Brief ke 6 test, isi tarteeb se:
1. **16px:** concept ko browser tab jitna chhota karein (phone par zoom out). Pehchana jata hai?
2. **Ek rang:** sirf kala aur sirf safed version maangein.
3. **Dhoop:** phone poori roshni par, bahar le ja kar dekhein.
4. **5 second:** 5 local players / organisers ko 5 second dikha kar poochhein, "kya dekha?"
5. **Kahani:** "local cricket sab ke liye" lagta hai? Bat-gend wala ghisa pitta to nahi?
6. **Alag:** Google Lens / reverse image search; IPO Pakistan par milte julte trademark.

**Feedback likhne ka tareeqa (designer ke liye, English):** har concept par 3 cheezen: "keep" (kya pasand), "change" (kya badlein), "why" (kaunsa test fail hua). Misal:
> Concept 2: keep the single tape band and the round ball. Change: the wordmark is too thin at 20 px. Why: it failed our small-size test in the app header.

## 6. Final files mil jayen to
1. Zip ko `docs/brand/logo-final/` mein rakhein (ya Claude ko path batayein).
2. Claude Marhala 5 karega: branding pipeline ko SVG par le jana, app icon (maskable 80% circle), favicon, social image, OBS overlay, header ka logo, aur `brand:check` test.
3. Trademark ki talaash (plan task 1.4) final se pehle ya saath.

## 7. Is dauran kya chal sakta hai
Logo ke intezar mein Marhala 2-4 (tokens + fonts, navbar, responsiveness) chal sakte hain; logo ki jagah aarzi "CricAll" wordmark rahega. Is ke liye fonts (F4: Atkinson Hyperlegible Next + Barlow Semi Condensed, [04-FONT-SPIKE.md](04-FONT-SPIKE.md)) par aap ki haan chahiye.
