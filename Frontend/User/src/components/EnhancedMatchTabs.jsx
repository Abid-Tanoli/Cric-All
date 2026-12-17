import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  PRIMARY_TABS, MORE_TABS, idOf, sameId, longTeamName,
  number, formatOvers, collectPlayers, currentInningsOf, getTeamById,
  getTarget, getRrr, getCrr, getResultLine, battingRowsWithCrease
} from "../utils/matchHelpers";
import { matchBandLabel, matchRowStatus } from "../utils/matchRow";
import { currentPartnershipOf } from "@shared/scoring/utils/partnership";

import SummaryTab from "./SummaryTab";
import ScoreSummary from "./ScoreSummary";
import CurrentPlayers from "./CurrentPlayers";
import RecentBalls from "./RecentBalls";
import CommentaryPreview from "./CommentaryPreview";
import MiniInfo from "./MiniInfo";
import ScoreBreakdown from "./ScoreBreakdown";
import ScorecardTab from "./ScorecardTab";
import CommentaryTab from "./CommentaryTab";
import PlayingXITab from "./PlayingXITab";
import OversTab from "./OversTab";
import LiveStatsTab from "./LiveStatsTab";
import PartnershipsTab from "./PartnershipsTab";
import GraphsTab from "./GraphsTab";
import MatchInfoTab from "./MatchInfoTab";
import StatsTab from "./StatsTab";
import WagonWheelTab from "./WagonWheelTab";
import MatchMiniScore from "./MatchMiniScore";
import {
  Badge, Button, Card, Tabs, TabsList, TabsTrigger, TabsContent,
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, cn,
} from "@shared/ui/shadcn";

/**
 * The match state in the score band. A live state is the live colour and
 * always says "Live"; anything else is a quiet outline on the Night band.
 */
