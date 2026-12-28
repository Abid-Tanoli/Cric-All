import "dotenv/config";
import express from "express";
import http from "http";
import cors from "cors";
import path from "path";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import connectDB, { getDbState, isDbConnected } from "./utils/db.js";
import { initSocket } from "./socket/socket.js";
import { corsOrigin } from "./config/cors.js";
import { applyTrustProxy } from "./config/trustProxy.js";

import authRoutes from "./routes/authRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import playerRoutes from "./routes/playerRoutes.js";
import matchRoutes from "./routes/matchRoutes.js";
import teamRoutes from "./routes/teamRoutes.js";
import liveMatchRoutes from "./routes/liveMatchRoutes.js";
import errorHandler from "./middleware/errorHandler.js";
import log from "./utils/logger.js";
import { initSentry, sentryMiddleware, captureException } from "./utils/sentry.js";
import { redactUrl } from "./utils/redactUrl.js";
import tournamentRoutes from "./routes/tournamentRoutes.js";
import tournamentContentRoutes from "./routes/tournamentContentRoutes.js";
import eventRoutes from "./routes/eventRoutes.js";
import bulkImportRoutes from "./routes/bulkImportRoutes.js";
import blogRoutes from "./routes/blogRoutes.js";
import categoryRoutes from "./routes/categoryRoutes.js";
import seriesRoutes from "./routes/seriesRoutes.js";
import internationalRoutes from "./routes/international.js";
import locationRoutes from "./routes/locationRoutes.js";

// New team categorization routes
import teamCategoryRoutes from "./routes/teamCategoryRoutes.js";
import organizationRoutes from "./routes/organizationRoutes.js";
import invitationRoutes from "./routes/invitationRoutes.js";
import rankingRoutes from "./routes/rankingRoutes.js";
import syncRoutes from "./routes/syncRoutes.js";
import settingsRoutes from "./routes/settingsRoutes.js";
import handlerRoutes from "./routes/handlerRoutes.js";
import { startExternalSyncManager } from "./controllers/settingsController.js";
import uploadRoutes from "./routes/uploadRoutes.js";
import { uploadsDir, ensureUploadsDir, cacheControlForUpload } from "./utils/photoStore.js";

initSentry();

const app = express();
applyTrustProxy(app);

const dbReadyPromise = connectDB();

const corsOptions = {
  origin: corsOrigin,
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  optionsSuccessStatus: 200
};

app.use(cors(corsOptions));

app.use(helmet());

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(cookieParser());

// Local image uploads (Task 6). Ensure the dir exists once at boot; when cloud
// storage env vars (CLOUDINARY_URL / S3_BUCKET) are configured the endpoints
// still respond, redirecting the uploader to configure the adapter instead.
ensureUploadsDir();

// helmet() sets Cross-Origin-Resource-Policy: same-origin on every response,
// which blocks the public/admin SPAs from <img>-loading uploaded files from a
// different origin (net::ERR_BLOCKED_BY_RESPONSE.NotSameOrigin). Uploaded
// photos/logos are intended to render across the user app, admin panel and
// backend alike, so relax CORP for the static /uploads mount only.
app.use("/uploads", (req, res, next) => {
  res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
  next();
});
// Stored filenames are content-derived (or the older random-name scheme), so
// the URL never points at different bytes. Cache aggressively and immutably;
// replacing a photo always writes a new filename instead of overwriting one.
app.use(
  "/uploads",
  express.static(uploadsDir, {
    setHeaders(res, filePath) {
      const cacheControl = cacheControlForUpload(path.basename(filePath));
      if (cacheControl) res.setHeader("Cache-Control", cacheControl);
    },
  })
);

const server = http.createServer(app);

const io = initSocket(server);

app.use((req, res, next) => {
  req.io = io;
  next();
});

app.use((req, res, next) => {
  if (process.env.LOG_REQUESTS === "true") {
    const url = redactUrl(req.originalUrl);
    log.info({ method: req.method, url }, `${req.method} ${url}`);
  }
  next();
});

const databaseBackedPrefixes = [
  "/api/auth",
  "/api/admin",
  "/api/players",
  "/api/matches",
  "/api/teams",
  "/api/livematch",
  "/api/tournaments",
  "/api/events",
  "/api/bulk-import",
  "/api/blogs",
  "/api/categories",
  "/api/series",
  "/api/team-categories",
  "/api/organizations",
  "/api/locations",
  "/api/rankings-v2",
  "/api/sync",
  "/api/settings",
  "/api/shots",
  "/api/fielding-positions",
  "/api/handler"
];

