import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import { register, loginWithGoogle, getStoredUser } from '../pages/auth/auth';
import EmailCodeForm from './EmailCodeForm';
import PlayerForm from './PlayerForm';
import RegistrationBranch from './RegistrationBranch';
import { branchForOrgType, REGISTRATION_BRANCHES } from '../../../Shared/orgTypes.js';
import BrandMark from '@shared/branding/BrandMark';
import { Icon } from "@shared/ui/icons";

const hasGoogleClientId = Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID && import.meta.env.VITE_GOOGLE_CLIENT_ID !== 'your_google_client_id.apps.googleusercontent.com');

// The account's informational category, taken from the card the person chose.
// The organization's real type is set in the club form after sign-up.
const CATEGORY_BY_BRANCH = {
  local_club: 'Club',
  registered_club: 'Club',
  institution: 'School',
  company: 'Business',
  foundation: 'Organization',
};

/** The club form, with the chosen type and the name typed at sign-up. */
function clubFormPath(orgType, organizationName = '') {
  const params = new URLSearchParams({ orgType });
  const cleanName = organizationName.trim();
  if (cleanName) params.set('name', cleanName);
  return `/organization/new?${params.toString()}`;
}

export default function Register({ onSuccess, onCancel, embedded = false }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [phone, setPhone] = useState('');
  const [joinIntent, setJoinIntent] = useState('');
  const [err, setErr] = useState(null);
  const [loading, setLoading] = useState(false);
  const [postSignup, setPostSignup] = useState(null);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [branchKey, setBranchKey] = useState(() => {
    const requested = searchParams.get('branch');
    if (REGISTRATION_BRANCHES.some((item) => item.key === requested)) return requested;
    return branchForOrgType(searchParams.get('orgType'))?.key || '';
  });

  const branch = REGISTRATION_BRANCHES.find((item) => item.key === branchKey) || null;
  // Every organization card (picked here or preselected by ?branch / ?orgType)
  // signs the person up as a club admin; the club itself is made afterwards.
  const accountType = branch?.orgType ? 'organization_admin' : 'handler';

  const chooseBranch = (next) => {
    setBranchKey(next.key);
    setErr(null);
    if (next.orgType && getStoredUser()) {
      navigate(clubFormPath(next.orgType), { replace: true });
    }
  };

  const finishSignup = () => {
    const signedInUser = postSignup.user;
    setPostSignup(null);
    if (branch?.orgType) {
      // The club form is the only place the organization is created, so it
      // gets its type, location and first team, and there is never a twin.
      navigate(clubFormPath(branch.orgType, organizationName), { replace: true });
    } else {
      onSuccess?.(signedInUser);
    }
  };

  const submitPlayerForm = async (data) => {
    setErr(null);
    setLoading(true);
    try {
      const { user, verificationSent, verificationReason } = await register(data.name, data.email, data.password, {
        accountType: 'player',
        phone: data.phone || '',
        playerProfile: {
          playingRole: data.playingRole,
          battingPosition: data.battingPosition || "",
          battingStyle: data.battingStyle,
          bowlingStyle: data.bowlingStyle,
          category: data.category || 'Other',
          subCategory: data.subCategory || '',
          ageGroup: data.ageGroup || 'Open',
          organizationName: data.organization || '',
          location: {
            town: data.address?.town || '',
            district: data.address?.district || '',
            city: data.address?.city || '',
            province: data.address?.province || '',
            locationRefs: data.locationRefs || null,
          },
        },
      });
      if (user && user.email && user.emailVerified !== true) {
        setPostSignup({ user, type: 'player', verificationSent, verificationReason });
      } else {
        onSuccess?.(user);
      }
    } catch (error) {
      setErr(error.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const submitHandlerForm = async (e) => {
    e.preventDefault();
    setErr(null);
    setLoading(true);
    try {
      const data = await register(name, email, password, {
        accountType,
        organizationCategory: CATEGORY_BY_BRANCH[branch?.key] || 'Other',
        organizationName,
        phone,
        joinIntent,
      });
      setPostSignup({
        user: data.user,
        type: accountType,
        verificationSent: data.verificationSent,
        verificationReason: data.verificationReason,
      });
    } catch (error) {
      setErr(error.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleEmailVerified = (updatedUser) => {
    if (updatedUser) setPostSignup((s) => (s ? { ...s, user: updatedUser } : s));
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    setErr(null);
    setLoading(true);
    try {
      const user = await loginWithGoogle(credentialResponse.credential);
      onSuccess?.(user);
    } catch (error) {
      setErr(error.response?.data?.message || 'Google sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={embedded ? "w-full" : "fixed inset-0 z-[80] flex items-center justify-center bg-cric-text/70 px-4 py-8 backdrop-blur-sm"}>
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-cric-border bg-cric-card shadow-sm">
        <div className="bg-night px-6 py-5 text-night-foreground">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <BrandMark full size={32} chip />
              <div>
                <p className="text-sm font-bold text-night-muted">Join CricAll</p>
                <h3 className="mt-1 text-2xl font-black tracking-tight">Choose how you want to join</h3>
                <p className="mt-2 max-w-2xl text-sm font-semibold text-night-muted">
                  CricAll provides the platform. Create your account with an email address or phone number, verify your email, and manage your cricket from one place.
                </p>
              </div>
            </div>
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="rounded-lg bg-white/10 px-3 py-2 text-sm font-black capitalize text-white hover:bg-white/20"
              >
                Close
              </button>
            )}
          </div>
        </div>

        <div className="p-6">
          {postSignup ? (
            <div className="rounded-xl border border-cric-accent/30 bg-cric-bg p-8 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-cric-accent/20 text-2xl text-cric-accent">✓</div>
              <h4 className="text-xl font-black capitalize tracking-tight text-cric-text">Thanks, {postSignup.user.name}!</h4>

              {postSignup.user.email && postSignup.user.emailVerified !== true ? (
                <div className="mx-auto mt-5 max-w-md rounded-xl border border-cric-accent/30 bg-cric-card p-5 text-left">
                  <EmailCodeForm
                    email={postSignup.user.email}
                    onVerified={handleEmailVerified}
                    compact
                  />
                </div>
              ) : (
                <p className="mx-auto mt-3 max-w-md text-sm font-semibold leading-relaxed text-cric-muted">
                  {postSignup.user.email
                    ? 'Your email is verified. You can now manage your cricket.'
                    : 'Your account is ready. Add and verify an email in Account settings to unlock creation features.'}
                </p>
              )}

              <p className="mx-auto mt-3 max-w-md text-sm font-semibold text-cric-muted">
                Phone/SMS verification is not available yet — your phone number is shown as not verified.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={finishSignup}
                  disabled={Boolean(postSignup.user.email) && postSignup.user.emailVerified !== true}
                  className="rounded-lg bg-cric-accent px-8 py-3 text-sm font-black capitalize text-cric-on-accent shadow-sm transition hover:bg-primary/90 disabled:opacity-60"
                >
                  Continue
                </button>
                {onCancel && (
                  <button
                    type="button"
                    onClick={onCancel}
                    className="rounded-lg bg-cric-bg px-8 py-3 text-sm font-black capitalize text-cric-muted transition hover:bg-cric-border"
                  >
                    Close
                  </button>
                )}
              </div>
            </div>
          ) : (
          <>
          {hasGoogleClientId && (
            <div className="mb-6">
              <GoogleLogin
                onSuccess={handleGoogleSuccess}
                onError={() => setErr('Google sign-in failed')}
                theme="outline"
                size="large"
                text="signup_with"
                shape="rectangular"
                width="100%"
              />
              <p className="mt-3 text-center text-sm font-bold capitalize text-cric-muted">
                Quick sign-up with Google verifies your email automatically.
              </p>
              <div className="relative my-6">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-cric-border" />
                </div>
                <div className="relative flex justify-center text-sm capitalize">
                  <span className="bg-cric-card px-4 text-cric-muted font-bold">or sign up with email or phone</span>
                </div>
              </div>
            </div>
          )}

          <div className="mb-6">
            {branch ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-cric-border bg-cric-bg px-4 py-3">
                <p className="text-sm font-black capitalize text-cric-text">
                  <Icon name={branch.icon} /> {branch.label}
                  <span className="ml-2 text-sm font-bold text-cric-muted" lang="ur" dir="rtl">{branch.labelUr}</span>
                </p>
                <button
                  type="button"
                  onClick={() => setBranchKey('')}
                  className="rounded-lg border border-cric-border bg-cric-card px-3 py-2 text-sm font-black capitalize text-cric-muted"
                >
                  Change
                </button>
              </div>
            ) : (
              <RegistrationBranch onSelect={chooseBranch} />
            )}
          </div>

          {branch && branch.key === 'player' ? (
            <div className="bg-cric-card rounded-xl border border-cric-border p-5">
              <h4 className="text-sm font-black text-cric-text capitalize mb-4 pb-3 border-b border-cric-border">
                Register as Player
              </h4>
              <PlayerForm
                mode="user"
                onSubmit={submitPlayerForm}
                loading={loading}
              />
            </div>
          ) : branch ? (
            <form onSubmit={submitHandlerForm} className="space-y-5 text-cric-text">
              <label className="text-sm font-black text-cric-muted">Full Name</label>
              <input
                placeholder="Full name"
                value={name}
                onChange={e => setName(e.target.value)}
                className="w-full rounded-lg border border-cric-border px-3 py-3 text-sm font-semibold text-cric-text bg-cric-card focus:outline-none focus:ring-2 focus:ring-cric-accent/30 focus:border-cric-accent"
              />

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-sm font-black text-cric-muted mb-2">Email</label>
                  <input
                    placeholder="your@email.com"
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    className="w-full rounded-lg border border-cric-border px-3 py-3 text-sm font-semibold text-cric-text bg-cric-card focus:outline-none focus:ring-2 focus:ring-cric-accent/30 focus:border-cric-accent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-black text-cric-muted mb-2">Phone number</label>
                  <input
                    placeholder="0300 1234567"
                    type="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    className="w-full rounded-lg border border-cric-border px-3 py-3 text-sm font-semibold text-cric-text bg-cric-card focus:outline-none focus:ring-2 focus:ring-cric-accent/30 focus:border-cric-accent"
                  />
                </div>
              </div>

              <label className="block text-sm font-black text-cric-muted">Password</label>
              <input
                placeholder="Password (minimum 8 characters)"
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full rounded-lg border border-cric-border px-3 py-3 text-sm font-semibold text-cric-text bg-cric-card focus:outline-none focus:ring-2 focus:ring-cric-accent/30 focus:border-cric-accent"
              />

              <div className="rounded-xl border border-cric-border bg-cric-bg p-4">
                <p className="mb-3 text-sm font-black text-cric-muted">Handler details</p>
                <input
                  aria-label="Organization name"
                  placeholder="Organization, school, college, club or league name"
                  value={organizationName}
                  onChange={e => setOrganizationName(e.target.value)}
                  className="w-full rounded-lg border border-cric-border bg-cric-card px-3 py-3 text-sm font-semibold text-cric-text focus:outline-none focus:ring-2 focus:ring-cric-accent/30 focus:border-cric-accent"
                />
                <p className="mt-2 text-sm font-semibold text-cric-muted">
                  After you verify your email, you add your club&apos;s details and its first team is created.
                </p>
                <div className="mt-4">
                  <input
                    placeholder="What will you manage? e.g. school league, club tournament"
                    value={joinIntent}
                    onChange={e => setJoinIntent(e.target.value)}
                    className="w-full rounded-lg border border-cric-border bg-cric-card px-3 py-3 text-sm font-semibold text-cric-text focus:outline-none focus:ring-2 focus:ring-cric-accent/30 focus:border-cric-accent"
                  />
                </div>
              </div>

              {err && <p className="text-destructive text-sm font-bold">{err}</p>}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm font-semibold text-cric-muted">
                  One account per email or phone. Verify your email or phone to unlock all features.
                </p>
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-lg bg-cric-accent px-6 py-3 text-sm font-black capitalize text-cric-on-accent shadow-sm transition hover:bg-primary/90 disabled:opacity-60"
                >
                  {loading ? 'Registering...' : 'Create Account'}
                </button>
              </div>
            </form>
          ) : null}
          </>
          )}
        </div>
      </div>
    </div>
  );
}
