import mongoose from "mongoose";
import { locationRefFields, locationRefIndexes } from "./locationRefs.js";

const ballSchema = new mongoose.Schema({
  ballNumber: { type: Number, required: true },
  displayBallNumber: { type: Number },
  batsmanOnStrike: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
  batsmanNonStrike: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
  bowler: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
  runs: { type: Number, default: 0 },
  isWide: { type: Boolean, default: false },
  isNoBall: { type: Boolean, default: false },
  isBye: { type: Boolean, default: false },
  isLegBye: { type: Boolean, default: false },
  extraType: {
    type: String,
    enum: ["wide", "no_ball", "bye", "leg_bye", "penalty", ""],
    default: ""
  },
  extraRuns: { type: Number, default: 0 },
  isWicket: { type: Boolean, default: false },
  wicketType: {
    type: String,
    enum: [
      "bowled", "caught", "lbw", "stumped",
      "run out", "runOut", "run_out",
      "hit wicket", "hitWicket", "hit_wicket",
      "retired hurt", "retiredOut", "retired_out",
      "obstructing the field", "obstructingField", "obstructing_the_field",
      "hit the ball twice", "hitTwice", "hit_twice",
      "timed out", "handled the ball", "handled ball",
      "", null,
    ]
  },
  wicketCancelled: { type: Boolean, default: false },
  freeHitNext: { type: Boolean, default: false },
  dismissedPlayer: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
  fielder: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
  commentary: { type: String, default: "" },
  vividCommentary: { type: String, default: "" },
  runText: { type: String, default: "" },
  isAi: { type: Boolean, default: false },
  batsmanName: { type: String, default: "" },
  bowlerName: { type: String, default: "" },
  fielderName: { type: String, default: "" },
  timestamp: { type: Date, default: Date.now },
  // Shot placement for wagon wheel
  shotPlacement: {
    angle: { type: Number, default: 0 }, // -180 to 180, 0 = straight
    distance: { type: Number, default: 50 }, // 0-100, distance from batsman
    position: { type: String, default: "" } // e.g., "cover", "mid-wicket"
  },
  // Fielding position where ball was fielded
  fieldingZone: { type: String, default: "" },
  shotType: { type: String, default: "" },
  pitchZone: { type: String, default: "" },
  ballMovement: { type: String, default: "none" },
  ballOutcome: { type: String, default: "played" },
  pitchLine: { type: String, default: "" },
  pitchLength: { type: String, default: "" },
  pitchShotType: { type: String, default: "" },
  pitchX: { type: Number, default: null },
  pitchY: { type: Number, default: null },
  // The scorer app's id for this ball. A retry with the same id is answered
  // from what is stored instead of being recorded again (B6). Absent on balls
  // from older clients.
  clientBallId: { type: String }
});

const overSchema = new mongoose.Schema({
  overNumber: { type: Number, required: true },
  bowler: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
  balls: [ballSchema],
  runsScored: { type: Number, default: 0 },
  wickets: { type: Number, default: 0 },
  maidenOver: { type: Boolean, default: false },
  summary: { type: String, default: "" }
});

const batsmanStatsSchema = new mongoose.Schema({
  player: { type: mongoose.Schema.Types.ObjectId, ref: "Player", required: true },
  runs: { type: Number, default: 0 },
  balls: { type: Number, default: 0 },
  fours: { type: Number, default: 0 },
  sixes: { type: Number, default: 0 },
  strikeRate: { type: Number, default: 0 },
  isOut: { type: Boolean, default: false },
  isRetiredHurt: { type: Boolean, default: false },
  isRetired: { type: Boolean, default: false },
  dismissalType: { type: String, default: "" },
  // Free-text "how out" exactly as written in a paper scorebook, e.g.
  // "c Khan b Adil" or "run out (Sami)". Only set for manual scorecards; the
  // structured `dismissalType`/`dismissedBy`/`fielder` above is what the stats
  // and fielding aggregates read.
  dismissalText: { type: String, default: "" },
  dismissedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
  fielder: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
  position: { type: Number, default: 0 },
  dotBalls: { type: Number, default: 0 },
  // Shot data for wagon wheel
  shots: [{
    runs: { type: Number, default: 0 },
    angle: { type: Number, default: 0 },
    distance: { type: Number, default: 50 },
    position: { type: String, default: "" },
    over: { type: Number, default: 0 },
    ball: { type: Number, default: 0 },
    bowler: { type: mongoose.Schema.Types.ObjectId, ref: "Player" }
  }]
});

