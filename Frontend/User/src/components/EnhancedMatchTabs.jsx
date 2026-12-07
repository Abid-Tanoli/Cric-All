import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  PRIMARY_TABS, MORE_TABS, idOf, sameId, teamName, longTeamName, playerName,
  number, formatOvers, getMatchBanner, collectPlayers, currentInningsOf, getTeamById,
  getTarget, getRrr, getCrr, getResultLine, getTossLine
} from "../utils/matchHelpers";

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

// Underlined tab look (scoreboard style) on the kit Tabs trigger.
const TAB_CLASS =
  "rounded-none border-b-2 border-transparent px-3 hover:text-ui-text data-[state=active]:border-ui-accent data-[state=active]:bg-transparent data-[state=active]:text-ui-accent data-[state=active]:shadow-none";

const EnhancedMatchTabs = ({ match, matchId }) => {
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
  const isMoreTab = visibleMoreTabs.some((tab) => tab.id === effectiveTab);
  // Phones (under 640px) fit three tabs and More; the rest of the first row moves into More
  // there, so no tab is cut off.
  const PHONE_TABS = 3;
  const phoneMoreTabs = visiblePrimaryTabs.slice(PHONE_TABS);
  const phoneMoreTab = phoneMoreTabs.find((tab) => tab.id === effectiveTab);

  const players = useMemo(() => collectPlayers(match), [match]);
  const currentInnings = currentInningsOf(match);
  const currentIndex = Math.min(number(match?.currentInnings), Math.max((match?.innings || []).length - 1, 0));
  const battingTeam = getTeamById(match, currentInnings?.team);
  const bowlingTeam = (match?.teams || []).find((team) => !sameId(team, currentInnings?.team));
  const target = getTarget(match);
  const rrr = getRrr(match, currentInnings);
  const selectedInningsData = match?.innings?.[selectedInnings] || currentInnings;
  const selectedBattingTeam = getTeamById(match, selectedInningsData?.team);
  const banner = getMatchBanner(match);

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
  const batterRows = currentInnings?.batting || [];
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
  const currentPartnership = (currentInnings?.partnerships || [])[(currentInnings?.partnerships || []).length - 1] || { runs: 0, balls: 0 };

  return (
    <main className="min-h-screen bg-cric-bg text-cric-text overflow-x-clip">
      <section ref={heroRef} className="bg-night text-night-foreground">
        <div className="@container page-container py-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm sm:text-sm font-semibold capitalize text-night-muted">
            <span className="min-w-0 truncate">{match.tournament?.name || match.matchType || "Live Cricket"}</span>
            {banner?.text ? (
              <Badge variant="outline" className={cn("border-white/30 text-night-foreground", banner.tone)}>
                {banner.live && <span aria-hidden="true" className="h-2 w-2 rounded-full bg-current" />}
                {banner.text}
              </Badge>
            ) : null}
          </div>
          <div className="mt-3 sm:mt-4 grid gap-3 lg:grid-cols-[1fr_auto] lg:items-end">
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight break-words leading-tight">
                {longTeamName(match.teams?.[0])} vs {longTeamName(match.teams?.[1])}
              </h1>
              <p className="mt-1 text-sm text-night-muted break-words">{match.venue || "Venue TBC"}</p>
              {getResultLine(match) && <p className="mt-1.5 text-sm font-semibold text-night-foreground">{getResultLine(match)}</p>}
            </div>
            <Card className="match-score-card gap-0 border-transparent px-4 py-3 shadow-lg sm:px-4 sm:py-3 w-full sm:w-auto sm:min-w-[160px] lg:text-right">
              <div className="text-sm font-bold capitalize text-ui-muted truncate">{longTeamName(battingTeam)}</div>
              <div className="mt-1 font-display text-score-hero font-bold tabular-nums">
                {number(currentInnings?.runs)}/{number(currentInnings?.wickets)}
              </div>
              <div className="text-sm font-semibold text-ui-muted mt-1">
                {formatOvers(currentInnings?.balls)} ov
                {target > 0 && <span className="ml-1.5 text-ui-accent">T:{target}</span>}
              </div>
              {rrr && target > 0 && (
                <div className="text-sm font-semibold text-ui-muted mt-0.5">RRR {rrr}</div>
              )}
            </Card>
          </div>
        </div>
      </section>

      <Tabs value={effectiveTab} onValueChange={setActiveTab} className="gap-0">
      <nav aria-label="Match sections" className="sticky top-[var(--app-header-h,0px)] z-30 border-b border-ui-divider bg-ui-surface/95 backdrop-blur supports-[backdrop-filter]:bg-ui-surface/90">
        <div className="page-container flex items-center gap-1">
          <TabsList className="min-w-0 flex-1 gap-1 rounded-none bg-transparent p-0">
            {visiblePrimaryTabs.map((tab, index) => (
              <TabsTrigger key={tab.id} value={tab.id} onClick={() => setActiveTab(tab.id)} className={cn(TAB_CLASS, index >= PHONE_TABS && "hidden sm:inline-flex")}>
                {tab.label}
              </TabsTrigger>
            ))}
            {/* Desktop: every tab in one row. Phones open the rest from More. */}
            {visibleMoreTabs.map((tab) => (
              <TabsTrigger key={tab.id} value={tab.id} onClick={() => setActiveTab(tab.id)} className={cn(TAB_CLASS, "hidden lg:inline-flex")}>
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
          <DropdownMenu open={moreOpen} onOpenChange={setMoreOpen}>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                className={cn(
                  "lg:hidden shrink-0 rounded-none border-b-2 px-3",
                  isMoreTab || moreOpen
                    ? "border-ui-accent text-ui-accent"
                    : phoneMoreTab
                      ? "border-ui-accent text-ui-accent sm:border-transparent sm:text-ui-muted"
                      : "border-transparent text-ui-muted",
                )}
              >
                More {isMoreTab ? ` · ${visibleMoreTabs.find((t) => t.id === effectiveTab)?.label}` : ""}
                {phoneMoreTab && <span className="sm:hidden">· {phoneMoreTab.label}</span>}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-[180px]">
              {phoneMoreTabs.map((tab) => (
                <DropdownMenuItem
                  key={tab.id}
                  onSelect={() => setActiveTab(tab.id)}
                  className={cn("sm:hidden", effectiveTab === tab.id && "bg-ui-primary/10 font-semibold text-ui-accent")}
                >
                  {tab.label}
                </DropdownMenuItem>
              ))}
              {visibleMoreTabs.map((tab) => (
                <DropdownMenuItem
                  key={tab.id}
                  onSelect={() => setActiveTab(tab.id)}
                  className={effectiveTab === tab.id ? "bg-ui-primary/10 font-semibold text-ui-accent" : undefined}
                >
                  {tab.label}
                </DropdownMenuItem>
              ))}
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
                useAiCommentary={match?.useAiCommentary === true}
                target={number(currentInnings?.target)}
                totalOvers={match?.totalOvers}
                onSwitchTab={setActiveTab}
              />
              </div>
            </section>
            <aside className="space-y-3 sm:space-y-4 min-w-0">
              <div className="match-card"><MiniInfo match={match} /></div>
              <div className="match-card"><ScoreBreakdown match={match} /></div>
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
          <aside className="hidden min-w-0 space-y-4 xl:block" aria-label="Match details">
            <div className="match-card"><MiniInfo match={match} /></div>
            <div className="match-card"><ScoreBreakdown match={match} /></div>
          </aside>
          </div>
        )}
      </TabsContent>
      </Tabs>
    </main>
  );
};

export default EnhancedMatchTabs;
