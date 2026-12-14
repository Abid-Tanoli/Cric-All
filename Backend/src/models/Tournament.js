import mongoose from "mongoose";
import { locationRefFields, locationRefIndexes } from "./locationRefs.js";

// QA gap 6 (Abid, 14 Dec 2026): another club's team only joins a club's
// tournament once that club accepts. Until then the team is an invite here and
// is NOT in `teams`, so fixtures, groups, the points table and every public
// page leave it out.
const teamInviteSchema = new mongoose.Schema(
  {
    team: { type: mongoose.Schema.Types.ObjectId, ref: "Team", required: true },
    organization: { type: mongoose.Schema.Types.ObjectId, ref: "TeamOrganization", required: true },
    status: {
      type: String,
      enum: ["pending", "accepted", "declined", "withdrawn"],
      default: "pending",
    },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    requestedAt: { type: Date, default: Date.now },
    respondedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    respondedAt: { type: Date, default: null },
  },
  { _id: false },
);

const tournamentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      unique: true
    },
    shortName: {
      type: String,
      trim: true
    },
    type: {
      type: String,
      enum: ["league", "knockout", "group-stage", "mixed"],
      default: "league"
    },
    startDate: {
      type: Date,
      required: true
    },
    endDate: {
      type: Date,
      required: true
    },
    teams: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team"
    }],
    // Never part of a read unless asked for (`+teamInvites`): only the host club
    // and the invited club may see who was invited.
    teamInvites: { type: [teamInviteSchema], default: [], select: false },
    matches: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: "Match"
    }],
    venue: {
      type: String,
      default: ""
    },
    slug: { type: String, default: "" },
    espnSeriesId: { type: String, default: "" },
    season: { type: String, default: "" },
    longName: { type: String, default: "" },
    status: {
      type: String,
      enum: ["upcoming", "live", "completed"],
      default: "upcoming"
    },
    pointsTable: [{
      team: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Team"
      },
      matchesPlayed: { type: Number, default: 0 },
      won: { type: Number, default: 0 },
      lost: { type: Number, default: 0 },
      tied: { type: Number, default: 0 },
      noResult: { type: Number, default: 0 },
      points: { type: Number, default: 0 },
      netRunRate: { type: Number, default: 0 },
      for: { type: Number, default: 0 },
      against: { type: Number, default: 0 },
      wicketsFor: { type: Number, default: 0 },
      wicketsAgainst: { type: Number, default: 0 },
      seriesForm: [{ type: String, enum: ["W", "L", "T", "NR"] }]
    }],
    groups: [{
      name: String,
      teams: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "Team"
      }]
    }],
    knockoutStage: {
      quarterFinals: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "Match"
      }],
      semiFinals: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "Match"
      }],
      final: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Match"
      },
      thirdPlace: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Match"
      }
    },
    winner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team"
    },
    runnerUp: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team"
    },
    // P4: end-of-tournament honours. These are set by an admin rather than
    // derived, because "best batsman" is a judgement call the stats table
    // cannot make. `winner`/`runnerUp` above are set through the same route.
    // All are nullable so an award can be cleared or left unfilled.
    awards: {
      playerOfTournament: { type: mongoose.Schema.Types.ObjectId, ref: "Player", default: null },
      bestBatsman: { type: mongoose.Schema.Types.ObjectId, ref: "Player", default: null },
      bestBowler: { type: mongoose.Schema.Types.ObjectId, ref: "Player", default: null },
    },
    // Organiser-confirmed official awards. Kept separate from `awards` so the
    // public page can label them "Official award" and so setting one never
    // changes a player's computed impact points or the ranking order. Every
    // field is nullable; an empty value clears that award. The note is a short
    // public explanation (for example, the presentation citation).
    officialAwards: {
      playerOfTournament: { type: mongoose.Schema.Types.ObjectId, ref: "Player", default: null },
      // Ordered organiser podium: 1st, 2nd, 3rd. `playerOfTournament` above is a
      // compatibility alias for the first entry and is kept in sync with it.
      topPlayers: [{ type: mongoose.Schema.Types.ObjectId, ref: "Player" }],
      bestBatsman: { type: mongoose.Schema.Types.ObjectId, ref: "Player", default: null },
      bestBowler: { type: mongoose.Schema.Types.ObjectId, ref: "Player", default: null },
      // PR G: additional organiser-confirmed honours. Like every field above,
      // these are presentation-only and never feed points or standings.
      bestFielder: { type: mongoose.Schema.Types.ObjectId, ref: "Player", default: null },
      emergingPlayer: { type: mongoose.Schema.Types.ObjectId, ref: "Player", default: null },
      // One short citation per award, keyed by its award field.
      citations: {
        playerOfTournament: { type: String, default: "", trim: true, maxlength: 200 },
        bestBatsman: { type: String, default: "", trim: true, maxlength: 200 },
        bestBowler: { type: String, default: "", trim: true, maxlength: 200 },
        bestFielder: { type: String, default: "", trim: true, maxlength: 200 },
        emergingPlayer: { type: String, default: "", trim: true, maxlength: 200 },
      },
      customAwards: [{
        title: { type: String, required: true, trim: true, maxlength: 60 },
        player: { type: mongoose.Schema.Types.ObjectId, ref: "Player", required: true },
        citation: { type: String, default: "", trim: true, maxlength: 200 },
      }],
      // Awards are public only once the tournament is completed AND an
      // organiser explicitly publishes them.
      published: { type: Boolean, default: false },
      publishedAt: { type: Date, default: null },
      note: { type: String, default: "", trim: true, maxlength: 500 },
    },
    sponsors: [{
      name: String,
      logo: String
    }],
    logo: {
      type: String,
      default: ""
    },
    format: {
      type: String,
      // "Custom" (T1.3): every fixture gets `totalOvers` below.
      enum: ["6 Overs", "8 Overs", "T6", "T8", "T10", "T20", "ODI", "Test", "Custom"],
      default: "T20"
    },
    // T1.3: the overs of a "Custom" tournament's fixtures (1-50); null otherwise.
    totalOvers: { type: Number, min: 1, max: 50, default: null },
    // T1.3: what the fixtures are played with. Null = not said.
    ballType: { type: String, enum: ["hard", "tape", "tennis", null], default: null },
    // Only the creator (or a superadmin) may edit/delete this tournament. The
    // prompt's rule is owner/admin/superadmin; `createdByAdmin` is what makes
    // "owner" real on the data model.
    createdByAdmin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      default: null
    },
    // Phase 2 (org-owned competitions): the organization that owns this
    // tournament. `null` means a platform tournament that only the Admin app may
    // write; documents written before this field existed read back as null and
    // therefore stay platform-owned, so no migration is required.
    organizationRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TeamOrganization",
      default: null
    },
    // Per-tournament rule defaults for its matches. A match with its own
    // rules.twelfthManEnabled set overrides this; otherwise the match inherits.
    // The "12th Man" rule is still gated by the platform master switch
    // (SystemSettings.enableSuperSub), so this only ever narrows, never widens.
    rules: {
      twelfthManEnabled: { type: Boolean, default: false },
    },
    // Points handed out per result. Default 2 for a win, 1 for a tie, 1 for a
    // no-result; an admin may override at create/update time. The points table
    // recompute reads this instead of a hardcoded 2/1/1.
    // Format wizard (additive; older tournaments read back with the defaults).
    // seriesBestOf > 0 marks a bilateral series of that many matches.
    seriesBestOf: { type: Number, default: 0, min: 0, max: 15 },
    reserveDay: { type: Boolean, default: false },
    pointsConfig: {
      win: { type: Number, default: 2, min: 0 },
      tie: { type: Number, default: 1, min: 0 },
      noResult: { type: Number, default: 1, min: 0 }
    },
    // Tournament-hub content settings. Entirely additive: a tournament that was
    // saved before this field existed reads back with these defaults applied.
    // `visibility` hides a public tab for THIS tournament only (it never flips
    // the global VITE_SHOW_* flags), and `stats` carries the minimum
    // balls-faced / overs thresholds used to qualify strike-rate and economy
    // leaders. All optional.
    content: {
      bannerImage: { type: String, default: "" },
      shortDescription: { type: String, default: "" },
      city: { type: String, default: "" },
      visibility: {
        photos: { type: Boolean, default: true },
        videos: { type: Boolean, default: true },
        articles: { type: Boolean, default: true },
        stats: { type: Boolean, default: true },
        table: { type: Boolean, default: true },
        teams: { type: Boolean, default: true },
      },
      stats: {
        minBallsFaced: { type: Number, default: 30, min: 0 },
        minOvers: { type: Number, default: 5, min: 0 },
      },
    },
    // Optional host/venue location from the curated tree. `content.city` above
    // stays as the legacy free-text value.
    ...locationRefFields(),
    // Tournament/Series Squad: 11-20 players per team
    tournamentSquads: [{
      team: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Team"
      },
      players: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "Player"
      }],
      captain: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
      viceCaptain: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
      wicketKeepers: [{ type: mongoose.Schema.Types.ObjectId, ref: "Player" }]
    }]
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

tournamentSchema.index({ status: 1, startDate: -1 });
tournamentSchema.index({ teams: 1 });
tournamentSchema.index({ "teamInvites.organization": 1, "teamInvites.status": 1 });
// The organization dashboard's tournament list: this tenant's competitions,
// soonest first.
tournamentSchema.index({ organizationRef: 1, startDate: -1 });
locationRefIndexes(tournamentSchema);

const Tournament = mongoose.models.Tournament || mongoose.model("Tournament", tournamentSchema);

export default Tournament;