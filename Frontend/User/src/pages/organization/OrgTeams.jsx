import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import RequestDeletionButton from "../../components/RequestDeletionButton";
import {
  createOrgTeam,
  listOrgTeamsManaged,
  listOrganizationTypes,
  toggleTeamVisibility,
  updateOrgTeam,
} from "../../services/organizationApi";
import { PERMISSIONS, can, formatDate } from "../../lib/orgUi";
import { TEAM_ROLES, teamRoleLabel } from "../../../../Shared/orgTypes.js";
import {
  Banner,
  Field,
  card,
  cardSubtle,
  eyebrow,
  input,
  primaryButton,
  secondaryButton,
  sectionTitle,
} from "./orgStyles";

const AGE_GROUPS = ["U-10", "U-13", "U-15", "U-17", "U-19", "Open"];

const emptyTeam = {
  name: "",
  shortName: "",
  teamRole: "1st XI",
  category: "",
  ageGroup: "Open",
  homeGround: "",
  description: "",
};

const TEAM_NAME_HINT =
  "Team names are unique across CricAll, so pick something specific to this organization.";

function TeamForm({ orgId, categories, initial, onDone, onCancel }) {
  const [form, setForm] = useState(() => ({ ...emptyTeam, ...(initial || {}) }));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const set = (key) => (event) => setForm((f) => ({ ...f, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const payload = {
        name: form.name.trim(),
        shortName: form.shortName.trim(),
        teamRole: form.teamRole,
        ageGroup: form.ageGroup,
        homeGround: form.homeGround.trim(),
        description: form.description.trim(),
      };
      if (form.category) payload.category = form.category;
      if (initial) await updateOrgTeam(orgId, initial._id, payload);
      else await createOrgTeam(orgId, payload);
      onDone();
    } catch (error) {
      setErr(error.message || "Could not save the team");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {err ? <Banner kind="error">{err}</Banner> : null}
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Team name *" hint={TEAM_NAME_HINT}>
          <input value={form.name} onChange={set("name")} className={input} required minLength={2} maxLength={150} />
        </Field>
        <Field label="Short name">
          <input value={form.shortName} onChange={set("shortName")} className={input} maxLength={20} />
        </Field>
        <Field label="Team role">
          <select value={form.teamRole} onChange={set("teamRole")} className={input}>
            {TEAM_ROLES.map((role) => (
              <option key={role} value={role}>{role}</option>
            ))}
          </select>
        </Field>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <Field label="Category" hint={categories.length === 0 ? "No categories configured yet." : undefined}>
          <select value={form.category} onChange={set("category")} className={input}>
            <option value="">— Not set —</option>
            {categories.map((category) => (
              <option key={category._id} value={category.name}>
                {category.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Age group">
          <select value={form.ageGroup} onChange={set("ageGroup")} className={input}>
            {AGE_GROUPS.map((group) => (
              <option key={group} value={group}>
                {group}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Home ground">
          <input value={form.homeGround} onChange={set("homeGround")} className={input} maxLength={200} />
        </Field>
      </div>
      <Field label="About this team">
        <textarea value={form.description} onChange={set("description")} rows={3} className={input} maxLength={2000} />
      </Field>
      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" onClick={onCancel} className={secondaryButton}>
          Cancel
        </button>
        <button type="submit" disabled={busy || form.name.trim().length < 2} className={primaryButton}>
          {busy ? "Saving…" : initial ? "Save team" : "Create team"}
        </button>
      </div>
    </form>
  );
}

export default function OrgTeams({ orgId, access, onChanged }) {
  const [teams, setTeams] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [notice, setNotice] = useState("");
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const permissions = access?.permissions || [];
  const canManageTeams = can(permissions, PERMISSIONS.MANAGE_TEAMS);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listOrgTeamsManaged(orgId, search.trim() ? { search: search.trim() } : {});
      // Guest sides (opponents not on CricAll) are not the club's own teams.
      setTeams((res.items || []).filter((team) => !team.isGuest));
    } catch (error) {
      setErr(error.message || "Failed to load teams");
    } finally {
      setLoading(false);
    }
  }, [orgId, search]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    listOrganizationTypes()
      .then((res) => setCategories(Array.isArray(res) ? res : []))
      .catch(() => setCategories([]));
  }, []);

  const toggleVisibility = async (team) => {
    setBusy(true);
    setErr("");
    setNotice("");
    try {
      const res = await toggleTeamVisibility(team._id);
      const nowPublic = res?.isPublic ?? !team.isPublic;
      setNotice(
        `"${team.name}" is now ${nowPublic ? "public — visible to everyone" : "hidden — visible only to this organization"}.`,
      );
      await load();
      onChanged?.();
    } catch (error) {
      setErr(error.message || "Could not change the team's visibility");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className={sectionTitle}>Teams</h2>
            <p className="mt-1 text-xs font-semibold text-cric-muted">
              Teams created here belong to this organization only. {TEAM_NAME_HINT}
            </p>
          </div>
          {canManageTeams && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search teams"
                className="w-48 rounded-lg border border-cric-border bg-cric-bg px-3 py-2 text-xs font-semibold text-cric-text focus:outline-none focus:border-cric-accent"
              />
              <button
                type="button"
                onClick={() => {
                  setCreating((v) => !v);
                  setEditingId(null);
                }}
                className={primaryButton}
              >
                {creating ? "Cancel" : "+ New team"}
              </button>
            </div>
          )}
        </div>

        {err ? <div className="mt-4"><Banner kind="error">{err}</Banner></div> : null}
        {notice ? <div className="mt-4"><Banner kind="success">{notice}</Banner></div> : null}

        {creating && (
          <div className="mt-5 border-t border-cric-border pt-5">
            <TeamForm
              orgId={orgId}
              categories={categories}
              onCancel={() => setCreating(false)}
              onDone={async () => {
                setCreating(false);
                setNotice("Team created.");
                await load();
                onChanged?.();
              }}
            />
          </div>
        )}

        <div className="mt-5 space-y-3">
          {loading ? (
            <p className="text-sm font-semibold text-cric-muted">Loading teams…</p>
          ) : teams.length === 0 ? (
            <div className="rounded-xl border border-dashed border-cric-border bg-cric-bg p-6 text-center">
              <p className="text-sm font-bold text-cric-text">
                {search.trim() ? "No teams match your search" : "No teams yet"}
              </p>
              <p className="mt-1 text-xs font-semibold text-cric-muted">
                {canManageTeams
                  ? "Create the first team for this organization above."
                  : "Your roles do not include creating teams."}
              </p>
            </div>
          ) : (
            teams.map((team) => (
              <div key={team._id} className={cardSubtle}>
                {editingId === team._id ? (
                  <TeamForm
                    orgId={orgId}
                    categories={categories}
                    initial={{
                      _id: team._id,
                      name: team.name,
                      shortName: team.shortName,
                      teamRole: teamRoleLabel(team.teamRole),
                      category: team.category,
                      ageGroup: team.ageGroup,
                      homeGround: team.homeGround,
                      description: team.description,
                    }}
                    onCancel={() => setEditingId(null)}
                    onDone={async () => {
                      setEditingId(null);
                      setNotice("Team updated.");
                      await load();
                    }}
                  />
                ) : (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-black text-cric-text">{team.name}</p>
                        <p className="truncate text-[10px] font-bold uppercase tracking-wider text-cric-muted">
                          {team.shortName ? `${team.shortName} · ` : ""}
                          {teamRoleLabel(team.teamRole)} · {team.category || "Uncategorised"} · {team.ageGroup || "Open"}
                          {team.isActive === false ? " · inactive" : ""}
                        </p>
                        {team.homeGround ? (
                          <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-cric-muted">
                            {team.homeGround}
                          </p>
                        ) : null}
                        <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-cric-muted">
                          {Array.isArray(team.players) ? team.players.length : 0} player(s) · created{" "}
                          {formatDate(team.createdAt)}
                        </p>
                        <p className="mt-1 text-[10px] font-black uppercase tracking-wider">
                          {team.isPublic === false ? (
                            <span className="text-amber-600">Hidden from public</span>
                          ) : (
                            <span className="text-emerald-600">Public</span>
                          )}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/teams/${team._id}`}
                          className="rounded-lg border border-cric-border bg-cric-bg px-3 py-2 text-[10px] font-black uppercase tracking-widest text-cric-muted hover:text-cric-text"
                        >
                          View
                        </Link>
                        {canManageTeams && (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => toggleVisibility(team)}
                              className="rounded-lg border border-cric-border bg-cric-bg px-3 py-2 text-[10px] font-black uppercase tracking-widest text-cric-muted hover:text-cric-text disabled:opacity-60"
                            >
                              {team.isPublic === false ? "Make public" : "Hide"}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(team._id);
                                setCreating(false);
                              }}
                              className="rounded-lg border border-cric-border bg-cric-bg px-3 py-2 text-[10px] font-black uppercase tracking-widest text-cric-muted hover:text-cric-text"
                            >
                              Edit
                            </button>
                            <RequestDeletionButton
                              orgId={orgId}
                              targetType="team"
                              targetId={team._id}
                              subject={`Delete team: ${team.name}`}
                              label="Request deletion"
                            />
                          </>
                        )}
                      </div>
                    </div>

                  </>
                )}
              </div>
            ))
          )}
        </div>

        <p className={`mt-4 ${eyebrow}`}>
          Squads and match scheduling are edited on the team&apos;s own page.
        </p>
      </div>
    </div>
  );
}
