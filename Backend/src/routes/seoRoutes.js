import express from "express";
import { getPublicSitemap } from "../controllers/sitemapController.js";

const router = express.Router();

// Public and unauthenticated: robots.txt on the User site points crawlers here.
router.get("/sitemap.xml", getPublicSitemap);

export default router;
