# 8 clubs ka handover aur nayi teams ko bulana

Tareekh: 29 Nov 2026. Kis ke liye: malik (Abid). Maqsad: agle Sunday se pehle 8 purane clubs un ke asli owners ke haath mein, aur jaan-pehchan ki nayi teams CricAll par.

8 purane clubs: Ittehad Sports, Baldia Zalmi, Sky Sports, Orangi United, Young Star, Khan Associates, Family Stallions, Orangi Warriors.

## 0. Pehle (aap, ek dafa)
- [ ] **PR #112 aur #115 merge aur deploy** (phone par asaan My club, neeche buttons). Owners pehli dafa jo dekhenge woh yahi hoga. Deploy Sunday ya match ke din nahi; pehle backup ([VPS runbook](../vps-deploy-runbook.md)).
- [ ] Har club ke owner ki list: **naam**, **phone (03xx…)** ya **email**. Ek owner ka sirf ek account ho.
- [ ] Har club Admin mein khol kar dekhein: naam, logo, teams, khilari. Yahan kuch na badlein; jo ghalat lage woh owner khud theek karega (§3).
- [ ] Madad ka WhatsApp number tay karein (PRD F4: zaati nahi, alag number).

## 1. Ek club hand over karna (Admin, har club 2 minute)
1. **admin.cricall.online** → **Organizations** → club ka naam search karein.
2. Row par **Hand over** dabayein (owner nahi hai to). Owner pehle se hai to wahan **Transfer** likha hoga.
3. **Owner name** likhein, aur **Phone** ya **Email** (kam se kam ek).
4. Agar is shakhs ka account pehle se hai aur woh password bhool gaya hai, sirf tab "replace its password with a temporary one" par tick karein. Warna khali chhorein; us ka purana password chalta rahega.
5. **Review** → **Confirm**.
6. Nateeje mein login (email/phone) aur **temporary password sirf ek dafa** dikhta hai. Copy karein.
7. Password owner ko **private** batayein: phone call par, ya us ke apne WhatsApp chat mein. **Group mein kabhi nahi**, screenshot bhi nahi.
8. Owner pehli dafa login karega to app naya password banwayegi.
9. Jaanch: owner login kare → neeche **My club** → apna club dikhe.

Transfer purane owner aur admins ko owner/admin se hata deta hai. Club mein ek hi owner rehta hai.

## 2. Owner ko kya bhejein (WhatsApp)
Do alag cheezen. Password is message mein **nahi**; woh call par.

**Message (copy karein, naam aur club badlein):**

> Assalam o Alaikum {Naam} bhai,
> {Club} ab CricAll par aap ke haath mein hai. Matches ka live score, scorecard, points table aur khilariyon ke record ab aap khud chalayenge, muft.
>
> 1. Phone mein **cricall.online** kholein.
> 2. Upar **More** → **Log in**. Login: {phone ya email}. Password main aap ko call par bata deta hun.
> 3. Pehli dafa naya password banayein. Yeh kisi ko na batayein.
> 4. Neeche **My club** dabayein. Wahan se **Start a match**, apni teams aur tournaments.
>
> Koi masla ho to is number par WhatsApp karein: {madad number}

**English (agar owner English pasand kare):**

> Hi {Name}, {Club} is now yours to run on CricAll: live scores, scorecards, points tables and player records, free.
> Open cricall.online → More → Log in (login: {phone or email}; I'll call you with the password). Choose a new password the first time. Then tap **My club** at the bottom to start a match or manage your teams.

## 3. Owner pehle din kya kare
- [ ] Naya password, aur phone mein site "Add to Home screen" / **Install app** (More mein).
- [ ] **More → Club details:** logo, phone, shehar, club ka public page on.
- [ ] **Teams:** khilariyon ke naam check karein, nayi team ho to banayein.
- [ ] **More → People → Invitations:** scorer ko bulayein (role: Scorer). Scorer ko apna account chahiye.
- [ ] Agla **asli** match yahin score karein (Start a match). Ghalti ho to Undo. Test match purane clubs mein na banayein; aisa karne se un ke record aur points table bigad sakte hain.

## 4. Nayi teams ko bulana (jo aap jaante hain)
**Tareeqa A (behtar): team khud club banaye, 2 minute.**
1. cricall.online → neeche **Join**.
2. **"Local club"** chunein (ya Registered club, School / College / University, Industry / company). **"Player" na chunein**: player account se club nahi banta.
3. Naam, email, password → email par aaya code dalein (club banane se pehle email verify zaroori hai).
4. Club ka form khud khulta hai: club ka naam aur shehar. Pehli team khud ban jati hai.

**Tareeqa B:** agar woh khud na kar sakein, to un ke phone par aap Tareeqa A kar dein, ya un ka club bana kar §1 se hand over karein.

**Invite message:**

> Apni team ka score live karein, bilkul muft: har ball, scorecard, points table aur player stats khud bante hain.
> cricall.online kholein → **Join** → **"Local club"** chunein → naam, email, password → club ka naam.
> Hamare club matches dekhein: cricall.online/live

**Hisaab rakhein** (aap ki apni sheet):

| Team | Rabta | Kab bulaya | Join kiya? | Pehla match scored? |
|---|---|---|---|---|
| | | | | |

## 5. Kya na karein
- Password ya OTP chat group mein, screenshot mein ya kisi aur ke zariye na bhejein.
- 8 purane clubs par test ya practice data na banayein. Test ke liye alag test club rakhein.
- Sunday ya match ke din deploy nahi.

## 6. Agar masla ho
| Masla | Hal |
|---|---|
| Owner password bhool gaya | Admin → Organizations → club → **Transfer** usi shakhs ko, aur "replace its password" par tick. Naya temporary password call par dein. |
| Ghalat shakhs owner ban gaya | **Transfer** sahi shakhs ko. Purana owner khud hat jata hai. Phir My club → More → People mein dekh lein. |
| Club ka naam ya logo ghalat | Owner khud: My club → More → **Club details**. |
| Owner ko "My club" mein club nahi dikhta | Woh shayad doosre account se login hai (doosra phone/email). §1 wala login check karein. |
| Join karte waqt "Player" chuna (ya Google se join kiya), aur "Create my club" par "Only organization admins can create organizations" aata hai | Player-club fix deploy hone ke baad yeh nahi hota. Email verify ho to My club → **Create my club** se club ban jata hai, aur account khud club admin (owner) ban jata hai. Email verify nahi to page bata deta hai: upar banner mein **Verify email** dabayein aur 6-digit code dalein. Deploy se pehle purana raasta: aap apne account se club banayein (My club → More → **Create another club**) aur Admin → Organizations → **Transfer** se un ko de dein. |
| Scorer ko match nahi dikhta | Owner: My club → Matches → match → scorer assign karein. Scorer ne invitation accept ki ho. |
