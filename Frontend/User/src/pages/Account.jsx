import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { deleteAccount } from "../services/authApi";
import { getStoredUser, logout } from "./auth/auth";
import { Banner } from "./organization/orgStyles";
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@shared/ui/shadcn";
import { FormPage, FormSection } from "@shared/ui/patterns";

// Deleting the account itself is the destructive action this page exists for,
// so it asks in a kit Dialog rather than an inline confirm. It uses the same
// wording and button order as the My players delete dialog, so the two
// destructive flows in the product read the same way.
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

  // Template E (D4 leftover): an owner screen with one section per topic. It
  // has no Save bar, because nothing here is a form: each section is one action.
  return (
    <div className="page-container pb-8 text-foreground">
      <FormPage title="Account" description="How you sign in, and deleting the account.">
        {err ? <Banner kind="error">{err}</Banner> : null}

        <FormSection
          id="account-verification"
          title="Verification"
          description="Email verification is required to create organizations, teams, players and tournaments. Phone/SMS verification is not available yet."
        >
          <dl className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <dt className="min-w-0 text-muted-foreground">
                Email <span className="break-all font-semibold text-foreground">{user.email || "(none)"}</span>
              </dt>
              <dd>
                <Badge variant={emailVerified ? "success" : "warning"}>
                  {emailVerified ? "Verified" : "Not verified"}
                </Badge>
              </dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <dt className="min-w-0 text-muted-foreground">
                Phone <span className="font-semibold text-foreground">{user.phone || "(none)"}</span>
              </dt>
              <dd>
                <Badge variant="neutral">Not verified</Badge>
              </dd>
            </div>
          </dl>
          {!emailVerified && (
            <div>
              <Button asChild variant="outline">
                <Link to={`/verify-email${user.email ? `?email=${encodeURIComponent(user.email)}` : ''}`}>
                  Verify email
                </Link>
              </Button>
            </div>
          )}
        </FormSection>

        <FormSection
          id="account-password"
          title="Password"
          description="Change the password you use to sign in. If you signed in with a temporary password, change it here so only you know it. Changing it signs out your other devices."
        >
          <div>
            <Button asChild variant="outline">
              <Link to="/change-password?next=/account">Change password</Link>
            </Button>
          </div>
        </FormSection>

        <FormSection
          id="account-delete"
          title="Delete this account"
          description="This removes your account for good: your memberships, your pending invitations and your handler requests go with it. Player profiles, teams and events you created stay on the platform, because other people's scorecards depend on them — only your name is dropped from them. Audit history is kept."
        >
          <p className="text-muted-foreground">
            If you are the only owner of an organization, promote another member to owner first.
          </p>
          <div>
            <Button variant="destructive" onClick={() => setConfirming(true)}>
              Delete my account
            </Button>
          </div>
        </FormSection>
      </FormPage>

      <Dialog
        open={confirming}
        onOpenChange={(open) => {
          if (!open && !busy) setConfirming(false);
        }}
      >
        <DialogContent showClose={false}>
          <DialogHeader>
            <DialogTitle className="text-title-card">Delete your account?</DialogTitle>
            <DialogDescription>
              You will be signed out and will have to register again from scratch. This cannot be
              undone.
            </DialogDescription>
          </DialogHeader>
          {err ? <Banner kind="error">{err}</Banner> : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirming(false)} disabled={busy}>
              Keep it
            </Button>
            <Button variant="destructive" onClick={doDelete} disabled={busy}>
              {busy ? "Deleting…" : "Delete permanently"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