const bowlerStatsSchema = new mongoose.Schema({
  player: { type: mongoose.Schema.Types.ObjectId, ref: "Player", required: true },
  overs: { type: Number, default: 0 },
  balls: { type: Number, default: 0 },
  maidens: { type: Number, default: 0 },
  runs: { type: Number, default: 0 },
  wickets: { type: Number, default: 0 },
  wides: { type: Number, default: 0 },
  noBalls: { type: Number, default: 0 },
  economy: { type: Number, default: 0 },
  dotBalls: { type: Number, default: 0 },
  foursScored: { type: Number, default: 0 },
  sixesScored: { type: Number, default: 0 }
});

const partnershipSchema = new mongoose.Schema({
  batsman1: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
  batsman2: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
  runs: { type: Number, default: 0 },
  balls: { type: Number, default: 0 },
  wicket: { type: Number },
  // Kept by the scoring engine: the wicket this stand is for, and the wicket
  // that ended it. Without them saved, a stand ended by a wicket read back as
  // still open, and the next pair's balls went into it.
  startedAt: { type: Number },
  endedAt: { type: Number, default: null },
  endedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Player", default: null }
});

const inningsSchema = new mongoose.Schema({
  team: { type: mongoose.Schema.Types.ObjectId, ref: "Team" },
  battingOrder: [{ type: mongoose.Schema.Types.ObjectId, ref: "Player" }],
  runs: { type: Number, default: 0 },
  wickets: { type: Number, default: 0 },
  overs: { type: Number, default: 0 },
  balls: { type: Number, default: 0 },
  extras: {
    wides: { type: Number, default: 0 },
    noBalls: { type: Number, default: 0 },
    byes: { type: Number, default: 0 },
    legByes: { type: Number, default: 0 },
    penalties: { type: Number, default: 0 },
    total: { type: Number, default: 0 }
  },
  currentBatsman1: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
  currentBatsman2: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
  onStrikeBatsman: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
  currentBowler: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
  status: {
    type: String,
    enum: ["upcoming", "toss_done", "live", "completed", "innings-break", "innings_break"],
    default: "upcoming"
  },
  isFreeHit: { type: Boolean, default: false },
  isFeatured: { type: Boolean, default: false },
  // 12th Man: when the swap is made mid-over on the fielding side, the incoming
  // player is barred from bowling the remainder of that over. Cleared implicitly
  // once the over number advances.
  twelfthManBowlBlock: {
    overNumber: { type: Number, default: null },
    player: { type: mongoose.Schema.Types.ObjectId, ref: "Player", default: null },
  },
  // When a bowler is replaced mid-over because of injury/removal, the old
  // bowler may not return for the remainder of that same over.
  replacedBowlerBlock: {
    overNumber: { type: Number, default: null },
    player: { type: mongoose.Schema.Types.ObjectId, ref: "Player", default: null },
  },
  oversHistory: [overSchema],
  // clientActionId of the last undos applied to this innings, newest last, so
  // a retried undo does not take back a second ball. Kept short on purpose.
  revertedActionIds: { type: [String], default: undefined },
  batting: [batsmanStatsSchema],
  bowling: [bowlerStatsSchema],
  fallOfWickets: [{
    // `wicket` is what the scoring engine writes (and what the scorecard summary
    // reads); `wickets` is what the manual scorecard form posts. Both used to be
    // half-defined here, so Mongoose silently dropped `wicket`, `wicketType` and
    // `fielder` on save and the fall of wickets could never say *how* a batsman
    // was dismissed. Keep all four.
    wicket: { type: Number, default: null },
    wickets: { type: Number, default: null },
    runs: { type: Number },
    player: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
    wicketType: { type: String, default: "" },
    fielder: { type: mongoose.Schema.Types.ObjectId, ref: "Player", default: null },
    overs: { type: Number }
  }],
  partnerships: [partnershipSchema],
  runRate: { type: Number, default: 0 },
  requiredRunRate: { type: Number, default: 0 },
  target: { type: Number, default: 0 },
  powerplayOvers: { type: Number, default: 0 },
  powerplayConfig: {
    enabled: { type: Boolean, default: false },
    overs: { type: Number, default: 0, min: 0 }
  },
  declared: { type: Boolean, default: false }
});

const matchSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true
    },
    matchNumber: {
      type: Number
    },
    venue: {
      type: String,
      default: ""
    },
    matchType: {
      type: String,
      // "Custom" (T1.3): the overs are whatever `totalOvers` says (1-50).
      enum: ["6 Overs", "8 Overs", "T10", "T20", "ODI", "Test", "Tape Ball", "Super Over", "Custom"],
      default: "T20"
    },
    matchCategory: {
      type: String,
      enum: [
        "School",
        "College",
        "University",
        "Organization",
        "Business",
        "Industry",
        "Club",
        "International",
        "Other"
      ],
      default: "Other"
    },
    matchSubcategory: {
      type: String,
      default: ""
    },
    // Fixture structure for tournaments: which round this fixture belongs to
    // and, for group-stage tournaments, which group. Kept null/empty for any
    // match created outside a tournament. Used for "same pair + round + group"
    // duplicate checks and for grouping the admin fixtures dashboard.
    // Number for generated round-robin/knockout rounds (1, 2, ...), but a
    // knockout fixture may also be labelled by stage ("QF", "SF", "Final"), so
    // this is Mixed rather than Number. Comparisons normalise with String().
    round: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    group: {
      type: String,
      default: ""
    },
    // Knockout progression. `round` above stays the numeric/legacy fixture
    // round; `stage` is the bracket position and `stageLabel` the human slot
    // ("QF1", "SF2", "Final"). Both are set for knockout fixtures (manual or
    // generated) and empty for league ones. `stage` drives the public bracket.
    stage: {
      type: String,
      enum: ["", "group", "quarter_final", "semi_final", "final", "third_place"],
      default: ""
    },
    stageLabel: {
      type: String,
      default: "",
      trim: true
    },
    // Set when a fixture is rescheduled so the public UI and logs can show the
    // original slot. The displayed date always comes from `startAt`.
    rescheduledTo: {
      type: Date,
      default: null
    },
    category: {
      type: String,
      enum: ["School", "College", "University", "Organization", "Business", "Industry", "Club", "International", "Other"],
      default: "Other"
    },
    subCategory: {
      type: String,
      default: ""
    },
    ageGroup: {
      type: String,
      enum: ["U-10", "U-13", "U-15", "U-17", "U-19", "Open"],
      default: "Open"
    },
    organization: {
      type: String,
      default: ""
    },
    // Phase 6: the organization that owns this fixture. Until now a match knew
    // nothing about who ran it — only `organization`, a free-text label — so an
    // organization could not list, edit or audit its own matches, and any client
    // that wanted to manage fixtures had to be a platform admin. This is the
    // tenant key; it is set from the authorized req.org, never from the body.
    // null on pre-Phase-6 matches, which is why every read is scoped by it
    // rather than assuming every match has an owner.
    organizationRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TeamOrganization",
      default: null
    },
    // The competition this fixture belongs to. Event.matches holds the other
    // side of this link, so a fixture created inside an event shows up there.
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      default: null
    },
    address: {
      town: String,
      district: String,
      city: String,
      province: String,
      country: { type: String, default: "Pakistan" }
    },
    // Optional venue location from the curated tree; `address` stays untouched.
    ...locationRefFields(),
    tournament: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Tournament"
    },
    totalOvers: {
      type: Number,
      default: 20
    },
    // Optional per-match override for the per-bowler over limit. Null means
    // "use the format default, then ceil(totalOvers / 5)".
    maxBowlerOvers: {
      type: Number,
      default: null,
    },
    // T4.3: how many players a side has (2-11). Older matches stay 11 a side.
    playersPerSide: {
      type: Number,
      default: 11,
      min: 2,
      max: 11,
    },
    // T1.3: what the match is played with. Null = not said.
    ballType: {
      type: String,
      enum: ["hard", "tape", "tennis", null],
      default: null,
    },
    startAt: {
      type: Date
    },
    teams: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team",
      required: true
    }],
    innings: [inningsSchema],
    currentInnings: {
      type: Number,
      default: 0
    },
    status: {
      type: String,
      enum: ["upcoming", "toss_done", "live", "innings-break", "innings_break", "completed", "abandoned", "postponed", "pending_tie_resolution", "super_over"],
      default: "upcoming"
    },
    result: {
      winner: { type: mongoose.Schema.Types.ObjectId, ref: "Team" },
      playerOfMatch: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
      margin: { type: String },
      description: { type: String },
      resultType: {
        type: String,
        enum: ["normal", "tie", "draw", "no result", "abandoned", "super_over"]
      }
    },
    tieResolution: {
      type: String,
      enum: ["pending", "declared_tie", "super_over"],
      default: null
    },
    tossWinner: { type: mongoose.Schema.Types.ObjectId, ref: "Team" },
    tossDecision: { type: String, enum: ["bat", "bowl"] },
    manOfMatch: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
    // Older scorecard imports wrote the current batter/bowler ids at the top
    // level of the Match document instead of inside an over or innings. They are
    // kept here so a player merge can rewrite and save them instead of leaving a
    // stale placeholder reference behind.
    batsmanOnStrike: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
    batsmanNonStrike: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
    bowler: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
    // Where the innings data came from. `live` is the ball-by-ball scorer;
    // `manual` is a completed paper scorecard entered by an admin. Readers use
    // this to hide the live badge / ball-by-ball timeline, and writers use it to
    // know a match may be edited through the manual-scorecard endpoint.
    source: {
      type: String,
      enum: ["live", "manual"],
      default: "live",
      index: true,
    },
    // A manual scorecard saved but not yet published: excluded from standings
    // and stats until published (published matches are `status: "completed"`).
    manualDraft: { type: Boolean, default: false },
    manualMeta: {
      enteredAt: { type: Date, default: null },
      lastEditedAt: { type: Date, default: null },
    },
    // P2: who may score THIS match. Empty means "any org member whose role
    // holds score_match" (the Phase 9 rule). When non-empty, only these users
    // (plus org owners/admins/managers and platform admins) may open the
    // scoring screen. Set by an admin through PUT /matches/:id/scorers.
    assignedScorers: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    }],
    // QA gap 2 (Abid, 11 Dec 2026): a standalone fixture against another
    // club's real team is a request until that club accepts. While it is
    // "pending" (or after it is "declined") the match is private to the two
    // clubs and cannot be set up or scored. "" means it was never a request:
    // own teams, guest opponents, tournament fixtures and everything older.
    opponentRequest: {
      organization: { type: mongoose.Schema.Types.ObjectId, ref: "TeamOrganization", default: null },
      team: { type: mongoose.Schema.Types.ObjectId, ref: "Team", default: null },
      status: { type: String, enum: ["", "pending", "accepted", "declined"], default: "" },
      requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
      requestedAt: { type: Date, default: null },
      respondedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
      respondedAt: { type: Date, default: null },
    },
    umpires: [{
      name: String,
      role: { type: String, enum: ["field", "third", "reserve"] }
    }],
    highlights: [{
      type: { type: String },
      description: { type: String },
      over: { type: Number },
      timestamp: { type: Date, default: Date.now }
    }],
    weather: {
      condition: String,
      temperature: Number
    },
    playingXI: [{
      team: { type: mongoose.Schema.Types.ObjectId, ref: "Team" },
      players: [{ type: mongoose.Schema.Types.ObjectId, ref: "Player" }]
    }],
    squad15: [{
      team: { type: mongoose.Schema.Types.ObjectId, ref: "Team" },
      players: [{ type: mongoose.Schema.Types.ObjectId, ref: "Player" }],
      captain: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
      viceCaptain: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
      wicketKeepers: [{ type: mongoose.Schema.Types.ObjectId, ref: "Player" }]
    }],
    twelfthMan: [{
      team: { type: mongoose.Schema.Types.ObjectId, ref: "Team" },
      player: { type: mongoose.Schema.Types.ObjectId, ref: "Player" }
    }],
    // Separate from the 12th Man: a reserve nominated for the Super Sub rule.
    // Scoring keeps using `twelfthMan`/`impactPlayers`; this field only records
    // the setup selection and is validated against the XI and the 12th Man.
    superSub: [{
      team: { type: mongoose.Schema.Types.ObjectId, ref: "Team" },
      player: { type: mongoose.Schema.Types.ObjectId, ref: "Player" }
    }],
    // Task 6 "Super Sub" / Impact Player: when the platform enables the rule, a
    // team may bring its 12th man on for one of its playing XI. We keep the trace
    // here (who came in, who they replaced) while the swap itself is applied to
    // playingXI so the incoming player can bat and bowl like any other XI member.
    impactPlayers: [{
      team: { type: mongoose.Schema.Types.ObjectId, ref: "Team" },
      player: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
      replaces: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
      usedAt: { type: Date, default: Date.now }
    }],
    // Per-match rule overrides. `twelfthManEnabled` (the "12th Man" rule):
    //   true  -> on for THIS match
    //   false -> explicitly off for this match
    //   null  -> inherit from the tournament, then the platform master switch
    rules: {
      twelfthManEnabled: { type: Boolean, default: null },
    },
    bowlingXI: [{
      team: { type: mongoose.Schema.Types.ObjectId, ref: "Team" },
      players: [{ type: mongoose.Schema.Types.ObjectId, ref: "Player" }]
    }],
    teamRoles: [{
      team: { type: mongoose.Schema.Types.ObjectId, ref: "Team" },
      captain: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
      viceCaptain: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
      wicketKeepers: [{ type: mongoose.Schema.Types.ObjectId, ref: "Player" }]
    }],
    series: {
      type: String,
      default: "",
      trim: true
    },
    espnMatchId: { type: String, default: "" },
    slug: { type: String, default: "" },
    resultText: { type: String, default: "" },
    statusText: { type: String, default: "" },
    isSeed: { type: Boolean, default: false },
    seedSource: { type: String, default: "" },
    seedVersion: { type: String, default: "" },
    commentary: { type: mongoose.Schema.Types.Mixed },
  // Match-level AI commentary capture. Opt-in: matches saved before this field
  // existed read as false, so no existing match starts generating AI commentary.
  useAiCommentary: { type: Boolean, default: false },
    seriesMatchNumber: {
      type: Number,
      default: null
    },
    seriesStanding: {
      matchesPlayed: { type: Number, default: 0 },
      position: { type: Number }
    },
    winProbabilityHistory: [{
      ball: { type: Number },
      over: { type: Number },
      team1: { type: Number }, // percentage
      team2: { type: Number }, // percentage
      timestamp: { type: Date, default: Date.now }
    }],
    drsReviews: [{
      team: { type: mongoose.Schema.Types.ObjectId, ref: "Team" },
      over: { type: Number },
      ball: { type: Number },
      requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
      result: { type: String, enum: ["upheld", "overturned", "umpire_call"] },
      type: { type: String, enum: ["lbw", "caught", "other"] },
      timestamp: { type: Date, default: Date.now }
    }],
    timeouts: [{
      team: { type: mongoose.Schema.Types.ObjectId, ref: "Team" },
      over: { type: Number },
      type: { type: String, default: "strategic" },
      timestamp: { type: Date, default: Date.now }
    }],
    powerplayConfig: {
      enabled: { type: Boolean, default: false },
      overs: { type: Number, default: 0, min: 0 },
      type: { type: String, enum: ['standard', 'batting', 'both'], default: 'standard' },
      battingPowerplayOvers: { type: Number, default: 0 },
      fieldersOutsideCircle: { type: Number, default: 2 },
    },
    superOvers: [{
      superOverNumber: { type: Number, required: true },
      battingFirst: { type: mongoose.Schema.Types.ObjectId, ref: "Team" },
      battingSecond: { type: mongoose.Schema.Types.ObjectId, ref: "Team" },
      innings: [inningsSchema],
      result: {
        winner: { type: mongoose.Schema.Types.ObjectId, ref: "Team" },
        margin: { type: String }
      },
      bowlers: [{
        team: { type: mongoose.Schema.Types.ObjectId, ref: "Team" },
        bowler: { type: mongoose.Schema.Types.ObjectId, ref: "Player" }
      }],
      batsmen: [{
        team: { type: mongoose.Schema.Types.ObjectId, ref: "Team" },
        players: [{ type: mongoose.Schema.Types.ObjectId, ref: "Player" }]
      }]
    }]
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

