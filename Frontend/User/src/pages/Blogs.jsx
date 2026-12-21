import React from "react";
import BlogGallery from "../components/BlogGallery";
import { featureFlags } from "../config/features";
import { EmptyState, PageHeader } from "@shared/ui/patterns";

/** Public /blogs route: the blog feed already used by the home and news pages. */
export default function Blogs() {
  return (
    <div className="page-container pb-8">
      <PageHeader title="Blogs" description="Stories, match reports and updates from local cricket." />
      {featureFlags().blogs ? (
        <BlogGallery category="General" />
      ) : (
        <EmptyState icon="news" title="Blogs are not available right now" />
      )}
    </div>
  );
}
