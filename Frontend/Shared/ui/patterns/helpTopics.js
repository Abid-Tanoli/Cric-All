/*
 * What the "?" on each hard screen says (HelpButton). English is short and
 * uses the words on the screen's own buttons; the Urdu line sits under it
 * (docs/product/09-URDU-COPY.md, "Madad"). The Urdu still needs a check by an
 * Urdu reader and a local scorer, like the rest of that file.
 */
export const HELP_TOPICS = {
  createClub: {
    title: 'Create your club',
    steps: [
      'Pick what you are registering: a club, school, college, company or other group.',
      'Write the name and the city.',
      'Tap Create organization. You become its owner.',
      'Then add your team and its players.',
    ],
    urdu: 'نام اور شہر لکھیں، پھر کلب بنائیں۔',
  },
  newMatch: {
    title: 'Add a match',
    steps: [
      'Tap New fixture.',
      'Pick your team and the opponent. A team not on CricAll: write its name.',
      'Set the format, overs, venue and date, then save.',
      'On the match, tap Setup XI, then Start scoring.',
    ],
    urdu: 'اپنی ٹیم اور دوسری ٹیم چنیں، پھر اوور اور تاریخ لکھیں۔',
  },
  matchSetup: {
    title: 'Set up the match',
    steps: [
      'Format: check the overs.',
      'Playing XI: tick the players of both teams.',
      'Toss: who won, and did they bat or bowl.',
      'Openers: the two batters and the first bowler. Then Start Live Scoring.',
    ],
    urdu: 'دونوں ٹیمیں چنیں، ٹاس لکھیں، پھر اسکورنگ شروع کریں۔',
  },
  scoring: {
    title: 'Score a ball',
    steps: [
      'Tap the runs for the ball (Dot, 1, 2, 4, 6), then Submit ball.',
      'Wide, No ball, Bye or Leg bye: tap it, tap the runs, then Submit ball.',
      'Out: tap Wicket, choose how, then Submit ball.',
      'Wrong ball? Tap Undo to take back the last ball.',
    ],
    urdu: 'ہر گیند کے رن دبائیں، پھر بھیجیں۔ غلطی ہو تو پچھلی گیند واپس لیں۔',
  },
}
