import Event from "../models/Event.js";
import Match from "../models/Match.js";
import { deleteMatchData } from "../services/matchData.js";
import Team from "../models/Team.js";
import { getIO } from "../socket/socket.js";
import { buildMatchInnings } from "../utils/matchInnings.js";
import { hiddenTeamIds, reservedNamesMongoClause } from "../utils/publicProjection.js";
import { invalidFilterResponse } from "../services/orgTypeFilterService.js";
import { ownAgeGroupClause, parseAgeGroupFilter } from "../services/ageGroupFilterService.js";

const isTransientDbError = (error) => (
  error?.name === "MongooseError" ||
  error?.name === "MongoServerSelectionError" ||
  error?.name === "MongoNetworkTimeoutError" ||
  /timed out|buffering|not connected/i.test(error?.message || "")
);

const MULTI_TEAM_TYPES = ["series", "tri-series", "tournament", "world-cup", "champions-trophy", "league"];

// Enforces the exact team count for an event regardless of caller. Returns an
// error message string (null when valid), and the expected count.
export const validateEventTeamCount = (eventType, teams, totalTeams) => {
  const teamCount = Array.isArray(teams) ? teams.length : 0;

  if (eventType === "single-match") {
    if (teamCount !== 2) return "A single match requires exactly 2 teams";
    return null;
  }

  if (MULTI_TEAM_TYPES.includes(eventType)) {
    const expected = Number(totalTeams);
    if (!Number.isInteger(expected) || expected < 2) {
      return "Total teams must be a number of at least 2 for this event type";
    }
    if (teamCount !== expected) {
      return `Select exactly ${expected} teams to enable event creation`;
    }
    return null;
  }

  // Shared floor rule for every event type (including any unrecognized/future
  // type): no event may be created with fewer than 2 teams, regardless of the
  // totalTeams value supplied.
  if (teamCount < 2) {
    return "At least 2 teams are required for every event type";
  }

  return null;
};

export const getEvents = async (req, res) => {
  try {
    const { eventType, status, category, subCategory, organization, city, search } = req.query;
    let ageGroupClause;
    try {
      ageGroupClause = ownAgeGroupClause(parseAgeGroupFilter(req.query.ageGroup));
    } catch (error) {
      return invalidFilterResponse(res, error);
    }
    const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 500);
    const page = Math.max(Number(req.query.page) || 1, 1);
    const query = {};
    
    if (eventType) query.eventType = eventType;
    if (status) query.status = status;
    if (category) query.category = category;
    if (subCategory) query.subCategory = { $regex: subCategory, $options: "i" };
    // T8.3: same values and parsing as /matches, /teams and /tournaments.
    if (ageGroupClause) Object.assign(query, ageGroupClause);
    if (organization) {
      // organization is now an ObjectId ref to TeamOrganization. Legacy string
      // filters won't match — matched only when a valid ObjectId is supplied.
      if (/^[0-9a-fA-F]{24}$/.test(organization)) query.organization = organization;
    }
    if (city) query["address.city"] = { $regex: city, $options: "i" };
    
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { shortName: { $regex: search, $options: "i" } },
        { "address.city": { $regex: search, $options: "i" } },
        { "address.town": { $regex: search, $options: "i" } }
      ];
    }

    // Fix B: an event that only involves hidden teams (or is itself a fixture)
    // is not on the public event board. Org-scoped reads stay unfiltered.
    const excluded = await hiddenTeamIds();
    const andClauses = [reservedNamesMongoClause("name")];
    if (excluded.length) andClauses.push({ teams: { $nin: excluded } });
    query.$and = andClauses;

    const events = await Event.find(query)
      .populate("teams", "name shortName logo")
      .populate("organization", "name shortName")
      .populate("winner", "name shortName logo")
      .populate("runnerUp", "name shortName logo")
      .sort({ startDate: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .maxTimeMS(5000)
      .lean();

    res.status(200).json(events);
  } catch (error) {
    if (isTransientDbError(error)) {
      return res.status(200).json([]);
    }
    res.status(500).json({ message: "Failed to fetch events", error: error.message });
  }
};

