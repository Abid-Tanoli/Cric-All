import React, { useEffect, useState } from "react";
import { getOrgOverview, listOrgAuditLog } from "../../services/organizationApi";
import {
  ORG_ROLE_DESCRIPTIONS,
  PERMISSION_LABELS,
  PERMISSIONS,
  can,
  formatDateTime,
  isOwner,
  roleLabel,
} from "../../lib/orgUi";
import { orgTypeIcon, orgTypeLabel, verificationBadge } from "../../../../Shared/orgTypes.js";
import { Banner, Stat, cardSubtle, eyebrow, sectionTitle } from "./orgStyles";
import { Card } from "@shared/ui/shadcn";
import { Icon } from "@shared/ui/icons";

const AUDIT_ACTIONS = {
  "org.created": "Organization created",
  "org.updated": "Details updated",
  "org.verification_requested": "Verification requested",
  "org.verification_changed": "Verification decision recorded",
  "org.verification_reset": "Verification reset",
  "org.ownership_transferred": "Ownership transferred",
  "membership.added": "Member added",
  "membership.roles_changed": "Roles changed",
  "membership.removed": "Member removed",
  "invitation.created": "Invitation sent",
  "invitation.accepted": "Invitation accepted",
  "invitation.rejected": "Invitation declined",
  "invitation.revoked": "Invitation revoked",
};

export default function OrgOverview({ org, access, onGoToTab }) {
  // Every field is tagged with the organization it was fetched for, so switching
  // organizations renders a loading state rather than the previous org's numbers.
  // That is why there is no "reset the state" effect here: the reset is derived.
  const [loaded, setLoaded] = useState({ orgId: null, overview: null, audit: [], err: "" });

  const permissions = access?.permissions || [];
  const roles = access?.roles || [];
  const canSeeAudit = can(permissions, PERMISSIONS.MANAGE_ORG);

  useEffect(() => {
    let cancelled = false;
    getOrgOverview(org._id)
      .then((res) => {
        if (cancelled) return;
        setLoaded((prev) => ({ ...prev, orgId: org._id, overview: res, err: "" }));
      })
      .catch((error) => {
        if (cancelled) return;
        setLoaded({
          orgId: org._id,
          overview: null,
          audit: [],
          err: error.message || "Failed to load the overview",
        });
      });

    if (canSeeAudit) {
      listOrgAuditLog(org._id, { limit: 10 })
        .then((res) => {
          if (cancelled) return;
          setLoaded((prev) => ({ ...prev, audit: res.items || [] }));
        })
        .catch(() => {
          // The activity feed is supplementary; a failure here must not blank
          // the whole dashboard.
        });
    }

    return () => {
      cancelled = true;
    };
  }, [org._id, canSeeAudit]);

  const stale = loaded.orgId !== org._id;
  const overview = stale ? null : loaded.overview;
  const audit = stale ? [] : loaded.audit;
  const err = stale ? "" : loaded.err;

  return (
    <div className="space-y-4">
      {err ? <Banner kind="error">{err}</Banner> : null}

      <Card className="gap-0 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className={sectionTitle}>{org.name}</h2>
            <p className="mt-1 text-sm font-semibold text-muted-foreground">
              {org.shortName ? `${org.shortName} · ` : ""}
              <Icon name={orgTypeIcon(org)} /> {orgTypeLabel(org)}
              {org.slug ? ` · /${org.slug}` : ""}
            </p>
            {org.description ? (
              <p className="mt-3 max-w-2xl text-sm font-semibold leading-relaxed text-muted-foreground">
                {org.description}
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full border px-3 py-1 text-sm font-bold capitalize ${
                verificationBadge(org.verificationStatus).className
              }`}
            >
              {verificationBadge(org.verificationStatus).label}
            </span>
            {org.isActive === false && (
              <span className="rounded-full border border-destructive/40 bg-destructive/10 px-3 py-1 text-sm font-bold capitalize text-destructive">
                Deactivated by platform
              </span>
            )}
          </div>
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Members" value={overview?.memberCount ?? "—"} />
        <Stat label="Teams" value={overview?.teamCount ?? "—"} />
        <Stat label="Owners" value={overview?.ownerCount ?? "—"} />
        <Stat label="Pending invites" value={overview?.pendingInvitations ?? "—"} />
      </div>

      <Card className="gap-0 sm:p-6">
        <h2 className={sectionTitle}>Your access</h2>
        {access?.isPlatformAdmin && (
          <p className="mt-2 rounded-xl border border-warning/40 bg-warning-soft px-4 py-3 text-sm font-bold text-warning">
            You are viewing this organization as a CricAll platform admin. Your access is supervisory and
            is recorded in the organization audit log.
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          {(access?.roles || []).length === 0 ? (
            <p className="text-sm font-semibold text-muted-foreground">No organization role.</p>
          ) : (
            access.roles.map((role) => (
              <span
                key={role}
                title={ORG_ROLE_DESCRIPTIONS[role]}
                className="rounded-full border border-link bg-link/10 px-3 py-1 text-sm font-bold capitalize text-link"
              >
                {roleLabel(role)}
              </span>
            ))
          )}
        </div>

        <div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {Object.keys(PERMISSION_LABELS).map((permission) => {
            const granted = permissions.includes(permission);
            return (
              <div
                key={permission}
                className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-bold capitalize ${
                  granted
                    ? "border-success/40 bg-success/5 text-success"
                    : "border-border bg-background text-muted-foreground opacity-60"
                }`}
              >
                <span aria-hidden="true">{granted ? "✓" : "—"}</span>
                {PERMISSION_LABELS[permission]}
              </div>
            );
          })}
        </div>

        {!isOwner(roles) && (
          <p className={`mt-4 ${eyebrow}`}>
            Ownership is transferred, never self-granted — an owner does this from the Members tab.
          </p>
        )}
      </Card>

      {can(permissions, PERMISSIONS.MANAGE_TEAMS) && (
        <button
          type="button"
          onClick={() => onGoToTab("teams")}
          className="w-full rounded-xl border border-border bg-card p-6 text-left transition hover:border-link/40"
        >
          <p className={eyebrow}>Teams</p>
          <p className="mt-1 text-sm font-bold text-foreground">
            Manage the teams that belong to this organization →
          </p>
        </button>
      )}

      {canSeeAudit && (
        <Card className="gap-0 sm:p-6">
          <h2 className={sectionTitle}>Recent activity</h2>
          <p className="mt-1 text-sm font-semibold text-muted-foreground">
            Every membership, role and invitation change is recorded.
          </p>
          {audit.length === 0 ? (
            <p className="mt-4 text-sm font-semibold text-muted-foreground">Nothing recorded yet.</p>
          ) : (
            <ul className="mt-4 space-y-2">
              {audit.map((entry) => (
                <li key={entry._id} className={cardSubtle}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-bold text-foreground">
                      {AUDIT_ACTIONS[entry.action] || entry.action}
                    </p>
                    <p className={eyebrow}>{formatDateTime(entry.createdAt)}</p>
                  </div>
                  <p className="mt-1 text-sm font-bold capitalize text-muted-foreground">
                    by {entry.actorLabel || entry.actorType || "system"}
                    {entry.targetLabel ? ` · ${entry.targetLabel}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
}
