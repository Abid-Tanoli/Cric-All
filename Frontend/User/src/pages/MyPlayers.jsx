// "My players" — the signed-in account's own player profiles.
//
// The page is deliberately narrow: a profile you created, the fields you may
// change on it, and a way to delete it. It does *not* offer a team picker,
// because team membership is not the profile owner's decision to make — a
// manager of that team adds them to a squad, and until then the profile is a
// free agent, which is a perfectly normal thing to be.

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { createMyPlayer, deleteMyPlayer, listMyPlayers, updateMyPlayer } from "../services/playerApi";
import { useStoredUser } from "./auth/auth";
import { Banner, Field } from "./organization/orgStyles";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  NativeSelect,
} from "@shared/ui/shadcn";
import { FormActions, FormPage, FormSection } from "@shared/ui/patterns";
import { PLAYING_ROLES, BATTING_POSITION_OPTIONS, BATTING_STYLES, BOWLING_STYLES, PLAYER_CATEGORIES, AGE_GROUPS } from "../lib/playerFields";
import BattingPositionBadge from "@shared/components/BattingPositionBadge";
import { featureFlags } from "../config/features";

const EMPTY = {
  name: "",
  playingRole: "",
  battingPosition: "",
  battingStyle: "",
  bowlingStyle: "",
  category: "",
  subCategory: "",
  ageGroup: "",
  organization: "",
  imageUrl: "",
  town: "",
  district: "",
  city: "",
  province: "",
};

/**
 * Keys that must be sent even when empty. A partial PUT otherwise cannot clear
 * an optional select: dropping `battingPosition: ""` leaves the stored value in
 * place, so choosing "Not set" appeared to do nothing.
 */
const ALWAYS_SENT_KEYS = new Set(["battingPosition"]);

/** Only send filled-in keys, so a partial PUT never blanks a field by accident. */
function toPayload(form) {
  const payload = {};
  for (const [key, value] of Object.entries(form)) {
    if (typeof value === "string" && value.trim() === "" && !ALWAYS_SENT_KEYS.has(key)) continue;
    payload[key] = typeof value === "string" ? value.trim() : value;
  }
  if (
    payload.town ||
    payload.district ||
    payload.city ||
    payload.province
  ) {
    payload.address = {
      ...(payload.town ? { town: payload.town } : {}),
      ...(payload.district ? { district: payload.district } : {}),
      ...(payload.city ? { city: payload.city } : {}),
      ...(payload.province ? { province: payload.province } : {}),
    };
  }
  for (const key of ["town", "district", "city", "province"]) delete payload[key];
  return payload;
}

function PlayerFormFields({ form, setForm }) {
  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));
  const select = (key, options, placeholder) => (
    <NativeSelect value={form[key] || ""} onChange={set(key)}>
      <option value="">{placeholder}</option>
      {options.map((option) => (
        <option key={option} value={option}>
          {option}
        </option>
      ))}
    </NativeSelect>
  );

  return (
    <div className="space-y-4">
      <Field label="Full name">
        <Input value={form.name} onChange={set("name")} placeholder="As it should appear on a scorecard" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Playing role">{select("playingRole", PLAYING_ROLES, "Select role")}</Field>
        <Field label="Batting position">
          <NativeSelect value={form.battingPosition || ""} onChange={set("battingPosition")}>
            <option value="">Not set</option>
            {BATTING_POSITION_OPTIONS.map(({ value, label }) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Batting style">{select("battingStyle", BATTING_STYLES, "Select style")}</Field>
        <Field label="Bowling style">{select("bowlingStyle", BOWLING_STYLES, "Select style")}</Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Category">{select("category", PLAYER_CATEGORIES, "Not set")}</Field>
        <Field label="Age group">{select("ageGroup", AGE_GROUPS, "Not set")}</Field>
      </div>
      <Field label="Institution or club">
        <Input value={form.organization} onChange={set("organization")} placeholder="Optional" />
      </Field>
      <Field label="Photo URL" hint="An http(s) link to a photo, or leave it empty.">
        <Input value={form.imageUrl} onChange={set("imageUrl")} placeholder="https://…" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Town">
          <Input value={form.town} onChange={set("town")} />
        </Field>
        <Field label="District">
          <Input value={form.district} onChange={set("district")} />
        </Field>
        <Field label="City">
          <Input value={form.city} onChange={set("city")} />
        </Field>
        <Field label="Province">
          <Input value={form.province} onChange={set("province")} />
        </Field>
      </div>
    </div>
  );
}

function PlayerRow({ player, onEdit, onDelete, busyId }) {
  const busy = busyId === player._id;
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate font-semibold capitalize text-foreground">{player.name}</p>
          <BattingPositionBadge value={player.battingPosition} />
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {[player.playingRole, player.battingStyle, player.category, player.ageGroup]
            .filter(Boolean)
            .join(" · ") || "No role set yet"}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {player.team?.name ? `Plays for ${player.team.name}` : "Free agent — not in a squad yet"}
        </p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={() => onEdit(player)}>
          Edit
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onDelete(player)}
          disabled={busy}
          className="text-destructive hover:text-destructive"
        >
          {busy ? "Deleting…" : "Delete"}
        </Button>
      </div>
    </li>
  );
}