const emptyCollectionResponses = {
  "/api/blogs": [],
  "/api/categories": [],
  "/api/events": [],
  "/api/matches": [],
  "/api/series": [],
  "/api/team-categories": [],
  "/api/teams": [],
  "/api/tournaments": [],
  "/api/shots": { shots: [], grouped: { attacking: [], defensive: [], glancing: [] } },
  "/api/fielding-positions": []
};

app.use((req, res, next) => {
  if (isDbConnected()) return next();

  const isDatabaseBacked = databaseBackedPrefixes.some((prefix) => (
    req.path === prefix || req.path.startsWith(`${prefix}/`)
  ));

  if (!isDatabaseBacked) return next();

  if (req.method === "GET" && Object.hasOwn(emptyCollectionResponses, req.path)) {
    res.set("X-BQ-DB-State", getDbState());
    return res.status(200).json(emptyCollectionResponses[req.path]);
  }

  if (req.method === "GET" && req.path === "/api/players") {
    res.set("X-BQ-DB-State", getDbState());
    return res.status(200).json({
      players: [],
      totalPlayers: 0,
      totalPages: 0,
      currentPage: Number(req.query.page || 1)
    });
  }

  if (req.method === "GET" && req.path.startsWith("/api/players/rankings")) {
    res.set("X-BQ-DB-State", getDbState());
    return res.status(200).json([]);
  }

  if (req.method === "GET" && req.path.startsWith("/api/rankings-v2")) {
    res.set("X-BQ-DB-State", getDbState());
    return res.status(200).json([]);
  }

  return res.status(503).json({
    message: "Database is not connected yet.",
    dbState: getDbState()
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/players", playerRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/teams", teamRoutes);
app.use("/api/livematch", liveMatchRoutes);
app.use("/api/tournaments", tournamentRoutes);
// Tournament-hub sub-resources (content / stats / standings / media / articles).
// Mounted after the legacy router on purpose: its multi-segment paths cannot
// shadow the existing `/:id` reads. See routes/tournamentContentRoutes.js.
app.use("/api/tournaments", tournamentContentRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/bulk-import", bulkImportRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/blogs", blogRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/series", seriesRoutes);
app.use("/api/international", internationalRoutes);
app.use("/api/intl", internationalRoutes);

// New team categorization routes
app.use("/api/team-categories", teamCategoryRoutes);
app.use("/api/organizations", organizationRoutes);
// Curated country > province > district > city > town tree, plus the
// authenticated "Other (add new)" suggestion flow and admin management.
app.use("/api/locations", locationRoutes);
// Personal invitation inbox (accept/reject an org invitation addressed to me).
app.use("/api/invitations", invitationRoutes);
app.use("/api/rankings-v2", rankingRoutes);

// Optional external sync routes.
app.use("/api/sync", syncRoutes);

// Runtime toggles for external API sync / free Cricbuzz provider.
app.use("/api/settings", settingsRoutes);

// Handler / Organization Admin dashboard endpoints.
app.use("/api/handler", handlerRoutes);

// Cricket shots & fielding positions routes
import shotRoutes from "./routes/shotRoutes.js";
import fieldingPositionRoutes from "./routes/fieldingPositionRoutes.js";
import commentaryRoutes from "./routes/commentaryRoutes.js";
import communityRoutes from "./routes/communityRoutes.js";
import shareRoutes from "./routes/shareRoutes.js";
import seoRoutes from "./routes/seoRoutes.js";
app.use("/api/shots", shotRoutes);
app.use("/api/fielding-positions", fieldingPositionRoutes);
app.use("/api/commentary", commentaryRoutes);
app.use("/api/community", communityRoutes);
app.use("/share", shareRoutes);
// Dynamic sitemap of public club, team, tournament and match pages (T5.2).
app.use("/api/seo", seoRoutes);

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    status: "ok",
    dbState: getDbState(),
    dbConnected: isDbConnected(),
    message: "CricAll API is running",
    timestamp: new Date().toISOString()
  });
});

