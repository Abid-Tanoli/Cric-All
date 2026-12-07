import React from "react";
import BlogGallery from "../components/BlogGallery";
import { featureFlags } from "../config/features";

export default function News() {
  return (
    <div className="bg-cric-bg min-h-screen">
      <div className="bg-night pt-32 pb-20 px-4 text-center relative overflow-hidden">
        
        <div className="max-w-4xl mx-auto relative z-10">
          <h1 className="text-5xl md:text-7xl font-black text-night-foreground italic capitalize tracking-tighter leading-none mb-6">
            Latest <span className="text-primary">Stories</span>
          </h1>
          <p className="text-night-muted text-lg md:text-xl font-bold max-w-2xl mx-auto">
            Official reports, press releases, and behind-the-scenes insights from the league.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-20">
         <div className="space-y-16">
            {featureFlags().blogs && (
              <>
                <section>
                   <div className="flex items-center gap-4 mb-12">
                      <div className="h-0.5 flex-1 bg-cric-border" />
                      <h2 className="text-2xl font-black text-cric-accent tracking-tighter italic">Top Headlines</h2>
                      <div className="h-0.5 flex-1 bg-cric-border" />
                   </div>
                   <BlogGallery category="General" />
                </section>

                <section>
                   <div className="flex items-center gap-4 mb-12">
                      <div className="h-0.5 flex-1 bg-cric-border" />
                      <h2 className="text-2xl font-black text-cric-accent tracking-tighter italic">Match Analysis</h2>
                      <div className="h-0.5 flex-1 bg-cric-border" />
                   </div>
                   <BlogGallery category="Match" />
                </section>
              </>
            )}
         </div>
      </div>
    </div>
  );
}
