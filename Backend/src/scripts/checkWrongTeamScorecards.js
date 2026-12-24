// Read-only scorecard check:
//   node src/scripts/checkWrongTeamScorecards.js
//   node src/scripts/checkWrongTeamScorecards.js --json
//
// Until #201 the server took balls from the wrong side after an innings break,
// so an old match may hold a batter in the other team's innings, or a bowler
// who bowled to his own team. This lists those rows. It never writes.
//
// It uses the server's own rule (services/scoring/battingTeam.js): a player is
// reported only when the saved XI or squad names them for the other team alone.
// A match with no saved line-up cannot be judged and is only counted.

import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import dotenv from "dotenv";
import mongoose from "mongoose";
import Match from "../models/Match.js";
import Player from "../models/Player.js";
import { getMongoTarget } from "../utils/mongoTarget.js";
import { wrongTeamBatterProblem, wrongTeamBowlerProblem } from "../services/scoring/battingTeam.js";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(SCRIPT_DIR, "../../.env"), quiet: true });

const idOf = (value) => String(value?._id || value || "");

/** The rows of one match that hold a player of the wrong team. */
export function wrongTeamRows(match) {
  return (match?.innings || []).flatMap((innings, index) => {
    const row = (place, player, figures = "") => ({ innings: index + 1, place, playerId: idOf(player), figures });
    const wrongBatter = (player) => wrongTeamBatterProblem(match, innings, [player]);

    const batted = new Set((innings.batting || []).map((entry) => idOf(entry.player)));
    const crease = [...new Set([innings.currentBatsman1, innings.currentBatsman2, innings.onStrikeBatsman].map(idOf))];
    return [
      ...(innings.batting || [])
        .filter((entry) => wrongBatter(entry.player))
        .map((entry) => row("batting", entry.player, `${entry.runs || 0} (${entry.balls || 0})`)),
      ...crease.filter((id) => id && !batted.has(id) && wrongBatter(id)).map((id) => row("at the crease", id)),
      ...(innings.bowling || [])
        .filter((entry) => wrongTeamBowlerProblem(match, innings, entry.player))
        .map((entry) => row("bowling", entry.player, `${entry.balls || 0} balls, ${entry.runs || 0} runs, ${entry.wickets || 0} wickets`)),
    ];
  });
}

const hasLineUp = (match) => [...(match.playingXI || []), ...(match.squad15 || [])].some((entry) => entry.players?.length);

export async function checkWrongTeamScorecards() {
  const report = { scored: 0, noLineUp: 0, matches: [] };
  const cursor = Match.find({ "innings.0": { $exists: true } })
    .select("title status teams playingXI squad15 innings.team innings.batting innings.bowling innings.currentBatsman1 innings.currentBatsman2 innings.onStrikeBatsman")
    .populate("teams", "name")
    .lean()
    .cursor();
  for await (const match of cursor) {
    if (!match.innings.some((innings) => innings.batting?.length || innings.currentBatsman1)) continue;
    report.scored += 1;
    if (!hasLineUp(match)) report.noLineUp += 1;
    const rows = wrongTeamRows(match);
    if (rows.length) {
      report.matches.push({
        matchId: idOf(match),
        teams: (match.teams || []).map((team) => team?.name || "?").join(" vs "),
        title: match.title || "",
        status: match.status,
        rows,
      });
    }
  }

  const ids = [...new Set(report.matches.flatMap((match) => match.rows.map((entry) => entry.playerId)))];
  const names = new Map((await Player.find({ _id: { $in: ids } }).select("name").lean()).map((p) => [idOf(p), p.name]));
  for (const match of report.matches) for (const entry of match.rows) entry.player = names.get(entry.playerId) || "(deleted player)";
  return report;
}

export async function main(args = process.argv.slice(2)) {
  if (args.includes("--apply")) throw new Error("This check is read-only and does not accept --apply.");
  const uri = process.env.MONGO_URL;
  if (!uri) throw new Error("MONGO_URL is not set.");
  const { databaseName } = getMongoTarget(uri);
  if (!databaseName) throw new Error("MONGO_URL must include an explicit database name.");

  // autoIndex/autoCreate off: opening a model must not touch the database either.
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000, autoIndex: false, autoCreate: false });
  try {
    const report = await checkWrongTeamScorecards();
    if (args.includes("--json")) {
      console.log(JSON.stringify(report, null, 2));
      return report;
    }
    console.log(`Database: ${databaseName}`);
    console.log(`Scored matches: ${report.scored}; without a saved line-up, so not judged: ${report.noLineUp}; with wrong-team rows: ${report.matches.length}`);
    for (const match of report.matches) {
      console.log(`\n- ${match.teams} [${match.matchId}] ${match.title} (${match.status})`);
      for (const entry of match.rows) {
        console.log(`    innings ${entry.innings}, ${entry.place}: ${entry.player} [${entry.playerId}]${entry.figures ? ` ${entry.figures}` : ""}`);
      }
    }
    console.log("\nRead-only check complete. Nothing was written.");
    return report;
  } finally {
    await mongoose.disconnect();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(`Wrong-team check failed: ${error.message}`);
    process.exitCode = 1;
  });
}