export const getEvent = async (req, res) => {
  try {
    const { id } = req.params;
    let event;

    // Support both ID and slug lookup
    if (id.length === 24) {
      event = await Event.findById(id)
        .populate("teams", "name shortName logo players")
        .populate("matches")
        .populate("eventSquads.team", "name shortName logo")
        .populate("eventSquads.players", "name role playingRole battingPosition imageUrl battingStyle bowlingStyle")
        .populate("eventSquads.captain", "name")
        .populate("eventSquads.viceCaptain", "name")
        .populate("eventSquads.wicketKeepers", "name")
        .populate("pointsTable.team", "name shortName logo")
        .populate("winner", "name shortName logo")
        .populate("runnerUp", "name shortName logo");
    } else {
      event = await Event.findOne({ slug: id })
        .populate("teams", "name shortName logo players")
        .populate("matches")
        .populate("eventSquads.team", "name shortName logo")
        .populate("eventSquads.players", "name role playingRole battingPosition imageUrl battingStyle bowlingStyle")
        .populate("eventSquads.captain", "name")
        .populate("eventSquads.viceCaptain", "name")
        .populate("eventSquads.wicketKeepers", "name")
        .populate("pointsTable.team", "name shortName logo")
        .populate("winner", "name shortName logo")
        .populate("runnerUp", "name shortName logo");
    }

    if (!event) return res.status(404).json({ message: "Event not found" });
    res.status(200).json(event);
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch event", error: error.message });
  }
};

// A single-match event owns exactly one fixture. Creating it here keeps every
// caller (Admin, handlers, scripts) consistent with createOrgMatch's defaults.
const ensureSingleMatchFixture = async (event) => {
  if (event.eventType !== "single-match") return null;

  const teams = event.teams || [];
  if (teams.length !== 2) return null;
  if ((event.matches || []).length > 0) return null;

  let match;
  try {
    match = await Match.create({
      title: event.name,
      venue: event.venue || "",
      matchType: event.format || "T20",
      startAt: event.startDate,
      teams,
      // A fixture created with its event inherits the venue's location, so the
      // match listings can filter by the same place as the event.
      ...(event.address ? { address: event.address } : {}),
      ...(event.locationRefs?.countryId ? { locationRefs: event.locationRefs } : {}),
      event: event._id,
      organizationRef: event.organization || null,
      status: "upcoming",
      innings: buildMatchInnings(teams),
    });

    event.matches.push(match._id);
    event.totalMatches = event.matches.length;
    await event.save();
    return match;
  } catch (error) {
    if (match?._id) await Match.deleteOne({ _id: match._id }).catch(() => {});
    throw error;
  }
};

export const createEvent = async (req, res) => {
  try {
    const { 
      name, shortName, eventType, teams, format, startDate, endDate, venue, description, totalMatches, totalTeams, overs,
      category, subCategory, ageGroup, organization, address, locationRefs
    } = req.body;

    if (!name || !eventType) {
      return res.status(400).json({ message: "Name and event type are required" });
    }

    const teamCountError = validateEventTeamCount(eventType, teams, totalTeams);
    if (teamCountError) {
      return res.status(400).json({ message: teamCountError });
    }

    // Initialize points table for multi-team events
    let pointsTable = [];
    if (MULTI_TEAM_TYPES.includes(eventType)) {
      pointsTable = teams.map(teamId => ({
        team: teamId,
        matchesPlayed: 0, won: 0, lost: 0, tied: 0, noResult: 0,
        points: 0, netRunRate: 0, for: 0, against: 0, wicketsFor: 0, wicketsAgainst: 0, seriesForm: []
      }));
    }

    const event = new Event({
      name,
      shortName: shortName || name.substring(0, 10).toUpperCase(),
      eventType,
      teams: teams || [],
      totalTeams: (eventType === "single-match" ? 2 : Number(totalTeams) || teams?.length || 0),
      format: format || "T20",
      totalMatches: totalMatches || 0,
      oversPerInnings: overs || (format === "Tape Ball" ? 8 : 20),
      startDate,
      endDate,
      venue: venue || "",
      description: description || "",
      pointsTable,
      status: "upcoming",
      category: category || "Other",
      subCategory: subCategory || "",
      ageGroup: ageGroup || "Open",
      organization: organization && /^[0-9a-f]{24}$/i.test(String(organization)) ? organization : null,
      address: address || { town: "", district: "", city: "", province: "", country: "Pakistan" },
      // Optional tree selection; labels/ancestors are resolved by the model.
      ...(locationRefs ? { locationRefs } : {}),
    });

    await event.save();
    await event.populate("teams", "name shortName logo");

    let match = null;
    try {
      match = await ensureSingleMatchFixture(event);
    } catch (error) {
      // The event alone is not a usable single match, so do not leave it behind.
      await Event.deleteOne({ _id: event._id }).catch(() => {});
      throw error;
    }

    try {
      getIO().emit("event:created", event);
      if (match) getIO().emit("match:created", match);
    } catch { }

    res.status(201).json({ event, match, message: "Event created successfully" });
  } catch (error) {
    res.status(400).json({ message: "Failed to create event", error: error.message });
  }
};