function MatchStatusBadge({ match }) {
  const label = matchBandLabel(match);
  if (!label) return null;
  if (matchRowStatus(match).status === "live") {
    return (
      <Badge variant="live" className="gap-1.5">
        <span aria-hidden="true" className="size-2 rounded-full bg-current" />
        {label}
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="border-night-muted/60 text-night-foreground">
      {label}
    </Badge>
  );
}

/*
 * How many match tabs fit in the row: 3 on a phone and a small tablet, 4 from
 * 768px, 6 from 1024px and all 12 from 1280px (measured: the 12 labels need
 * about 1,130px). The rest sit under More, so a label is never cut off (D3).
 */
const ROW_COUNTS = [3, 4, 6];
const tabRowClass = (index) =>
  index < 3 ? "" : index < 4 ? "hidden md:inline-flex" : index < 6 ? "hidden lg:inline-flex" : "hidden xl:inline-flex";
const tabMenuClass = (index) => (index < 4 ? "md:hidden" : index < 6 ? "lg:hidden" : "xl:hidden");
const moreButtonClass = (count) => (count <= 3 ? "hidden" : count <= 4 ? "md:hidden" : count <= 6 ? "lg:hidden" : "xl:hidden");
// More carries the underline at the widths where the open tab is inside it.
const moreActiveClass = (index) =>
  index < 3 ? "" : index < 4 ? "max-md:border-link max-md:text-link" : index < 6 ? "max-lg:border-link max-lg:text-link" : "border-link text-link";
const moreLabelClass = (index) =>
  index < 3 ? "hidden" : index < 4 ? "hidden sm:inline md:hidden" : index < 6 ? "hidden sm:inline lg:hidden" : "hidden sm:inline";

// Underlined tab look (scoreboard style) on the kit Tabs trigger.
const TAB_CLASS =
  "rounded-none border-b-2 border-transparent px-2 sm:px-3 hover:text-foreground data-[state=active]:border-link data-[state=active]:bg-transparent data-[state=active]:text-link data-[state=active]:shadow-none";

const EnhancedMatchTabs = ({ match, matchId, afterContent = null, railAd = null }) => {
  // A manually entered (paper) match has no ball-by-ball timeline, so the
  // live/commentary/overs tabs are hidden and the page opens on the scorecard.
  const isManual = match?.source === "manual";
  const visiblePrimaryTabs = isManual
    ? PRIMARY_TABS.filter((tab) => tab.id !== "live" && tab.id !== "commentary")
    : PRIMARY_TABS;
  const visibleMoreTabs = isManual
    ? MORE_TABS.filter((tab) => tab.id !== "overs" && tab.id !== "live-stats")
    : MORE_TABS;
  const availableTabs = [...visiblePrimaryTabs, ...visibleMoreTabs];

  const [activeTab, setActiveTab] = useState(isManual ? "scorecard" : "live");
  const [selectedInnings, setSelectedInnings] = useState(0);
  const [visibleOvers, setVisibleOvers] = useState(5);
  const [moreOpen, setMoreOpen] = useState(false);
  const effectiveTab = availableTabs.some((tab) => tab.id === activeTab)
    ? activeTab
    : (isManual ? "scorecard" : "live");
  const activeIndex = Math.max(0, availableTabs.findIndex((tab) => tab.id === effectiveTab));
  const activeLabel = availableTabs[activeIndex]?.label || "";

  const players = useMemo(() => collectPlayers(match), [match]);
  const currentInnings = currentInningsOf(match);
  const battingTeam = getTeamById(match, currentInnings?.team);
  const bowlingTeam = (match?.teams || []).find((team) => !sameId(team, currentInnings?.team));
  const target = getTarget(match);
  const rrr = getRrr(match, currentInnings);
  const selectedInningsData = match?.innings?.[selectedInnings] || currentInnings;
  const selectedBattingTeam = getTeamById(match, selectedInningsData?.team);

  // Step 3.6: when the hero has scrolled up under the app header, show the
  // mini scoreboard under the tabs. The header publishes its height as
  // --app-header-h (Header.jsx).
  const heroRef = useRef(null);
  const [heroGone, setHeroGone] = useState(false);
  const hasMatch = Boolean(match);
  useEffect(() => {
    const el = heroRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;
    const headerHeight = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--app-header-h")) || 0;
    const observer = new IntersectionObserver(([entry]) => setHeroGone(!entry.isIntersecting), {
      rootMargin: `-${Math.round(headerHeight)}px 0px 0px 0px`,
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMatch]);

  if (!match) return null;

  const strikerId = idOf(currentInnings?.onStrikeBatsman || currentInnings?.currentBatsman1);
  // Batters at the crease who have not faced a ball have no stored row yet;
  // without them the Live tab said "Batters will appear after scoring starts"
  // or showed one batter (QA 15 Dec 2026).
  const batterRows = battingRowsWithCrease(currentInnings);
  const striker = batterRows.find((row) => sameId(row.player, strikerId));
  const partner = batterRows.find(
    (row) =>
      sameId(row.player, currentInnings?.currentBatsman1) ||
      sameId(row.player, currentInnings?.currentBatsman2)
  );
  const nonStriker = batterRows.find(
    (row) =>
      !sameId(row.player, strikerId) &&
      (sameId(row.player, currentInnings?.currentBatsman1) || sameId(row.player, currentInnings?.currentBatsman2))
  ) || (partner && !sameId(partner.player, strikerId) ? partner : null);
  const bowler = (currentInnings?.bowling || []).find((row) => sameId(row.player, currentInnings?.currentBowler));
  const recentOvers = currentInnings?.oversHistory || [];
  // Who is batting now, so the newest over's "At the crease" can name a new
  // batter before he faces a ball.
  const crease = {
    onStrike: currentInnings?.onStrikeBatsman,
    batters: [currentInnings?.currentBatsman1, currentInnings?.currentBatsman2],
  };
  // Between a wicket and the new pair's first ball no stand is in progress.
  const currentPartnership = currentPartnershipOf(currentInnings) || { runs: 0, balls: 0 };

  return (
    <div className="min-h-screen bg-background text-foreground overflow-x-clip">
      <section ref={heroRef} className="bg-night text-night-foreground">
        <div className="@container page-container py-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold text-night-muted">
            <span className="min-w-0 truncate">{match.tournament?.name || match.matchType || "Live cricket"}</span>
            <MatchStatusBadge match={match} />
          </div>
          <div className="mt-3 sm:mt-4 grid gap-3 lg:grid-cols-[1fr_auto] lg:items-end">
            <div className="min-w-0">
              <h1 className="font-display text-title-page font-bold break-words">
                {longTeamName(match.teams?.[0])} vs {longTeamName(match.teams?.[1])}
              </h1>
              <p className="mt-1 text-sm text-night-muted break-words">{match.venue || "Venue TBC"}</p>
              {getResultLine(match) && <p className="mt-1.5 text-sm font-semibold text-night-foreground">{getResultLine(match)}</p>}
            </div>
            <Card className="match-score-card gap-0 border-transparent px-4 py-3 sm:px-4 sm:py-3 w-full sm:w-auto sm:min-w-[160px] lg:text-right">
              <div className="text-sm font-semibold text-muted-foreground truncate">{longTeamName(battingTeam)}</div>
              <div className="mt-1 font-display text-score-hero font-bold tabular-nums">
                {number(currentInnings?.runs)}/{number(currentInnings?.wickets)}
              </div>
              <div className="text-sm font-semibold text-muted-foreground mt-1">
                {formatOvers(currentInnings?.balls)} ov
                {target > 0 && <span className="ml-1.5 text-link">T:{target}</span>}
              </div>
              {rrr && target > 0 && (
                <div className="text-sm font-semibold text-muted-foreground mt-0.5">RRR {rrr}</div>
              )}
            </Card>
          </div>
        </div>
      </section>

      <Tabs value={effectiveTab} onValueChange={setActiveTab} className="gap-0">
      <nav aria-label="Match sections" className="sticky top-[var(--app-header-h,0px)] z-30 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/90">
        <div className="page-container flex items-center gap-1">
          <TabsList className="min-w-0 flex-1 gap-1 rounded-none bg-transparent p-0">
            {availableTabs.map((tab, index) => (
              <TabsTrigger key={tab.id} value={tab.id} onClick={() => setActiveTab(tab.id)} className={cn(TAB_CLASS, tabRowClass(index))}>
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
          <DropdownMenu open={moreOpen} onOpenChange={setMoreOpen}>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                className={cn(
                  "shrink-0 gap-1.5 rounded-none border-b-2 border-transparent px-2 text-muted-foreground sm:px-3",
                  moreButtonClass(availableTabs.length),
                  moreOpen ? "border-link text-link" : moreActiveClass(activeIndex),
                )}
              >
                More
                {/* Which section is open, where the row has room for it (not on a phone). */}
                <span className={cn("max-w-32 truncate", moreLabelClass(activeIndex))}>· {activeLabel}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-48">
              {availableTabs.map((tab, index) =>
                index < ROW_COUNTS[0] ? null : (
                  <DropdownMenuItem
                    key={tab.id}
                    onSelect={() => setActiveTab(tab.id)}
                    className={cn(tabMenuClass(index), effectiveTab === tab.id && "font-semibold text-link")}
                  >
                    {tab.label}
                  </DropdownMenuItem>
                ),
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {/* Hangs below the tabs (absolute), so the page under it does not jump. */}
        {heroGone && (
          <MatchMiniScore
            match={match}
            currentInnings={currentInnings}
            target={target}
            rrr={rrr}
            className="absolute inset-x-0 top-full"
          />
        )}
      </nav>

      <TabsContent value={effectiveTab} className="page-container w-full min-w-0 py-4 sm:py-5">
        {effectiveTab === "live" && (
          <div className="grid gap-4 lg:gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
            <section className="space-y-3 sm:space-y-4 min-w-0">
              <div className="match-card">
              <ScoreSummary
                innings={currentInnings}
                battingTeam={battingTeam}
                bowlingTeam={bowlingTeam}
                crr={getCrr(currentInnings)}
                rrr={rrr}
                target={target}
                totalOvers={match.totalOvers}
                partnership={currentPartnership}
                striker={striker}
                nonStriker={nonStriker}
                bowler={bowler}
                strikerId={strikerId}
                players={players}
              />
              </div>
              <div className="match-card match-table-scroll">
              <CurrentPlayers
                striker={striker}
                nonStriker={nonStriker}
                bowler={bowler}
                strikerId={strikerId}
                players={players}
                innings={currentInnings}
              />
              </div>
              <div className="match-card">
              <RecentBalls overs={recentOvers} />
              </div>
              <div className="match-card">
              <CommentaryPreview
                overs={recentOvers}
                players={players}
                crease={crease}
                useAiCommentary={match?.useAiCommentary === true}
                target={number(currentInnings?.target)}
                totalOvers={match?.totalOvers}
                onSwitchTab={setActiveTab}
              />
              </div>
            </section>
            <aside className="space-y-3 sm:space-y-4 min-w-0 [--ad-rail-offset:6rem]">
              <div className="match-card"><MiniInfo match={match} /></div>
              <div className="match-card"><ScoreBreakdown match={match} /></div>
              {railAd}
            </aside>
          </div>
        )}

        {effectiveTab !== "live" && (
          <div className="grid gap-4 lg:gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0">
        {effectiveTab === "scorecard" && (
          <ScorecardTab
            match={match}
            innings={selectedInningsData}
            selectedInnings={selectedInnings}
            setSelectedInnings={setSelectedInnings}
            battingTeam={selectedBattingTeam}
            players={players}
          />
        )}

        {effectiveTab === "commentary" && (
          <CommentaryTab
            overs={recentOvers}
            players={players}
            crease={crease}
            useAiCommentary={match?.useAiCommentary === true}
            target={number(currentInnings?.target)}
            totalOvers={match?.totalOvers}
            visibleOvers={visibleOvers}
            onLoadMore={() => setVisibleOvers((value) => value + 5)}
          />
        )}

        {effectiveTab === "playing-xi" && <PlayingXITab match={match} players={players} />}

        {effectiveTab === "overs" && <OversTab matchId={matchId || match?._id} />}

        {effectiveTab === "live-stats" && <LiveStatsTab matchId={matchId || match?._id} />}

        {effectiveTab === "summary" && <SummaryTab match={match} allPlayers={players} />}

        {effectiveTab === "partnerships" && (
          <PartnershipsTab match={match} innings={currentInnings} players={players} />
        )}

        {effectiveTab === "graphs" && (
          <GraphsTab match={match} matchId={matchId} innings={currentInnings} />
        )}

        {effectiveTab === "info" && <MatchInfoTab match={match} />}

        {effectiveTab === "stats" && <StatsTab match={match} players={players} />}

        {effectiveTab === "wagon" && <WagonWheelTab match={match} players={players} />}
          </div>
          {/* Desktop only: keeps the match context beside long tables. */}
          <aside className="hidden min-w-0 space-y-4 xl:block [--ad-rail-offset:6rem]" aria-label="Match details">
            <div className="match-card"><MiniInfo match={match} /></div>
            <div className="match-card"><ScoreBreakdown match={match} /></div>
            {/* Z4 (1280+): the rail is as tall as the tab, so the ad stays in view. */}
            {railAd}
          </aside>
          </div>
        )}
        {afterContent ? <div className="mt-6 min-w-0">{afterContent}</div> : null}
      </TabsContent>
      </Tabs>
    </div>
  );
};

export default EnhancedMatchTabs;
