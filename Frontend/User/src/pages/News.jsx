import React from "react";
import BlogGallery from "../components/BlogGallery";
import { featureFlags } from "../config/features";
import { EmptyState, PageHeader, SectionHeader } from "@shared/ui/patterns";

// D1 (template A): a light PageHeader and plain section headings, no Night band.
export default function News() {
  const showBlogs = featureFlags().blogs;
  return (
    <div className="page-container space-y-8 pb-8">
      <PageHeader title="News" description="Reports, press releases and match analysis from CricAll." className="pb-0" />

      {showBlogs ? (
        <>
          <section aria-labelledby="news-headlines" className="space-y-4">
            <SectionHeader id="news-headlines" title="Top headlines" />
            <BlogGallery category="General" />
          </section>

          <section aria-labelledby="news-analysis" className="space-y-4">
            <SectionHeader id="news-analysis" title="Match analysis" />
            <BlogGallery category="Match" />
          </section>
        </>
      ) : (
        <EmptyState icon="news" title="No stories yet." description="Check back soon for reports and match analysis." />
      )}
    </div>
  );
}