export const updateEvent = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ message: "Event not found" });

    // Re-enforce the exact team-count rule whenever teams, totalTeams, or the
    // event type changes so a direct API call cannot bypass the rule either.
    if ("teams" in req.body || "totalTeams" in req.body || "eventType" in req.body) {
      const eventType = req.body.eventType || event.eventType;
      const teams = "teams" in req.body ? req.body.teams : event.teams;
      const totalTeams = "totalTeams" in req.body ? req.body.totalTeams : event.totalTeams;
      const teamCountError = validateEventTeamCount(eventType, teams, totalTeams);
      if (teamCountError) {
        return res.status(400).json({ message: teamCountError });
      }
    }

    if ("organization" in req.body) {
      req.body.organization = req.body.organization && /^[0-9a-f]{24}$/i.test(String(req.body.organization))
        ? req.body.organization
        : null;
    }

    Object.assign(event, req.body);
    if ("totalTeams" in req.body && req.body.eventType === "single-match") {
      event.totalTeams = 2;
    }
    await event.save();
    await event.populate("teams", "name shortName logo");

    try { getIO().emit("event:updated", event); } catch { }

    res.status(200).json({ event, message: "Event updated successfully" });
  } catch (error) {
    res.status(400).json({ message: "Failed to update event", error: error.message });
  }
};

export const deleteEvent = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ message: "Event not found" });

    // The event's matches: listed in event.matches, or pointing at it as their
    // tournament. Their balls and other per-match rows go with them (B16).
    const tournamentMatchIds = await Match.find({ tournament: req.params.id }).distinct("_id");
    const matchIds = [...(event.matches || []), ...tournamentMatchIds];
    if (matchIds.length > 0) {
      await Match.deleteMany({ _id: { $in: matchIds } });
      await deleteMatchData(matchIds);
    }

    await Event.findByIdAndDelete(req.params.id);
    try { getIO().emit("event:deleted", { id: req.params.id }); } catch { }

    res.status(200).json({ message: "Event and associated matches deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: "Failed to delete event", error: error.message });
  }
};

// Event Squad Management (11-20 players per team)
export const setEventSquad = async (req, res) => {
  try {
    const { eventId } = req.params;
    const { teamId, players, captain, viceCaptain, wicketKeepers } = req.body;

    if (!players || players.length < 11 || players.length > 20) {
      return res.status(400).json({ message: "Event squad size must be between 11 and 20 players" });
    }
    if (!captain) return res.status(400).json({ message: "Captain is required" });
    if (!viceCaptain) return res.status(400).json({ message: "Vice-captain is required" });
    if (!wicketKeepers || wicketKeepers.length === 0) return res.status(400).json({ message: "At least one wicket-keeper is required" });

    const event = await Event.findById(eventId);
    if (!event) return res.status(404).json({ message: "Event not found" });

    const isTeamInEvent = event.teams.some(t => t.toString() === teamId.toString());
    if (!isTeamInEvent) return res.status(400).json({ message: "Team is not part of this event" });

    const existingSquad = event.eventSquads.find(s => s.team.toString() === teamId.toString());
    if (existingSquad) {
      existingSquad.players = players;
      existingSquad.captain = captain;
      existingSquad.viceCaptain = viceCaptain;
      existingSquad.wicketKeepers = wicketKeepers;
    } else {
      event.eventSquads.push({ team: teamId, players, captain, viceCaptain, wicketKeepers });
    }

    await event.save();
    await event.populate("eventSquads.team", "name shortName logo");
    await event.populate("eventSquads.players", "name role playingRole battingPosition");

    try { getIO().emit("event:squadUpdated", { eventId, teamId }); } catch { }

    res.status(200).json({ message: "Event squad set successfully", event });
  } catch (error) {
    res.status(500).json({ message: "Failed to set event squad", error: error.message });
  }
};

