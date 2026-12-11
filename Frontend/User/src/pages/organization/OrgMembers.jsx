import React, { useCallback, useEffect, useState } from "react";
import {
  addOrgMember,
  listOrgMembers,
  removeOrgMember,
  transferOwnership,
  updateOrgMemberRoles,
} from "../../services/organizationApi";
import {
  ORG_ROLE_DESCRIPTIONS,
  ORG_ROLE_LABELS,
  PERMISSIONS,
  can,
  formatDate,
  grantableRoles,
  isOwner,
  roleLabel,
  roleLabels,
  rolePickerLabel,
} from "../../lib/orgUi";
import { Banner, Field, card, cardSubtle, eyebrow, sectionTitle } from "./orgStyles";
import { Button, Card, Input } from "@shared/ui/shadcn";

const PAGE_SIZE = 20;

function RoleEditor({ member, grantable, canManage, isSelf, onSave, busy }) {
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState(() => member.roles || []);

  // The draft is reset by remounting this component under a new key (see the
  // call site) rather than by an effect, so switching members or a save
  // refreshing `member.roles` can never leave a stale draft on screen.

  if (!editing) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        {(member.roles || []).map((role) => (
          <span key={role} className="rounded-full border border-border bg-background px-2 py-1 text-sm font-bold capitalize text-foreground">
            {roleLabel(role)}
          </span>
        ))}
        {canManage && (
          <Button variant="outline" size="sm"
            type="button"
            onClick={() => setEditing(true)}
          >
            {isSelf ? "Edit my roles" : "Edit roles"}
          </Button>
        )}
      </div>
    );
  }

  const toggle = (role) => {
    setSelected((prev) => (prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]));
  };

  const save = async () => {
    if (selected.length === 0) return;
    await onSave(member, selected);
    setEditing(false);
  };

  return (
    <div className="w-full space-y-3">
      <div className="flex flex-wrap gap-2">
        {grantable.map((role) => (
          <Button
            key={role}
            size="sm"
                  variant={selected.includes(role) ? "default" : "outline"}
                  aria-pressed={selected.includes(role)}
            onClick={() => toggle(role)}
            title={ORG_ROLE_DESCRIPTIONS[role]}
          >
            {roleLabel(role)}
          </Button>
        ))}
      </div>
      <div className="flex gap-2">
        <Button type="button" onClick={save} disabled={busy || selected.length === 0}>
          Save
        </Button>
        <Button variant="outline"
          type="button"
          onClick={() => {
            setSelected(member.roles || []);
            setEditing(false);
          }}
        >
          Cancel
        </Button>
      </div>
    </div>
  );
}

