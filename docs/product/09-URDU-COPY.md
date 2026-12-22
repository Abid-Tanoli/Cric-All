# Lafz: English app, forms mein Urdu madad

**Faisla (malik, 25 Nov 2026):** app international standard, English. Urdu **sirf forms waghera** mein: form fields, tasdeeq, ghalti, net ki halat, help.
**Urdu kisi Urdu parhne wale aur ek local scorer se tasdeeq karwani baqi hai.**

## Qaide
- English asaan ho, 6 lafz tak. Cricket ke international lafz: Wide, No ball, LBW, Run out.
- Button = kaam ("Start a match"), naam nahi ("Match Setup Wizard").
- Screen par yeh lafz **mana**: Roster, Validation, Self-service, Wizard, Session, Placeholder.
- Urdu line chhoti, English ke **neeche**, English ki jagah kabhi nahi.
- Hindse 0–9.

# A. Sirf English

## Navigation aur aam buttons
| key | English |
|---|---|
| `nav.home` | Home |
| `nav.match` | Matches |
| `nav.tournament` | Tournaments |
| `nav.club` | My club |
| `nav.more` | More |
| `common.next` | Next |
| `common.back` | Back |
| `common.save` | Save |
| `common.cancel` | Cancel |
| `common.yes` | Yes |
| `common.no` | No |
| `common.later` | Later |
| `common.search` | Search |
| `common.help` | Help |
| `common.listen` | Listen |
| `common.tryAgain` | Try again |
| `common.loading` | Loading… |

## Match aur scoring
| key | English |
|---|---|
| `match.continue` | Continue scoring |
| `match.sendWhatsapp` | Send on WhatsApp |
| `score.undo` | Undo |
| `score.undone` | Last ball removed |
| `score.out` | OUT |
| `score.wide` | Wide |
| `score.noBall` | No ball |
| `score.bye` | Bye |
| `score.legBye` | Leg bye |
| `score.extraRuns` | Runs with it? |
| `score.how` | How out? |
| `score.bowled` | Bowled |
| `score.caught` | Caught |
| `score.runOut` | Run out |
| `score.lbw` | LBW |
| `score.stumped` | Stumped |
| `score.whoOut` | Who is out? |
| `score.fielder` | Who caught it? |
| `score.skip` | Skip |
| `score.newBatter` | New batter |
| `score.newBowler` | Next bowler |
| `score.overDone` | Over complete |
| `score.target` | Target {n} · need {m} |
| `score.freeHit` | Free hit |

# B. English + Urdu madad

## Login
| key | English | Urdu madad |
|---|---|---|
| `auth.join` | Join | شامل ہوں |
| `auth.login` | Log in | لاگ اِن |
| `auth.google` | Continue with Google | گوگل سے |
| `auth.codeSent` | Code sent | کوڈ بھیج دیا |
| `auth.guest` | Just watch | صرف دیکھیں |

## Club, team, khilari
| key | English | Urdu madad |
|---|---|---|
| `club.create` | Create club | کلب بنائیں |
| `club.name` | Club name | کلب کا نام |
| `club.city` | City | شہر |
| `club.ready` | Your club is ready | آپ کا کلب بن گیا |
| `club.public` | Anyone can see | سب دیکھ سکیں |
| `team.mine` | My teams | میری ٹیمیں |
| `team.addPlayer` | Add player | کھلاڑی شامل کریں |
| `team.playerName` | Player name | کھلاڑی کا نام |

