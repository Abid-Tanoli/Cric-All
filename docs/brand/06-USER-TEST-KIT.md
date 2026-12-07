# Marhala 7: asli users ke saath jaanch (kit)

Tareekh: 7 Dec 2026. Kis ke liye: Abid (aap test chalayenge, main nateeje se masle theek karunga).
Maqsad: naya design (route B, "Tape Ball") asli logon ke haath mein: kahan rukte hain, kya parh nahi paate.

Yeh hissa sirf aap kar sakte hain: log, phone aur dhoop. Main ne baaqi jaanch (axe, contrast, chhota text) computer par kar li hai; us ke nateeje `03-PLAN.md` mein hain.

## 1. Tayyari (test se ek din pehle)

- **Naya design kahan khulega:** abhi naya design kisi server par nahi, sirf branches par hai (aap ka faisla: design mukammal hone tak merge nahi). Do raaste:
  1. **Office ka Wi-Fi (asaan, kuch deploy nahi):** office PC par local preview chalta hai; main use `--host` ke saath chala dunga, phir phone usi Wi-Fi par `http://<PC ka IP>:5180` kholega. Data scratch database ka hoga (BQ Strikers, BQ Royals waghera), asli nahi.
  2. **Staging server:** zyada asli lagta hai, lekin us ke liye deploy chahiye, jo aap ki ijazat se hi hoga.
- **Accounts:** organiser aur scorer ke liye pehle se ek test account aur ek test club bana kar dein (main scratch database mein bana sakta hun). Testers apna asli email ya password na daalein.
- **Phone:** har shakhs **apna** phone istemal kare (jo woh roz chalata hai). Kam az kam ek sasta Android (2-3 GB RAM) zaroor ho.
- **Saath rakhein:** yeh sheet (print), qalam, stopwatch (phone ka), aur ek doosra shakhs notes ke liye ho to behtar.

## 2. Kaun (5 log)

| # | Kirdar | Kaisa shakhs | Kaam |
|---|---|---|---|
| P1 | Scorer | club match ka scorer, CricAll pehle kabhi nahi dekha | T1, T2 |
| P2 | Scorer | tape ball / gali cricket scorer | T1, T2 |
| P3 | Organiser | club ya tournament chalane wala | T1, T4 |
| P4 | Organiser | school ya academy wala | T1, T4 |
| P5 | Fan | sirf score dekhne wala | T3, T4 |

## 3. Shuru mein kya kehna hai (1 minute)

> "Hum app ko test kar rahe hain, aap ko nahi. Koi ghalat jawab nahi hai. Jo soch rahe hain, bolte jayen, Urdu ya Punjabi mein. Main madad nahi karunga jab tak aap khud na kahen, kyunki hamein dekhna hai app kahan mushkil hai."

Recording (screen ya awaaz) sirf un ki ijazat se. Naam ki jagah P1-P5 likhein; phone number ya email note na karein.

## 4. Kaam (har kaam ki had: 5 minute)

**T1. Naya match shuru karein** (organiser, scorer)
- Kahan se: login ke baad app ka Home.
- Kehna: "Aaj BQ Strikers aur BQ Royals ka T20 match hai. Isay app mein shuru karein, toss tak."
- Kamyabi: scoring screen khul jaye (openers aur bowler chune hue).
- Dekhein: "Start a match" khud mila? Team chunna, toss, openers mein kahan ruke?

**T2. Ek over score karein** (scorer)
- Kahan se: T1 ke baad scoring screen.
- Kehna: yeh 7 gendein ek ek kar ke parh kar sunayein: **1 run, dot, chauka, wide, chhakka, bowled out, 2 run**.
- Kamyabi: score **14/1, 1.0 over** dikhaye (wide over mein nahi ginta).
- Dekhein: wide aur wicket ka button mila? Ghalat tap hua to Undo mila? Har gend kitni der mein lagi?

**T3. Live match follow karein** (fan)
- Kahan se: app ka Home, login ke baghair.
- Kehna: "Abhi koi match live chal raha hai. Mujhe score aur batting team batayen."
- Kamyabi: 60 second ke andar sahi score aur team bata dein.
- Dekhein: Matches par laal dot dekha? Score card parhne mein asaan tha?

**T4. Club dhoondein** (organiser, fan)
- Kahan se: app ka Home.
- Kehna: "Apne shehar ka koi club ya team dhoondein aur us ka page kholein."
- Kamyabi: club ya team ka page khul jaye.
- Dekhein: Teams aur Place filter mila? Filter ka matlab samajh aaya?

## 5. Notes ki sheet (har shakhs, har kaam)

| Shakhs | Kaam | Waqt | Nateeja (khud / madad se / nahi) | Kahan ruke, kya ghalat tap kiya | Un ke alfaaz (jo bola) |
|---|---|---|---|---|---|
| P1 | T1 | | | | |
| P1 | T2 | | | | |
| P2 | T1 | | | | |
| P2 | T2 | | | | |
| P3 | T1 | | | | |
| P3 | T4 | | | | |
| P4 | T1 | | | | |
| P4 | T4 | | | | |
| P5 | T3 | | | | |
| P5 | T4 | | | | |

**Aakhir mein 3 sawal (har shakhs):**
1. Sab se mushkil kya laga?
2. Kya koi cheez parhne mein mushkil thi (chhota, halka, ya rang)?
3. 1 se 5 tak, app kitni asaan lagi?

## 6. Dhoop wali jaanch (ek sasta Android)

Dopahar ko, bahar khuli dhoop mein, screen **poori roshni** par. Light aur dark dono theme mein dekhein.

- [ ] Match page ka score haath ki doori par parha jata hai.
- [ ] Peele (Tape Yellow) button saaf nazar aate hain, un par likha parha jata hai.
- [ ] Neele links aur chuna hua tab nazar aata hai.
- [ ] "Live" ka laal nishan aur lafz nazar aata hai.
- [ ] Scoring pad ke button (runs, Wide, No ball, Wicket, Submit Ball) bina ghalat tap ke dabte hain.
- [ ] Halka grey text (chhoti maloomat) parha jata hai.
- [ ] Kaunsi theme dhoop mein behtar lagi: light ya dark?

Jo cheez parhi na jaye, us ki phone se tasveer le lein (screen aur dhoop dono nazar aayen).

## 7. Nateeje ke baad

Sheet aur tasveerein mujhe de dein. Main har masle ko likhunga ke kitne logon ko pesh aaya, sab se zyada rukawat wale pehle theek karunga, aur dobara 1-2 logon se check karwa sakte hain. Is ke baad hi deploy ki baat (aap ki ijazat se).
