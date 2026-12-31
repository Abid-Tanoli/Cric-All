import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, NavLink, useNavigate, useParams } from "react-router-dom";
import { API_BASE_URL } from "../../../../Shared/config/env.js";
import { ScoringAdaptersProvider } from "../../../../Shared/scoring/ScoringAdapters";
import SharedManageScore from "../../../../Shared/scoring/ManageScore";
import ScoringConfirmModal from "../../../../Shared/scoring/components/ScoringConfirmModal";
import { TAB_ROUTE_BY_ID } from "../../../../Shared/scoring/components/ScoreManagement/constants";
import { addOrgTeamPlayer, getMyOrgAccess, getMatchDetail, listOrgMatches } from "../../services/organizationApi";
import { api } from "../../services/api";
import IssueReportButton from "../../components/IssueReportButton";
import { initSocket, joinMatchRoom, leaveMatchRoom } from "../../services/socket";
import { PERMISSIONS, can } from "../../lib/orgUi";
import { isFeatureEnabled } from "../../config/features";
import { Button } from "@shared/ui/shadcn";
import { playersPerSide } from "@shared/scoring/utils/sideSize";

const idOf = (value) => String(value?._id || value || "");

// The signed-in account is cached at login. When it is missing we let the
// server be the authority rather than guessing and blocking a valid scorer.
const signedInUserId = () => {
  try {
    const user = JSON.parse(localStorage.getItem("bq_user") || "null");
    return idOf(user?._id || user?.id);
  } catch {
    return "";
  }
};

function AccessMessage({ title, children, orgId }) {
  return (
    <div className="min-h-[65vh] bg-background px-4 py-10 text-foreground">
      <div className="mx-auto max-w-xl rounded-xl border border-border bg-card p-6 text-center sm:p-10">
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="mt-3 text-sm font-semibold text-muted-foreground">{children}</p>
        <Link
          to={`/organization?org=${orgId}`}
          className="mt-6 inline-flex min-h-12 items-center justify-center rounded-xl bg-link px-6 py-3 text-sm font-bold text-link-foreground"
        >
          Back to organization
        </Link>
      </div>
    </div>
  );
}