## Match banana
| key | English | Urdu madad |
|---|---|---|
| `match.start` | Start a match | میچ شروع کریں |
| `match.myTeam` | My team | میری ٹیم |
| `match.otherTeam` | Other team | دوسری ٹیم |
| `match.newTeam` | New team name | نئی ٹیم کا نام |
| `match.overs` | How many overs? | کتنے اوور؟ |
| `match.ball` | Ball | گیند |
| `match.tape` | Tape ball | ٹیپ بال |
| `match.hard` | Hard ball | ہارڈ بال |
| `match.lastXI` | Last team | پچھلی ٹیم |
| `match.tossWho` | Who won the toss? | ٹاس کس نے جیتا؟ |
| `match.bat` | Bat | بیٹنگ |
| `match.bowl` | Bowl | بولنگ |
| `match.calledOff` | Match called off (rain) | میچ نہیں ہوا (بارش) |
| `match.scorer` | Choose scorer | اسکورر چنیں |

## Tasdeeq
| key | English | Urdu madad |
|---|---|---|
| `score.endInnings` | End innings | اننگز ختم |
| `score.practice` | Practice (not saved) | مشق (ریکارڈ نہیں ہوگا) |

## Net ki halat
| key | English | Urdu madad |
|---|---|---|
| `net.ok` | All saved | سب محفوظ |
| `net.offline` | No internet. Keep scoring | نیٹ نہیں۔ اسکور کرتے رہیں |
| `net.pending` | {n} balls to send | {n} گیندیں بھیجنی ہیں |
| `net.sending` | Sending… | بھیج رہے ہیں… |
| `net.stuck` | A ball was not saved. Get help | ایک گیند نہیں گئی۔ مدد لیں |
| `net.otherDevice` | Someone else is scoring | کوئی اور اسکور کر رہا ہے |

## Madad (`?` sheet)
"?" ki sheet: English qadam [helpTopics.js](../../Frontend/Shared/ui/patterns/helpTopics.js) mein hain, neeche har screen ki ek Urdu line.
| key | English | Urdu madad |
|---|---|---|
| `help.createClub` | Create your club | نام اور شہر لکھیں، پھر کلب بنائیں۔ |
| `help.newMatch` | Add a match | اپنی ٹیم اور دوسری ٹیم چنیں، پھر اوور اور تاریخ لکھیں۔ |
| `help.matchSetup` | Set up the match | دونوں ٹیمیں چنیں، ٹاس لکھیں، پھر اسکورنگ شروع کریں۔ |
| `help.scoring` | Score a ball | ہر گیند کے رن دبائیں، پھر بھیجیں۔ غلطی ہو تو پچھلی گیند واپس لیں۔ |
| `help.whatsapp` | Ask on WhatsApp | واٹس ایپ پر پوچھیں |

## Ghaltiyan (kya hua + kya karein)
| code | English | Urdu madad |
|---|---|---|
| `MATCH_SCORER_NOT_ASSIGNED` | You are not this match's scorer. Ask the owner | آپ اس میچ کے اسکورر نہیں۔ کلب کے مالک سے کہیں |
| `MATCH_TEAM_NOT_IN_ORG` | That team is not in your club. Pick another | یہ ٹیم آپ کے کلب کی نہیں۔ دوسری چنیں |
| `TEAM_NAME_TAKEN` | Name already used. Try another | اس نام کی ٹیم پہلے سے ہے۔ دوسرا نام لکھیں |
| `EMAIL_NOT_VERIFIED` | Verify with the code first | پہلے کوڈ سے تصدیق کریں |
| `ORG_SUPERVISORY_FIELDS` | Only CricAll can change this | یہ صرف CricAll بدل سکتا ہے |
| `NETWORK` | No internet. Try again | نیٹ نہیں ملا۔ دوبارہ کوشش کریں |
| `UNKNOWN` | Something went wrong. Try again | کچھ غلط ہو گیا۔ دوبارہ کوشش کریں |

# C. Form mein awaaz (R17, baad mein)

| Form | Urdu jumla (Roman mein likha) |
|---|---|
| Match: teams | "Apni team aur doosri team chunein." |
| Match: overs | "Kitne over ka match hai? Number dabayein." |
| Match: toss | "Jis ne toss jeeta us ka naam dabayein, phir batting ya bowling." |
| Club | "Club ka naam likhein aur shehar chunein." |
