import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import RequestDeletionButton from "../../components/RequestDeletionButton";
import { PERMISSIONS, can, formatDate } from "../../lib/orgUi";
import { competitionErrorMessage } from "../../lib/orgCompetitions";
import {
  createOrgSeries,
  createOrgTournament,
  listOrgSeries,
  listOrgTeamsManaged,
  listOrgTournaments,
  listTournamentInvites,
  respondToTournamentInvite,
  updateOrgSeries,
} from "../../services/organizationApi";
import { SeriesForm, TournamentForm } from "./CompetitionForms";
import OrgTournamentDetail from "./OrgTournamentDetail";
import { Banner, cardSubtle, eyebrow, sectionTitle } from "./orgStyles";
import { Button, Card } from "@shared/ui/shadcn";

const itemsOf = (response) =>
  Array.isArray(response) ? response : Array.isArray(response?.items) ? response.items : [];

const teamCount = (competition) => (competition.teams || []).length;

const clubNames = (invited = []) => [...new Set(invited.map((entry) => entry.club?.name).filter(Boolean))].join(", ");

/**
 * QA gap 6: another club invited one of this club's teams to its tournament.
 * Waiting invites are answered here; accepted ones show where the club plays.
 */
function TournamentInvites({ invites, canManage, busyKey, onAnswer }) {
  const waiting = invites.filter((invite) => invite.status === "pending");
  const playing = invites.filter((invite) => invite.status === "accepted");
  if (!waiting.length && !playing.length) return null;
  return (
    <Card className="gap-0 sm:p-6">
      <p className={eyebrow}>Other clubs</p>
      <h3 className={`${sectionTitle} mt-1`}>Tournament invites</h3>
      {waiting.length ? (
        <ul className="mt-3 space-y-2" aria-label="Invites waiting for your answer">
          {waiting.map((invite) => {
            const key = `${invite.tournament._id}:${invite.team._id}`;
            return (
              <li key={key} className={`${cardSubtle} flex flex-wrap items-center justify-between gap-3`}>
                <div className="min-w-0">
                  <p className="font-semibold text-foreground">{invite.tournament.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {invite.host?.name} invited {invite.team?.name}
                    {invite.tournament.startDate ? ` · ${formatDate(invite.tournament.startDate)}` : ""}
                    {invite.tournament.venue ? ` · ${invite.tournament.venue}` : ""}
                  </p>
                </div>
                {canManage ? (
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" onClick={() => onAnswer(invite, "accept")} disabled={busyKey === key}>
                      Accept
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => onAnswer(invite, "decline")}
                      disabled={busyKey === key}
                    >
                      Decline
                    </Button>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">An owner or admin of your club answers this.</p>
                )}
              </li>
            );
          })}
        </ul>
      ) : null}
      {playing.length ? (
        <>
          <p className="mt-4 text-sm font-semibold text-foreground">Your teams play in</p>
          <ul className="mt-2 space-y-2">
            {playing.map((invite) => (
              <li key={`${invite.tournament._id}:${invite.team._id}`} className={cardSubtle}>
                <Link to={`/series/${invite.tournament._id}`} className="font-semibold text-link hover:underline">
                  {invite.tournament.name}
                </Link>
                <p className="text-sm text-muted-foreground">
                  {invite.team?.name} · hosted by {invite.host?.name}
                </p>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </Card>
  );
}

function CompetitionCard({ orgId, competition, kind, canManage, onOpen, onEdit }) {
  const label = kind === "tournament" ? "Tournament" : "Series";
  return (
    <div className={cardSubtle}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold capitalize">{competition.name}</p>
          <p className="mt-1 text-sm font-semibold text-muted-foreground">
            {label} · {competition.format || competition.matchType || "—"} ·{" "}
            {teamCount(competition)} team{teamCount(competition) === 1 ? "" : "s"}
            {competition.venue ? ` · ${competition.venue}` : ""}
          </p>
          <p className="mt-1 text-sm font-bold capitalize text-muted-foreground">
            {formatDate(competition.startDate)} – {formatDate(competition.endDate)} ·{" "}
            {competition.status || "upcoming"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {kind === "tournament" ? (
            <Button variant="outline" type="button" onClick={onOpen}>
              Manage
            </Button>
          ) : (
            <Button asChild variant="outline"><Link to={`/organization/${orgId}/series/${competition._id}`}>
              Open
            </Link></Button>
          )}
          {canManage ? (
            <>
              <Button variant="outline" type="button" onClick={onEdit}>
                Edit
              </Button>
              <RequestDeletionButton
                orgId={orgId}
                targetType={kind}
                targetId={competition._id}
                subject={`Delete ${kind}: ${competition.name}`}
                label={`Request ${kind} deletion`}
              />
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default function OrgCompetitions({ orgId, access, onChanged }) {
  const [tournaments, setTournaments] = useState([]);
  const [series, setSeries] = useState([]);
  const [teams, setTeams] = useState([]);
  const [invites, setInvites] = useState([]);
  const [answering, setAnswering] = useState("");
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [notice, setNotice] = useState(null);
  const [creating, setCreating] = useState(null);
  const [editingSeries, setEditingSeries] = useState(null);
  const [openTournamentId, setOpenTournamentId] = useState(null);

  const canManage = can(access?.permissions || [], PERMISSIONS.MANAGE_COMPETITIONS);

  const load = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    setErr("");
    try {
      const [tournamentResponse, seriesResponse, teamResponse, inviteResponse] = await Promise.all([
        listOrgTournaments(orgId),
        listOrgSeries(orgId),
        listOrgTeamsManaged(orgId).catch(() => []),
        listTournamentInvites(orgId).catch(() => []),
      ]);
      setTournaments(itemsOf(tournamentResponse));
      setSeries(itemsOf(seriesResponse));
      setInvites(itemsOf(inviteResponse));
      // Guest sides only play standalone matches.
      setTeams(itemsOf(teamResponse).filter((team) => !team.isGuest));
    } catch (error) {
      setErr(competitionErrorMessage(error, "Could not load your competitions."));
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    load();
  }, [load]);

  const refresh = () => {
    load();
    onChanged?.();
  };

  const createTournament = async (payload) => {
    const created = await createOrgTournament(orgId, payload);
    setCreating(null);
    const invited = clubNames(created?.invited);
    setNotice({
      kind: "success",
      text: invited
        ? `Tournament created. Invites sent to ${invited}; their teams join once they accept.`
        : "Tournament created.",
    });
    refresh();
  };

  const answerInvite = async (invite, decision) => {
    const key = `${invite.tournament._id}:${invite.team._id}`;
    setAnswering(key);
    setErr("");
    try {
      await respondToTournamentInvite(orgId, invite.tournament._id, invite.team._id, decision);
      setNotice({
        kind: "success",
        text:
          decision === "accept"
            ? `${invite.team.name} is in ${invite.tournament.name}. ${invite.host?.name || "The host"} sets the fixtures.`
            : `Invite declined. ${invite.host?.name || "The host"} will see your answer.`,
      });
      refresh();
    } catch (error) {
      setErr(competitionErrorMessage(error, "Could not answer the invite."));
      refresh();
    } finally {
      setAnswering("");
    }
  };

  const createSeries = async (payload) => {
    await createOrgSeries(orgId, payload);
    setCreating(null);
    setNotice({ kind: "success", text: "Series created." });
    refresh();
  };

  const saveSeries = async (payload) => {
    await updateOrgSeries(orgId, editingSeries._id, payload);
    setEditingSeries(null);
    setNotice({ kind: "success", text: "Series updated." });
    refresh();
  };

  if (openTournamentId) {
    return (
      <OrgTournamentDetail
        orgId={orgId}
        tournamentId={openTournamentId}
        access={access}
        ownTeams={teams}
        onClose={() => setOpenTournamentId(null)}
        onChanged={refresh}
      />
    );
  }

  return (
    <div className="space-y-4">
      <Card className="gap-0 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className={eyebrow}>Competitions</p>
            <h2 className={sectionTitle}>Tournaments &amp; series</h2>
            <p className="mt-1 text-sm font-semibold text-muted-foreground">
              Tournaments and series your organization owns. Owners and managers can enter teams,
              build fixtures, keep squads, points and awards.
            </p>
          </div>
          {canManage ? (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                onClick={() => {
                  setCreating(creating === "tournament" ? null : "tournament");
                  setEditingSeries(null);
                }}
              >
                {creating === "tournament" ? "Close" : "+ New tournament"}
              </Button>
              <Button variant="outline"
                type="button"
                onClick={() => {
                  setCreating(creating === "series" ? null : "series");
                  setEditingSeries(null);
                }}
              >
                {creating === "series" ? "Close" : "+ New series"}
              </Button>
            </div>
          ) : (
            <Banner kind="info">
              You can follow these competitions, but only an owner or manager can change them.
            </Banner>
          )}
        </div>

        {creating === "tournament" && canManage ? (
          <div className="mt-4 border-t border-border pt-4">
            <TournamentForm
              orgId={orgId}
              availableTeams={teams}
              onSave={createTournament}
              onCancel={() => setCreating(null)}
            />
          </div>
        ) : null}

        {creating === "series" && canManage ? (
          <div className="mt-4 border-t border-border pt-4">
            <SeriesForm
              availableTeams={teams}
              onSave={createSeries}
              onCancel={() => setCreating(null)}
            />
          </div>
        ) : null}

        {editingSeries && canManage ? (
          <div className="mt-4 border-t border-border pt-4">
            <SeriesForm
              initial={editingSeries}
              availableTeams={teams}
              onSave={saveSeries}
              onCancel={() => setEditingSeries(null)}
            />
          </div>
        ) : null}
      </Card>

      {err ? <Banner kind="error">{err}</Banner> : null}
      {notice ? <Banner kind={notice.kind}>{notice.text}</Banner> : null}

      {loading ? (
        <Card className="gap-0 sm:p-6">
          <p className="text-sm font-semibold text-muted-foreground">Loading competitions…</p>
        </Card>
      ) : (
        <>
          <TournamentInvites invites={invites} canManage={canManage} busyKey={answering} onAnswer={answerInvite} />
          <Card className="gap-0 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className={eyebrow}>Tournaments</p>
                <h3 className={`${sectionTitle} mt-1`}>Owned tournaments ({tournaments.length})</h3>
              </div>
              {canManage ? (
                <Button variant="outline"
                  type="button"
                  onClick={() => {
                    setCreating("tournament");
                    setEditingSeries(null);
                  }}
                >
                  + New tournament
                </Button>
              ) : null}
            </div>
            {tournaments.length === 0 ? (
              <p className="mt-3 text-sm font-semibold text-muted-foreground">
                No tournaments yet.
                {canManage ? " Create one above to start entering teams and fixtures." : ""}
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {tournaments.map((tournament) => (
                  <CompetitionCard
                    orgId={orgId}
                    key={tournament._id}
                    competition={tournament}
                    kind="tournament"
                    canManage={canManage}
                    onOpen={() => setOpenTournamentId(tournament._id)}
                    onEdit={() => setOpenTournamentId(tournament._id)}
                  />
                ))}
              </div>
            )}
          </Card>

          <Card className="gap-0 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className={eyebrow}>Series</p>
                <h3 className={`${sectionTitle} mt-1`}>Owned series ({series.length})</h3>
              </div>
              {canManage ? (
                <Button variant="outline"
                  type="button"
                  onClick={() => {
                    setCreating("series");
                    setEditingSeries(null);
                  }}
                >
                  + New series
                </Button>
              ) : null}
            </div>
            {series.length === 0 ? (
              <p className="mt-3 text-sm font-semibold text-muted-foreground">
                No series yet.
                {canManage ? " Create one above and pick the teams taking part." : ""}
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {series.map((entry) => (
                  <CompetitionCard
                    orgId={orgId}
                    key={entry._id}
                    competition={entry}
                    kind="series"
                    canManage={canManage}
                    onEdit={() => {
                      setCreating(null);
                      setEditingSeries(entry);
                    }}
                  />
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
