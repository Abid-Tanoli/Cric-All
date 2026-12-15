import React from "react";
import { Skeleton } from "@shared/ui/shadcn";
import { DetailLayout } from "@shared/ui/patterns";

/** A titled box of label-value rows, the shape of a career or details panel. */
function PanelSkeleton({ rows = 5 }) {
  return (
    <div className="space-y-3">
      <Skeleton className="h-7 w-40" />
      <div className="space-y-4 rounded-xl border border-border bg-card p-4">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center justify-between gap-4">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-5 w-12" />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * The loading state of a detail page: the shapes of the EntityHeader, the
 * StatGrid, the DetailTabs row and two panels, in the same boxes the loaded
 * page uses. It is at least one screen tall, so the footer stays below the
 * fold until the page arrives instead of showing and then jumping away
 * (layout shift, CLS). `label` is what a screen reader hears.
 */
export default function DetailPageSkeleton({ label = "Loading..." }) {
  return (
    <div className="page-container min-h-screen pb-10 pt-4" role="status">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="space-y-5">
        <div className="@container overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex flex-col gap-4 p-4 sm:p-5 @md:flex-row @md:items-center">
            <Skeleton className="size-16 rounded-xl @md:size-20" />
            {/* Kicker, name and one line: the same 20 + 32 + 8 + 24px as the loaded header. */}
            <div className="min-w-0 flex-1">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="mt-1 h-7 w-56 max-w-full" />
              <Skeleton className="mt-2 h-6 w-36" />
            </div>
            <div className="flex items-center gap-2">
              <Skeleton className="h-11 w-28 rounded-lg" />
              <Skeleton className="h-11 w-24 rounded-lg" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="flex flex-col gap-1 rounded-xl border border-border bg-card p-4">
              <Skeleton className="h-5 w-20" />
              <Skeleton className="h-8 w-14" />
            </div>
          ))}
        </div>

        <div className="-mx-4 flex border-b border-border px-4 sm:mx-0 sm:px-0">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="flex min-h-12 items-center px-3">
              <Skeleton className="h-5 w-16" />
            </div>
          ))}
        </div>

        <DetailLayout rail={<PanelSkeleton rows={4} />}>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <PanelSkeleton />
            <PanelSkeleton />
          </div>
        </DetailLayout>
      </div>
    </div>
  );
}