export default function MyPlayers() {
  const storedUser = useStoredUser();
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [confirming, setConfirming] = useState(null);
  const [notice, setNotice] = useState(null);
  const [err, setErr] = useState("");
  const formRef = useRef(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErr("");
    try {
      const res = await listMyPlayers();
      setPlayers(Array.isArray(res?.items) ? res.items : []);
    } catch (error) {
      setErr(error.message || "Failed to load your players");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (storedUser) load();
  }, [storedUser, load]);

  if (!storedUser) return <Navigate to="/login?next=/my-players" replace />;

  // An unverified account is refused by the server with a 403. Saying so here
  // is more useful than a bare "you do not have permission". When the platform
  // turns the verification requirement off (REQUIRE_VERIFIED_ACCOUNT=false) the
  // server accepts the write, so the warning and the disabled button go away.
  const unverified =
    featureFlags().requireVerifiedAccount && storedUser.emailVerified === false;

  const reset = () => {
    setForm(EMPTY);
    setEditingId(null);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!form.name.trim()) {
      setErr("A player needs a name");
      return;
    }
    setSaving(true);
    setErr("");
    setNotice(null);
    try {
      const payload = toPayload(form);
      const saved = editingId
        ? await updateMyPlayer(editingId, payload)
        : await createMyPlayer(payload);
      const ignored = saved?.ignoredFields;
      setNotice({
        kind: ignored?.length ? "info" : "success",
        text: ignored?.length
          ? `Saved. These fields are managed elsewhere and were left alone: ${ignored.join(", ")}.`
          : editingId
            ? "Profile updated"
            : "Profile created — it is a free agent until a manager adds it to a squad.",
      });
      reset();
      load();
    } catch (error) {
      setErr(error.message || "Could not save the profile");
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (player) => {
    // The form sits above the list: bring it into view, or on a phone the tap
    // on Edit seems to do nothing.
    formRef.current?.scrollIntoView?.({ block: "start" });
    setEditingId(player._id);
    setNotice(null);
    setErr("");
    setForm({
      ...EMPTY,
      name: player.name || "",
      playingRole: player.playingRole || "",
      battingPosition: player.battingPosition || "",
      battingStyle: player.battingStyle || "",
      bowlingStyle: player.bowlingStyle || "",
      category: player.category || "",
      subCategory: player.subCategory || "",
      ageGroup: player.ageGroup || "",
      organization: player.organization || "",
      imageUrl: player.imageUrl || "",
      town: player.address?.town || "",
      district: player.address?.district || "",
      city: player.address?.city || "",
      province: player.address?.province || "",
    });
  };

  const doDelete = async (player) => {
    setBusyId(player._id);
    setErr("");
    try {
      await deleteMyPlayer(player._id);
      if (editingId === player._id) reset();
      setNotice({ kind: "success", text: `Deleted ${player.name}.` });
      load();
    } catch (error) {
      setErr(error.message || "Could not delete the profile");
    } finally {
      setBusyId(null);
      setConfirming(null);
    }
  };

  // Template E (D4 leftover): the add / edit form with its Save bar, then the
  // list. The Save bar sticks only while the form is on screen, because it is
  // part of the form; the list below has its own Edit and Delete per row.
  const deleting = Boolean(confirming) && busyId === confirming._id;
  return (
    <div className="page-container pb-8 text-foreground">
      <FormPage
        title="My players"
        description={
          <>
            A profile you create here belongs to you: you can edit or delete it at any time. Career
            statistics are not editable here — they are produced by scoring real matches. To put a
            player into a squad, ask a manager of that team, or manage the team yourself under{" "}
            <Link to="/organization" className="font-semibold text-link underline underline-offset-4">
              My club
            </Link>
            .
          </>
        }
      >
        {unverified ? (
          <Banner kind="error">
            Confirm your email address before creating a player profile — a profile is a public claim
            about a person, so it needs a verified account behind it.
          </Banner>
        ) : null}
        {err ? <Banner kind="error">{err}</Banner> : null}
        {notice ? <Banner kind={notice.kind}>{notice.text}</Banner> : null}

        <form
          ref={formRef}
          onSubmit={submit}
          className="flex min-w-0 scroll-mt-[calc(var(--app-header-h,0px)+1rem)] flex-col gap-6"
        >
          <FormSection id="my-player-form" title={editingId ? "Edit player" : "Add a player"}>
            <PlayerFormFields form={form} setForm={setForm} />
          </FormSection>
          <FormActions>
            {editingId ? (
              <Button variant="outline" onClick={reset}>
                Cancel
              </Button>
            ) : null}
            <Button type="submit" disabled={saving || unverified}>
              {saving ? "Saving…" : editingId ? "Save changes" : "Create profile"}
            </Button>
          </FormActions>
        </form>

        <FormSection id="my-player-list" title="Your profiles">
          {loading ? (
            <p className="text-muted-foreground">Loading…</p>
          ) : players.length === 0 ? (
            <p className="text-muted-foreground">
              You have not created a player profile yet. Anything you add here stays a free agent
              until a team manager signs it up to a squad.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {players.map((player) => (
                <PlayerRow
                  key={player._id}
                  player={player}
                  busyId={busyId}
                  onEdit={startEdit}
                  onDelete={(p) => setConfirming(p)}
                />
              ))}
            </ul>
          )}
        </FormSection>
      </FormPage>

      <Dialog
        open={Boolean(confirming)}
        onOpenChange={(open) => {
          if (!open && !deleting) setConfirming(null);
        }}
      >
        <DialogContent showClose={false}>
          <DialogHeader>
            <DialogTitle className="text-title-card">Delete {confirming?.name}?</DialogTitle>
            <DialogDescription>
              This removes the profile for good, along with its place in any squad. Matches that
              already record this player keep their scorecard.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirming(null)} disabled={deleting}>
              Keep it
            </Button>
            <Button variant="destructive" onClick={() => doDelete(confirming)} disabled={deleting}>
              {deleting ? "Deleting…" : "Delete permanently"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
