import express from "express";
import { getPublicSitemap } from "../controllers/sitemapController.js";
import { getSeoPageMeta, renderSeoPage } from "../controllers/seoPageController.js";

const router = express.Router();

// Public and unauthenticated: robots.txt on the User site points crawlers here.
router.get("/sitemap.xml", getPublicSitemap);

// The User app's page for a public detail URL, with its own meta (design D5).
// nginx sends /match/*, /teams/*, /club/*, /series/* and /players/* here; see
// docs/vps-deploy-runbook.md ("Server meta for public pages").
router.get("/page", renderSeoPage);

// The same meta as JSON, for the User app after an in-app navigation.
router.get("/meta", getSeoPageMeta);

export default router;
