import { useEffect, useState } from "react";
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@shared/ui/shadcn";
import { Icon } from "@shared/ui/icons";
import { shareLink } from "../../utils/share";
import { printMatchReport } from "../../utils/printMatchReport";

/**
 * The match page's "…" menu (template C): Share and Print / PDF in one place,
 * beside Back, instead of a row of toolbar buttons.
 */
export default function MatchActions({ match }) {
  const [copied, setCopied] = useState(false);
  const title = `${match?.teams?.[0]?.name || "Match"} vs ${match?.teams?.[1]?.name || ""}`.trim();

  useEffect(() => {
    if (!copied) return undefined;
    const timer = window.setTimeout(() => setCopied(false), 2500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const share = async () => {
    const how = await shareLink({ title, text: "Follow the live score on CricAll" });
    if (how === "copied") setCopied(true);
  };

  return (
    <div className="flex items-center gap-2">
      {/* Always in the page, so a screen reader hears the change. */}
      <span role="status" className="text-sm text-muted-foreground">
        {copied ? "Link copied" : ""}
      </span>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="size-12 text-xl" aria-label="Share or print this match">
            <Icon name="more" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-52">
          <DropdownMenuItem onSelect={share}>
            <Icon name="share" />
            Share
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => printMatchReport(match)}>
            <Icon name="printer" />
            Print or save as PDF
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
