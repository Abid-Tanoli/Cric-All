import React, { useEffect, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { listMyOrganizations } from "../services/organizationApi";
import { useStoredUser } from "./auth/auth";
import HandlerDashboard from "./HandlerDashboard";

const isHandlerAccount = (user) => user?.accountType === "handler" || user?.accountType === "organization_admin";

/**
 * T6.3 (F8): /dashboard was the old handler page (ask the admin for a team or a
 * tournament, then wait). Clubs now run from My club, so old links and
 * bookmarks keep working but land there:
 * - a member of any club goes straight to /organization;
 * - an old handler account without a club sees how to create one, with its
 *   earlier requests still listed below;
 * - anybody else goes to /organization, which offers "Create my club".
 * `?legacy=1` still opens the old page as it was.
 */
export default function DashboardEntry() {
  const user = useStoredUser();
  const [searchParams] = useSearchParams();
  const legacy = searchParams.get("legacy") === "1";
  const handler = isHandlerAccount(user);
  const [hasOrg, setHasOrg] = useState(null);

  useEffect(() => {
    if (!user?._id || legacy || !handler) return undefined;
    let cancelled = false;
    listMyOrganizations()
      .then((list) => {
        if (!cancelled) setHasOrg(Array.isArray(list) && list.length > 0);
      })
      .catch(() => {
        if (!cancelled) setHasOrg(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?._id, legacy, handler]);

  if (!user) return <Navigate to="/login?next=/organization" replace />;
  if (legacy) return <HandlerDashboard />;
  if (!handler) return <Navigate to="/organization" replace />;
  if (hasOrg === null) {
    return <p className="px-4 py-8 text-center text-base text-[var(--muted-foreground)]">Loading…</p>;
  }
  if (hasOrg) return <Navigate to="/organization" replace />;

  return (
    <>
      <div className="bg-background px-4 pt-6">
        <section className="ui-card mx-auto max-w-5xl">
          <h2 className="ui-card__title">Clubs now run from My club</h2>
          <p>
            Create your club to add your teams, matches and tournaments yourself. There is no request to
            wait for. Your earlier requests are listed below.
          </p>
          <Link to="/organization/new" className="ui-button ui-button--primary ui-button--block mt-3">
            <span className="ui-button__label">Create my club</span>
          </Link>
        </section>
      </div>
      <HandlerDashboard />
    </>
  );
}