export const getEventSquad = async (req, res) => {
  try {
    const { eventId, teamId } = req.params;
    const event = await Event.findById(eventId)
      .populate("eventSquads.team", "name shortName logo")
      .populate("eventSquads.players", "name role playingRole battingPosition imageUrl battingStyle bowlingStyle")
      .populate("eventSquads.playerChanges.outPlayer", "name role playingRole battingPosition")
      .populate("eventSquads.playerChanges.inPlayer", "name role playingRole battingPosition");

    if (!event) return res.status(404).json({ message: "Event not found" });

    if (teamId) {
      const squad = event.eventSquads.find(s => s.team?._id?.toString() === teamId || s.team?.toString() === teamId);
      if (!squad) return res.status(404).json({ message: "Squad not found for this team" });
      return res.status(200).json(squad);
    }

    res.status(200).json(event.eventSquads);
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch event squad", error: error.message });
  }
};

// Change a player in an event squad (injury replacement etc.)
export const changeEventSquadPlayer = async (req, res) => {
  try {
    const { eventId } = req.params;
    const { teamId, outPlayerId, inPlayerId, reason, notes } = req.body;

    if (!teamId || !outPlayerId || !inPlayerId) {
      return res.status(400).json({ message: "teamId, outPlayerId and inPlayerId are required" });
    }
    if (outPlayerId === inPlayerId) {
      return res.status(400).json({ message: "outPlayer and inPlayer must be different" });
    }

    const validReasons = ["injury", "illness", "disciplinary", "personal", "other"];
    const changeReason = validReasons.includes(reason) ? reason : "other";

    const event = await Event.findById(eventId);
    if (!event) return res.status(404).json({ message: "Event not found" });

    const squadEntry = event.eventSquads.find(s => s.team.toString() === teamId.toString());
    if (!squadEntry) return res.status(404).json({ message: "Squad not found for this team in event" });

    const outIdx = squadEntry.players.findIndex(p => p.toString() === outPlayerId.toString());
    if (outIdx === -1) return res.status(400).json({ message: "outPlayer not in current event squad" });

    // Swap the player in the squad array
    squadEntry.players[outIdx] = inPlayerId;

    // Handle captain/VC/WK role transfer if the outgoing player held a role
    if (squadEntry.captain?.toString() === outPlayerId.toString()) squadEntry.captain = inPlayerId;
    if (squadEntry.viceCaptain?.toString() === outPlayerId.toString()) squadEntry.viceCaptain = inPlayerId;
    const wkIdx = squadEntry.wicketKeepers?.findIndex(w => w.toString() === outPlayerId.toString());
    if (wkIdx !== undefined && wkIdx !== -1) squadEntry.wicketKeepers[wkIdx] = inPlayerId;

    // Log the change
    squadEntry.playerChanges.push({
      outPlayer: outPlayerId,
      inPlayer: inPlayerId,
      reason: changeReason,
      notes: notes || "",
      changedAt: new Date()
    });

    await event.save();
    await event.populate("eventSquads.players", "name role playingRole battingPosition");
    await event.populate("eventSquads.playerChanges.outPlayer", "name role playingRole battingPosition");
    await event.populate("eventSquads.playerChanges.inPlayer", "name role playingRole battingPosition");

    try { getIO().emit("event:squadPlayerChanged", { eventId, teamId, outPlayerId, inPlayerId, reason: changeReason }); } catch {}

    res.status(200).json({ message: "Player changed successfully", event });
  } catch (error) {
    res.status(500).json({ message: "Failed to change squad player", error: error.message });
  }
};

// Add match to event
export const addMatchToEvent = async (req, res) => {
  try {
    const { eventId } = req.params;
    const { matchId } = req.body;

    const event = await Event.findById(eventId);
    if (!event) return res.status(404).json({ message: "Event not found" });

    if (!event.matches.includes(matchId)) {
      event.matches.push(matchId);
      await event.save();
    }

    // Update the match to reference this event
    await Match.findByIdAndUpdate(matchId, { tournament: eventId });

    await event.populate("matches");
    res.status(200).json({ message: "Match added to event", event });
  } catch (error) {
    res.status(500).json({ message: "Failed to add match to event", error: error.message });
  }
};

const FEATURED_EVENT_CAP = 5;

export const toggleEventFeatured = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ message: "Event not found" });

    const enabling = !event.isFeatured;
    if (enabling) {
      const count = await Event.countDocuments({ isFeatured: true });
      if (count >= FEATURED_EVENT_CAP) {
        return res.status(400).json({
          message: `Cannot feature more than ${FEATURED_EVENT_CAP} events at once. Unfeature another event first.`
        });
      }
    }

    event.isFeatured = enabling;
    await event.save();

    try { getIO()?.emit("event:updated", event); } catch {}

    res.status(200).json({
      event,
      isFeatured: event.isFeatured,
      message: enabling ? "Event featured" : "Event unfeatured"
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to toggle event featured", error: error.message });
  }
};