export default function OrgMembers({ orgId, access, currentUserId, onChanged }) {
  const [data, setData] = useState({ items: [], total: 0, page: 1, pages: 1 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [notice, setNotice] = useState("");
  const [confirmRemove, setConfirmRemove] = useState(null);
  const [confirmTransfer, setConfirmTransfer] = useState(null);

  const [inviteAddress, setInviteAddress] = useState("");
  const [inviteRoles, setInviteRoles] = useState(["player"]);

  const permissions = access?.permissions || [];
  const roles = access?.roles || [];
  const canManage = can(permissions, PERMISSIONS.MANAGE_MEMBERS);
  const canInvite = can(permissions, PERMISSIONS.INVITE_MEMBERS);
  const callerIsOwner = isOwner(roles) || access?.isPlatformAdmin;
  const grantable = grantableRoles(access?.grantableRoles);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listOrgMembers(orgId, {
        page,
        limit: PAGE_SIZE,
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(roleFilter ? { role: roleFilter } : {}),
      });
      setData(res);
    } catch (error) {
      setErr(error.message || "Failed to load members");
    } finally {
      setLoading(false);
    }
  }, [orgId, page, search, roleFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (fn, successMessage) => {
    setBusy(true);
    setErr("");
    setNotice("");
    try {
      const result = await fn();
      if (successMessage) setNotice(typeof successMessage === "function" ? successMessage(result) : successMessage);
      await load();
      onChanged?.();
      return result;
    } catch (error) {
      setErr(error.message || "That action failed");
      return null;
    } finally {
      setBusy(false);
    }
  };

  const addDirect = async (event) => {
    event.preventDefault();
    // One field, two shapes: anything with an "@" is treated as an email, the
    // rest is sent as a phone number for the server to normalize.
    const raw = inviteAddress.trim();
    const looksLikeEmail = raw.includes("@");
    const result = await run(
      () =>
        addOrgMember(orgId, {
          email: looksLikeEmail ? raw : "",
          phone: looksLikeEmail ? "" : raw,
          roles: inviteRoles,
        }),
      "Member added."
    );
    if (result) {
      setInviteAddress("");
      setInviteRoles(["player"]);
    }
  };

  const saveRoles = (member, nextRoles) =>
    run(
      () => updateOrgMemberRoles(orgId, member.user?._id, nextRoles),
      `${member.user?.name || "Member"} is now ${roleLabels(nextRoles)}.`
    );

  const doRemove = (member) =>
    run(
      () => removeOrgMember(orgId, member.user?._id),
      `${member.user?.name || "Member"} removed.`
    ).then((result) => {
      setConfirmRemove(null);
      return result;
    });

  const doTransfer = (member) =>
    run(
      () => transferOwnership(orgId, member.user?._id),
      `${member.user?.name || "Member"} is now the owner of this organization.`
    ).then((result) => {
      setConfirmTransfer(null);
      return result;
    });

  return (
    <div className="space-y-4">
      <Card className="gap-0 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className={sectionTitle}>Members</h2>
            <p className="mt-1 text-sm font-semibold text-muted-foreground">
              {data.total} active member{data.total === 1 ? "" : "s"} Â· a person can hold several roles
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, email or phone"
              className="w-56 rounded-lg border border-border bg-background px-3 py-2 text-sm font-semibold text-foreground focus:outline-none focus:border-link"
            />
            <select aria-label="Filter by role"
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm font-bold capitalize text-foreground"
            >
              <option value="">All roles</option>
              {Object.keys(ORG_ROLE_LABELS).map((role) => (
                <option key={role} value={role}>
                  {ORG_ROLE_LABELS[role]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {err ? <div className="mt-4"><Banner kind="error">{err}</Banner></div> : null}
        {notice ? <div className="mt-4"><Banner kind="success">{notice}</Banner></div> : null}

        <div className="mt-5 space-y-3">
          {loading ? (
            <p className="text-sm font-semibold text-muted-foreground">Loading membersâ€¦</p>
          ) : data.items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-background p-6 text-center">
              <p className="text-sm font-bold text-foreground">No members match</p>
              <p className="mt-1 text-sm font-semibold text-muted-foreground">
                Try clearing the search or role filter.
              </p>
            </div>
          ) : (
            data.items.map((member) => {
              const isSelf = member.user?._id === currentUserId;
              const memberIsOwner = (member.roles || []).includes("owner");
              return (
                <div key={member._id} className={cardSubtle}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-foreground">
                        {member.user?.name || "Unknown user"}
                        {isSelf ? " (you)" : ""}
                      </p>
                      <p className="truncate text-sm font-bold capitalize text-muted-foreground">
                        {member.user?.email ||
                          (member.user?.phone ? `+${member.user.phone}` : "no contact on file")}{" "}
                        · joined {formatDate(member.joinedAt || member.createdAt)}
                        {member.source ? ` · via ${member.source}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {canManage && !isSelf && !memberIsOwner && (
                        <Button variant="outline" size="sm"
                          type="button"
                          onClick={() => setConfirmTransfer(member)}
                        >
                          Make owner
                        </Button>
                      )}
                      {canManage && !isSelf && (
                        <Button variant="outline" size="sm"
                          type="button"
                          onClick={() => setConfirmRemove(member)}
                          className="text-destructive hover:text-destructive"
                        >
                          Remove
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="mt-3">
                    <RoleEditor
                      key={`${member._id}:${(member.roles || []).join(",")}`}
                      member={member}
                      grantable={grantable}
                      canManage={canManage}
                      isSelf={isSelf}
                      busy={busy}
                      onSave={saveRoles}
                    />
                  </div>

                  {confirmRemove?._id === member._id && (
                    <div className="mt-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4">
                      <p className="text-sm font-bold text-destructive">
                        Remove {member.user?.name}? Their roles on this organization end immediately.
                      </p>
                      <div className="mt-3 flex flex-wrap gap-3">
                        <Button variant="destructive" size="sm"
                          type="button"
                          onClick={() => doRemove(member)}
                          disabled={busy}
                        >
                          Yes, remove
                        </Button>
                        <Button variant="outline" size="sm"
                          type="button"
                          onClick={() => setConfirmRemove(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}

                  {confirmTransfer?._id === member._id && (
                    <div className="mt-3 rounded-xl border border-warning/40 bg-warning-soft p-4">
                      <p className="text-sm font-bold text-warning">
                        Transfer ownership to {member.user?.name}? You keep your account access and stay on
                        the member list as an admin.
                      </p>
                      <div className="mt-3 flex flex-wrap gap-3">
                        <Button size="sm" className="bg-warning text-warning-foreground hover:bg-warning/90"
                          type="button"
                          onClick={() => doTransfer(member)}
                          disabled={busy}
                        >
                          Transfer ownership
                        </Button>
                        <Button variant="outline" size="sm"
                          type="button"
                          onClick={() => setConfirmTransfer(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {data.pages > 1 && (
          <div className="mt-5 flex items-center justify-between gap-3">
            <Button variant="outline" size="sm"
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1 || loading}
            >
              Previous
            </Button>
            <p className={eyebrow}>
              Page {data.page} of {data.pages}
            </p>
            <Button variant="outline" size="sm"
              type="button"
              onClick={() => setPage((p) => Math.min(data.pages, p + 1))}
              disabled={page >= data.pages || loading}
            >
              Next
            </Button>
          </div>
        )}
      </Card>

      {canInvite && (
        <form onSubmit={addDirect} className={card}>
          <h2 className={sectionTitle}>Add an existing account</h2>
          <p className="mt-1 text-sm font-semibold text-muted-foreground">
            This joins somebody immediately, so the address must already have a CricAll account with a
            verified email or phone number. For anybody else use the Invitations tab.
          </p>

          <div className="mt-4 grid gap-4 md:grid-cols-[1fr_2fr_auto] md:items-end">
            <Field label="Account email or phone *" hint="Contains @ means email; anything else is read as a phone number.">
              <Input
                type="text"
                value={inviteAddress}
                onChange={(e) => setInviteAddress(e.target.value)}
                placeholder="teammate@example.com or 0300 1234567"
                required
              />
            </Field>
            <Field label="Roles" hint={inviteRoles.map(rolePickerLabel).join(", ")}>
              <div className="flex flex-wrap gap-2">
                {grantable
                  .filter((role) => role !== "owner")
                  .map((role) => (
                    <Button
                      key={role}
                      size="sm"
                      variant={inviteRoles.includes(role) ? "default" : "outline"}
                      aria-pressed={inviteRoles.includes(role)}
                      onClick={() =>
                        setInviteRoles((prev) =>
                          prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
                        )
                      }
                      title={ORG_ROLE_DESCRIPTIONS[role]}
                    >
                      {rolePickerLabel(role)}
                    </Button>
                  ))}
              </div>
            </Field>
            <Button type="submit" disabled={busy || !inviteAddress.trim() || inviteRoles.length === 0}>
              {busy ? "Addingâ€¦" : "Add member"}
            </Button>
          </div>

          {!callerIsOwner && (
            <p className="mt-3 text-sm font-semibold text-muted-foreground">
              Only an owner can grant the owner or admin role.
            </p>
          )}
        </form>
      )}
    </div>
  );
}
