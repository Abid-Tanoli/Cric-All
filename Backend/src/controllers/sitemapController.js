import { publicSitemapEntries, renderSitemapXml } from "../services/sitemapService.js";

/** GET /api/seo/sitemap.xml: public club, team, tournament and match pages. */
export const getPublicSitemap = async (req, res) => {
  try {
    const xml = renderSitemapXml(await publicSitemapEntries());
    res.set("Content-Type", "application/xml; charset=utf-8");
    res.set("Cache-Control", "public, max-age=3600");
    return res.status(200).send(xml);
  } catch (error) {
    console.error("Error building sitemap:", error);
    res.set("Retry-After", "3600");
    return res.status(503).json({ message: "Sitemap is not available right now" });
  }
};
