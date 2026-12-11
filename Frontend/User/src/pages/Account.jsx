import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { deleteAccount } from "../services/authApi";
import { getStoredUser, logout } from "./auth/auth";
import {
  Banner,
  alertError,
  card,
  dangerButton,
  eyebrow,
  secondaryButton,
} from "./organization/orgStyles";

// Deleting the account itself is the destructive action this page exists for,
// so the dialog is a fixed overlay rather than an inline confirm. It mirrors the
// wording and button order of the My Players delete dialog, so the two destructive
// flows in the product read the same way.
export default function Account() {
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const user = getStoredUser() || {};
  const emailVerified = user.emailVerified === true;

  const doDelete = async () => {
    setBusy(true);
    setErr("");
    try {
      await deleteAccount();
      // The account is gone, so the cached session has to go with it. Logout
      // first: the token is now dead and any later call would 401.
      logout();
      navigate("/", { replace: true });
    } catch (error) {
      // 409 means this account is the last owner of an organization. That is
      // fixable, so keep the dialog open and name the organizations.
      const blocked = error.response?.data?.organizations;
      if (blocked?.length) {
        setErr(
          `${error.response.data.message} (${blocked.map((org) => org.name).join(", ")})`
        );
      } else {
        setErr(error.response?.data?.message || "Could not delete the account");
      }
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10">
      <p className={eyebrow}>Your account</p>
      <h1 className="mt-2 text-3xl font-bold text-foreground">Account</h1>

      {err ? (
        <div className="mt-6">
          <Banner kind="error">{err}</Banner>
        </div>
      ) : null}

      <div className={`${card} mt-6`}>
        <h2 className="text-sm font-bold">Verification</h2>
        <dl className="mt-4 space-y-3 text-sm font-semibold text-muted-foreground">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <dt>
              Email <span className="text-foreground">{user.email || "(none)"}</span>
            </dt>
            <dd>
              <span
                className={
                  emailVerified
                    ? "rounded-full bg-success/15 px-3 py-1 text-sm font-bold capitalize text-success"
                    : "rounded-full bg-link/15 px-3 py-1 text-sm font-bold capitalize text-link"
                }
              >
                {emailVerified ? "Verified" : "Not verified"}
              </span>
            </dd>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <dt>
              Phone <span className="text-foreground">{user.phone || "(none)"}</span>
            </dt>
            <dd>
              <span className="rounded-full bg-border/50 px-3 py-1 text-sm font-bold capitalize text-muted-foreground">
                Not verified
              </span>
            </dd>
          </div>
        </dl>
        <p className="mt-3 text-sm font-semibold text-muted-foreground">
          Phone/SMS verification is not available yet. Email verification is required to create
          organizations, teams, players and tournaments.
        </p>
        {!emailVerified && (
          <div className="mt-5">
            <Link to={`/verify-email${user.email ? `?email=${encodeURIComponent(user.email)}` : ''}`} className={secondaryButton}>
              Verify email
            </Link>
          </div>
        )}
      </div>

      <div className={`${card} mt-6`}>
        <h2 className="text-sm font-bold">Password</h2>
        <p className="mt-2 text-sm font-semibold text-muted-foreground">
          Change the password you use to sign in. If you signed in with a temporary password, change
          it here so only you know it. Changing it signs out your other devices.
        </p>
        <div className="mt-5">
          <Link to="/change-password?next=/account" className={secondaryButton}>
            Change password
          </Link>
        </div>
      </div>

      <div className={`${card} mt-6`}>
        <h2 className="text-sm font-bold">Delete this account</h2>
        <p className="mt-2 text-sm font-semibold text-muted-foreground">
          This removes your account for good: your memberships, your pending invitations and your
          handler requests go with it. Player profiles, teams and events you created stay on the
          platform, because other people&apos;s scorecards depend on them — only your name is dropped
          from them. Audit history is kept.
        </p>
        <p className="mt-2 text-sm font-semibold text-muted-foreground">
          If you are the only owner of an organization, promote another member to owner first.
        </p>
        <div className="mt-5">
          <button type="button" onClick={() => setConfirming(true)} className={dangerButton}>
            Delete my account
          </button>
        </div>
      </div>

      {confirming ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-foreground/70 px-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-xl border border-border bg-card p-6">
            <h2 className="text-sm font-bold">Delete your account?</h2>
            <p className="mt-2 text-sm font-semibold text-muted-foreground">
              You will be signed out and will have to register again from scratch. This cannot be
              undone.
            </p>
            {err ? <p className={`${alertError} mt-3`}>{err}</p> : null}
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={doDelete}
                disabled={busy}
                className={dangerButton}
              >
                {busy ? "Deleting…" : "Delete permanently"}
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                disabled={busy}
                className={secondaryButton}
              >
                Keep it
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}