export default function OrgMatchScoring() {
  const { orgId, matchId, tab } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [access, setAccess] = useState(null);
  const [orgMatches, setOrgMatches] = useState([]);
  const [matchDetail, setMatchDetail] = useState(null);
  // "host" when the fixture is another club's and the host has not chosen
  // this user as scorer; "club" for a fixture of this club assigned elsewhere.
  const [assignmentBlocked, setAssignmentBlocked] = useState(false);
  // A match request the other club has not accepted (QA gap 2): its list item.
  const [unconfirmedRequest, setUnconfirmedRequest] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [overlayCopied, setOverlayCopied] = useState(false);
  const [issueReportOpen, setIssueReportOpen] = useState(false);

  const showToast = useCallback((message, type = "info") => {
    const id = Date.now() + Math.random();
    setToasts((current) => [...current.slice(-2), { id, message, type }]);
    window.setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), 4000);
  }, []);

  const copyOverlayLink = useCallback(async () => {
    const url = `${window.location.origin}/overlay/${matchId}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const input = document.createElement("textarea");
        input.value = url;
        input.setAttribute("readonly", "");
        input.style.position = "absolute";
        input.style.left = "-9999px";
        document.body.appendChild(input);
        input.select();
        document.execCommand("copy");
        document.body.removeChild(input);
      }
      setOverlayCopied(true);
      window.setTimeout(() => setOverlayCopied(false), 2000);
    } catch {
      showToast("Could not copy overlay link", "error");
    }
  }, [matchId, showToast]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError("");
      setAssignmentBlocked(false);
      setUnconfirmedRequest(null);
      try {
        const organizationAccess = await getMyOrgAccess(orgId);
        if (!active) return;
        if (!can(organizationAccess?.permissions || [], PERMISSIONS.SCORE_MATCH)) {
          setAccess(organizationAccess);
          setLoading(false);
          return;
        }

        const response = await listOrgMatches(orgId);
        const matches = Array.isArray(response?.items) ? response.items : [];
        const target = matches.find((item) => idOf(item) === String(matchId));
        if (!target) {
          setAccess(organizationAccess);
          setOrgMatches([]);
          setLoading(false);
          return;
        }
        if (["pending", "declined"].includes(target.request?.status)) {
          // The server keeps it private and refuses setup and scoring.
          setAccess(organizationAccess);
          setOrgMatches(matches);
          setUnconfirmedRequest(target);
          setLoading(false);
          return;
        }
        const detail = await getMatchDetail(matchId);
        const detailOrgId = idOf(detail.organizationRef);
        // An away fixture belongs to its host club, which the list names.
        const expectedHost = target.isAway ? idOf(target.host) : String(orgId);
        if (detailOrgId && detailOrgId !== expectedHost) {
          setAccess(organizationAccess);
          setOrgMatches([]);
          setLoading(false);
          return;
        }

        if (!active) return;

        // Mirror the server's SCORE_MATCH rule before opening the screen: an
        // assigned fixture is not open to every score_handler in the club.
        const assigned = (detail.assignedScorers || []).map(idOf);
        const roles = organizationAccess?.roles || [];
        const platformAdmin = Boolean(organizationAccess?.isPlatformAdmin);
        const supervisory = platformAdmin || roles.some((role) => ["owner", "admin", "manager"].includes(role));
        const userId = signedInUserId();
        // An away fixture is scored only by the user the host has chosen; this
        // club's own owner/manager has no supervisory say over it.
        const blocked = target.isAway
          ? !platformAdmin && !assigned.includes(userId)
          : assigned.length && userId && !supervisory && !assigned.includes(userId);
        if (blocked) {
          setAccess(organizationAccess);
          setOrgMatches(matches);
          setAssignmentBlocked(target.isAway ? "host" : "club");
          setLoading(false);
          return;
        }
        setAccess(organizationAccess);
        setOrgMatches(matches);
        setMatchDetail(detail);
      } catch (loadError) {
        if (active) setError(loadError.message || "Could not load this organization match.");
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [orgId, matchId]);

  const permissions = access?.permissions || [];
  const canScore = can(permissions, PERMISSIONS.SCORE_MATCH);
  // On an away fixture the host sets both XIs, the toss and the first openers;
  // the visiting club's chosen scorer only scores.
  const awayFixture = orgMatches.find((item) => item.isAway && idOf(item) === String(matchId)) || null;
  const canSetup = can(permissions, PERMISSIONS.CREATE_MATCH) && !awayFixture;
  const matchAllowed = useMemo(() => {
    const ids = new Set(orgMatches.map((item) => idOf(item)));
    // Away fixtures this user was chosen to score (the server says so).
    const awayScorable = new Set(orgMatches.filter((item) => item.isAway && item.assignedToMe).map((item) => idOf(item)));
    return (match) => {
      const matchIdValue = idOf(match);
      if (!ids.has(matchIdValue)) return false;
      if (awayScorable.has(matchIdValue)) return true;
      const organizationId = idOf(match?.organizationRef);
      return !organizationId || organizationId === String(orgId);
    };
  }, [orgMatches, orgId]);

  const simpleScorer = isFeatureEnabled("simpleScorer");
  const adapters = useMemo(() => ({
    api,
    apiBaseUrl: API_BASE_URL,
    getToken: () => localStorage.getItem("bq_token") || localStorage.getItem("token"),
    socket: initSocket(),
    joinMatchRoom,
    leaveMatchRoom,
    showToast,
    navigate,
    LinkComponent: NavLink,
    simpleScorer,
    copyOverlayLink,
    openIssueReport: () => setIssueReportOpen(true),
    buildScorePath: (id, tabId) => {
      const route = TAB_ROUTE_BY_ID[tabId] || "";
      return `/organization/${orgId}/matches/${id}/score/${route || "live"}`;
    },
    buildScoreListPath: () => `/organization?org=${orgId}`,
    buildEventsPath: () => `/organization?org=${orgId}`,
    buildPublicMatchPath: (id) => `/match/${id}`,
    fetchMatches: async () => orgMatches,
    isMatchAllowed: matchAllowed,
    createTeamPlayer: async ({ teamId, name, role }) => {
      if (!teamId) throw new Error("No bowling team selected.");
      return addOrgTeamPlayer(orgId, teamId, { name, ...(role ? { role } : {}) });
    },
    allowSettings: false,
    allowDeleteMatch: false,
    allowFormatEdit: false,
    allowRuleEdit: false,
    allowSquadSetup: canSetup,
    // Same create_match rule the reset routes enforce: a score_handler never sees it.
    allowReset: canSetup,
    ConfirmModal: ScoringConfirmModal,
  }), [orgId, orgMatches, matchAllowed, canSetup, navigate, showToast, copyOverlayLink, simpleScorer]);

  if (loading) {
    return <div className="flex min-h-[65vh] items-center justify-center bg-background text-sm font-bold text-muted-foreground">Checking match access…</div>;
  }
  if (error) {
    return <AccessMessage orgId={orgId} title="Could not open match">{error}</AccessMessage>;
  }
  if (!canScore) {
    return (
      <AccessMessage orgId={orgId} title="No scoring access">
        You need the organization’s Score Match permission to score this fixture. Ask an organization owner or admin to grant access.
      </AccessMessage>
    );
  }
  if (unconfirmedRequest) {
    const declined = unconfirmedRequest.request?.status === "declined";
    const otherClub = unconfirmedRequest.isAway
      ? unconfirmedRequest.host?.name || "The host club"
      : unconfirmedRequest.request?.club?.name || "The other club";
    return (
      <AccessMessage orgId={orgId} title={declined ? "Match declined" : "Waiting for the other club"}>
        {declined
          ? `${otherClub} declined this match, so it cannot be scored.`
          : unconfirmedRequest.isAway
            ? `${otherClub} asked your club for this match. Accept it under Matches, then the host can set it up.`
            : `${otherClub} has not accepted this match yet. You can set it up and score it once they accept.`}
      </AccessMessage>
    );
  }
  if (assignmentBlocked) {
    return (
      <AccessMessage orgId={orgId} title="Not assigned as scorer">
        {assignmentBlocked === "host"
          ? "The host club runs the scoring for this match. Ask the host to choose you as the scorer."
          : "You are not assigned as scorer for this match, ask the club owner"}
      </AccessMessage>
    );
  }
  if (!matchAllowed({ _id: matchId })) {
    return (
      <AccessMessage orgId={orgId} title="Match unavailable">
        This match is not in this organization’s fixture list, or you no longer have access to it.
      </AccessMessage>
    );
  }

  const selected = matchDetail;
  const sideSize = playersPerSide(selected);
  const hasTwoXIs = (selected?.teams || []).length === 2 && selected.teams.every((team) => {
    const xi = (selected.playingXI || []).find((entry) => idOf(entry.team) === idOf(team));
    return (xi?.players || []).length === sideSize;
  });
  const hasToss = Boolean(idOf(selected?.tossWinner));
  const currentInnings = selected?.innings?.[selected?.currentInnings || 0];
  const hasOpeners = Boolean(currentInnings?.currentBatsman1 && currentInnings?.currentBatsman2 && currentInnings?.currentBowler);
  const setupNeeded = ["upcoming", "scheduled", "toss_done"].includes(selected?.status) && (!hasTwoXIs || !hasToss || !hasOpeners);
  if (!canSetup && setupNeeded) {
    return (
      <AccessMessage orgId={orgId} title="Match setup needed">
        {awayFixture
          ? `${awayFixture.host?.name || "The host club"} sets both Playing XIs, the toss and the opening players before you can score. Ask them to finish setup, then return here.`
          : "The Playing XI, toss and opening players must be set by an organization owner or admin before you can score. Ask them to finish setup, then return here."}
      </AccessMessage>
    );
  }

  return (
    <ScoringAdaptersProvider value={adapters}>
      <div className="min-h-screen max-w-full overflow-x-clip bg-background">
        {simpleScorer ? (
          <IssueReportButton
            orgId={orgId}
            targetType="match"
            targetId={matchId}
            initialSubject={`Issue with ${selected?.title || "this match"}`}
            hideTrigger
            open={issueReportOpen}
            onOpenChange={setIssueReportOpen}
          />
        ) : (
          <div className="flex flex-wrap justify-end gap-2 px-3 pt-3">
            <Button
              variant="outline"
              onClick={copyOverlayLink}
              title="Copy OBS browser source overlay link"
            >
              {overlayCopied ? "OBS link copied" : "Copy OBS overlay link"}
            </Button>
            <IssueReportButton
              orgId={orgId}
              targetType="match"
              targetId={matchId}
              initialSubject={`Issue with ${selected?.title || "this match"}`}
            />
          </div>
        )}
        <SharedManageScore matchId={matchId} tabId={tab || "live"} />
        <div className="fixed right-3 top-3 z-[10000] flex max-w-sm flex-col gap-2" aria-live="polite">
          {toasts.map((toast) => (
            <div key={toast.id} role="status" className={`rounded-xl border px-4 py-3 text-sm font-bold ${toast.type === "error" ? "border-destructive/40 bg-destructive/10 text-destructive" : "border-border bg-card text-foreground"}`}>
              {toast.message}
            </div>
          ))}
        </div>
      </div>
    </ScoringAdaptersProvider>
  );
}
