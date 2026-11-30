import mongoose from "mongoose";
import { BATTING_POSITIONS } from "../constants/battingPositions.js";
import { locationRefFields, locationRefIndexes } from "./locationRefs.js";

const playerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    role: { type: String },
    playingRole: {
      type: String,
      enum: ["Batsman", "Bowler", "All-Rounder", "Batting-All-Rounder", "Bowling-All-Rounder", "Wicket-Keeper"],
      default: "Batsman"
    },
    // Optional classification used by the XI pickers and public squad lists.
    // `""` is a first-class value (not set) so every player created before this
    // field existed stays valid without a backfill; null clears it to the same
    // state via the validator's preprocessor.
    battingPosition: {
      type: String,
      enum: ["", ...BATTING_POSITIONS],
      default: ""
    },
    battingStyle: {
      type: String,
      enum: ["Right-handed", "Left-handed"],
      default: "Right-handed"
    },
    bowlingStyle: {
      type: String,
      enum: [
        "Right-arm Fast",
        "Right-arm Fast-Medium",
        "Right-arm Medium",
        "Right-arm Medium-Pace",
        "Right-arm Off-break",
        "Right-arm Leg-break",
        "Right-arm Slow",
        "Left-arm Fast",
        "Left-arm Fast-Medium",
        "Left-arm Medium",
        "Left-arm Medium-Pace",
        "Left-arm Orthodox",
        "Left-arm Chinaman",
        "Left-arm Slow",
        "Not Applicable"
      ],
      default: "Not Applicable"
    },
    campus: { type: String },
    // Deep categorization
    category: {
      type: String,
      enum: ["School", "College", "University", "Organization", "Business", "Industry", "Club", "International", "Other"],
      default: "Other"
    },
    subCategory: { type: String, default: "" },
    ageGroup: { 
      type: String, 
      enum: ["U-10", "U-13", "U-15", "U-17", "U-19", "Open"],
      default: "Open"
    },
    organization: { type: String, default: "" },
    
    // Detailed Address
    address: {
      town: { type: String, default: "" },
      district: { type: String, default: "" },
      city: { type: String, default: "" },
      province: { type: String, default: "" },
      country: { type: String, default: "Pakistan" }
    },
    // Optional residence/hometown from the curated tree. The free-text
    // `address` block above is retained as the legacy fallback.
    ...locationRefFields(),
    imageUrl: { type: String, default: "" },
    // Terminal A (oct11-A): contact and squad-entry facts the Admin form
    // collects. `phone` is stored in the digits-only canonical form produced by
    // utils/phone.js so the same number cannot be entered two ways (see
    // playerService.assertPlayerNotDuplicate). `isPartTimeBowler` does NOT change
    // any bowling eligibility — it is an informational flag for team selection.
    phone: { type: String, default: "" },
    jerseyNumber: { type: Number, default: null },
    isPartTimeBowler: { type: Boolean, default: false },
    team: { type: mongoose.Schema.Types.ObjectId, ref: "Team" },
    birthInfo: {
      date: { type: Date },
      place: { type: String, default: "" }
    },
    age: { type: Number },
    relations: [{
      player: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
      relationType: { type: String } // e.g., "Father", "Brother", "Son", etc.
    }],
    teamHistory: [{
      team: { type: mongoose.Schema.Types.ObjectId, ref: "Team" },
      from: { type: Date },
      to: { type: Date },
      isCurrent: { type: Boolean, default: false }
    }],
    stats: {
      runs: { type: Number, default: 0 },
      wickets: { type: Number, default: 0 },
      strikeRate: { type: Number, default: 0 },
      economy: { type: Number, default: 0 },
      // Extended career stats
      matches: { type: Number, default: 0 },
      innings: { type: Number, default: 0 },
      notOuts: { type: Number, default: 0 },
      highScore: { type: Number, default: 0 },
      average: { type: Number, default: 0 },
      fifties: { type: Number, default: 0 },
      hundreds: { type: Number, default: 0 },
      bowlingAverage: { type: Number, default: 0 },
      bestBowling: { type: String, default: "0-0" },
      fourWickets: { type: Number, default: 0 },
      fiveWickets: { type: Number, default: 0 },
      dotBalls: { type: Number, default: 0 },
      catches: { type: Number, default: 0 },
      stumpings: { type: Number, default: 0 },
      runOuts: { type: Number, default: 0 },
    },
gallery: [{
      url: { type: String, default: "" },
      caption: { type: String, default: "" },
      addedAt: { type: Date }
    }],
    videos: [{
      url: { type: String, default: "" },
      title: { type: String, default: "" },
      addedAt: { type: Date }
    }],
    socialLinks: {
      facebook: { type: String, default: "" },
      instagram: { type: String, default: "" },
      twitter: { type: String, default: "" },
      youtube: { type: String, default: "" },
      whatsapp: { type: String, default: "" }
    },
    privacy: {
      contactInfo: { type: String, enum: ["public", "hidden"], default: "public" },
      socialLinks: { type: String, enum: ["public", "hidden"], default: "public" },
      location: { type: String, enum: ["public", "hidden"], default: "public" },
      gallery: { type: String, enum: ["public", "hidden"], default: "public" },
      videos: { type: String, enum: ["public", "hidden"], default: "public" }
    },
    isSeed: { type: Boolean, default: false },
    seedSource: { type: String, default: "" },
    seedVersion: { type: String, default: "" },

    // Phase 5: who created this profile. Any verified account may create one
    // (a player profile is a public claim about a person, not privileged data),
    // but the creator is recorded so they can keep editing it afterwards, and so
    // "my players" is answerable without a second collection.
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },

    // A player of a guest side (Team.isGuest: an opponent not on CricAll). It is
    // kept out of public lists through its private team; the flag marks it so a
    // later merge into a real team can find it.
    isGuest: { type: Boolean, default: false },
  },
  { timestamps: true }
);

playerSchema.index({ team: 1 });
playerSchema.index({ phone: 1 });
playerSchema.index({ createdBy: 1 });
playerSchema.index({ category: 1 });
playerSchema.index({ "address.town": 1 });
playerSchema.index({ "address.district": 1 });
playerSchema.index({ "address.city": 1 });
playerSchema.index({ "address.country": 1 });
locationRefIndexes(playerSchema);
playerSchema.index({ playingRole: 1 });
playerSchema.index({ "stats.runs": -1 });
playerSchema.index({ "stats.wickets": -1 });
playerSchema.index({ "stats.catches": -1 });
playerSchema.index({ "stats.stumpings": -1 });

export default mongoose.model("Player", playerSchema);