app.get("/", (req, res) => {
  res.json({
    message: "CricAll API Server",
    version: "1.0.0",
    endpoints: {
      auth: "/api/auth",
      admin: "/api/admin",
      players: "/api/players",
      matches: "/api/matches",
      teams: "/api/teams",
      livematch: "/api/livematch"
    }
  });
});

app.use(sentryMiddleware);
app.use(errorHandler);

app.use((req, res) => {
  res.status(404).json({
    message: "Route not found",
    path: req.path
  });
});

const PORT = process.env.PORT || 5000;
const shouldListen = process.env.VERCEL !== "1";

// Seed default team categories on startup
import TeamCategory from "./models/TeamCategory.js";
(async () => {
  try {
    const connection = await dbReadyPromise;
    if (!connection) return;
    await TeamCategory.seedDefaults();
    console.log("Default team categories seeded");
  } catch (e) {
    // ignore if already seeded
  }
})();

// Phone-signup identity indexes: rebuild the email index as unique+sparse and
// ensure the phone index on databases created before phone signup existed.
// Best-effort — never blocks startup. See utils/identityIndexes.js.
import { ensureUserIdentityIndexes } from "./utils/identityIndexes.js";
// Invitation addressing indexes: databases created before invitations could be
// addressed by phone hold the old {organization, email} partial index, which
// treats two phone-only invites as a duplicate key. Best-effort too — see
// utils/invitationIndexes.js.
import { ensureInvitationAddressIndexes } from "./utils/invitationIndexes.js";
// Community content unique indexes (one report / one like per user per post).
// Same best-effort boot-time ensure: the schema specs are valid, but a fresh
// database only materialises a collection on first write, and Mongoose's lazy
// init can trail that write — the index must exist before concurrency can
// race the app's duplicate guards. See utils/communityIndexes.js.
import { ensureCommunityIndexes } from "./utils/communityIndexes.js";
(async () => {
  try {
    const connection = await dbReadyPromise;
    if (!connection) return;
    await ensureUserIdentityIndexes();
    await ensureInvitationAddressIndexes();
    await ensureCommunityIndexes();
  } catch (e) {
    // logged inside; never fatal
  }
})();

// Seed master data (cricket shots & fielding positions) on startup
import { seedCricketShots } from "./seed/cricketShots.js";
import { seedFieldingPositions } from "./seed/fieldingPositions.js";
(async () => {
  try {
    await seedCricketShots();
    await seedFieldingPositions();
  } catch (e) {
    // ignore if already seeded
  }
})();

if (shouldListen) {
  server.listen(PORT, () => {
    log.info({ port: PORT }, `CricAll API running on port ${PORT}`);
    log.info('Socket.IO ready for connections');
    log.info('CORS enabled for configured origins');

    // External live providers are optional and can consume quota, so they only
    // run when explicitly enabled. The runtime sync manager re-reads the
    // SystemSettings document on a short interval (and right after any PUT to
    // /api/settings/external-api), so sync can be toggled on/off without a restart.
    //
    // The first evaluateExternalSync() reads SystemSettings (via
    // systemsettings.findOne()), so it must wait for the Mongo connection. The
    // HTTP server itself stays un-blocked — only the sync manager's first run
    // waits on the dbReadyPromise to avoid the startup MongooseError.
    (async () => {
      const connection = await dbReadyPromise;
      if (!connection) return;
      startExternalSyncManager(io);
      log.info('External sync manager started (see GET /api/settings/external-api)');
    })().catch((err) => {
      log.error(err, 'Failed to start external sync manager');
    });
  });
}

server.on("error", (error) => {
  log.error(error, "Server error");
  process.exit(1);
});

server.on('upgrade', (req, socket, head) => {
  const url = req.url || '';
  // Allow Vite HMR WebSocket to pass through when proxied
  if (url.includes('/@vite') || url.includes('/@react-refresh') || url.includes('__vite_ping')) {
    socket.destroy();
    return;
  }
  // Socket.IO will handle its own upgrades
});

process.on("SIGTERM", () => {
  log.info("SIGTERM signal received: closing HTTP server");
  server.close(() => {
    log.info("HTTP server closed");
    process.exit(0);
  });
});

process.on("unhandledRejection", (reason) => {
  log.error({ reason }, "Unhandled Rejection");
  captureException(reason instanceof Error ? reason : new Error(String(reason)));
});

process.on("uncaughtException", (error) => {
  log.error(error, "Uncaught Exception");
  captureException(error);
  process.exit(1);
});

export default app;