matchSchema.index({ status: 1, startAt: -1 });
matchSchema.index({ teams: 1 });
matchSchema.index({ tournament: 1 });
// The organization dashboard's main query: this organization's fixtures,
// soonest first.
matchSchema.index({ organizationRef: 1, startAt: -1 });
// A club's incoming match requests (QA gap 2).
matchSchema.index({ "opponentRequest.organization": 1, "opponentRequest.status": 1 });
matchSchema.index({ event: 1 });
matchSchema.index({ series: 1, status: 1, startAt: 1 });
matchSchema.index({ "innings.oversHistory.overNumber": 1 });
matchSchema.index({ "innings.fallOfWickets.player": 1 });
locationRefIndexes(matchSchema);

matchSchema.pre('save', function () {
  if (this.isModified('matchType')) {
    switch (this.matchType) {
      case '6 Overs': this.totalOvers = 6; break;
      case '8 Overs': this.totalOvers = 8; break;
      case 'T10': this.totalOvers = 10; break;
      case 'T20': this.totalOvers = 20; break;
      case 'ODI': this.totalOvers = 50; break;
      case 'Test': this.totalOvers = 90; break;
      case 'Tape Ball': this.totalOvers = 8; break;
      case 'Super Over': this.totalOvers = 1; break;
      // T1.3: a Custom match keeps the overs it was given.
      case 'Custom':
        if (!Number.isInteger(this.totalOvers) || this.totalOvers < 1 || this.totalOvers > 50) this.totalOvers = 20;
        break;
      default: this.totalOvers = 20;
    }
    if (this.matchType === 'T20' || this.matchType === 'ODI') {
      this.powerplayConfig.enabled = true;
      this.powerplayConfig.overs = this.matchType === 'T20' ? 6 : 10;
    } else if (this.matchType === 'T10') {
      this.powerplayConfig.enabled = true;
      this.powerplayConfig.overs = 3;
    } else {
      this.powerplayConfig.enabled = false;
      this.powerplayConfig.overs = 0;
    }
  }
});

const Match = mongoose.models.Match || mongoose.model("Match", matchSchema);

export default Match;
