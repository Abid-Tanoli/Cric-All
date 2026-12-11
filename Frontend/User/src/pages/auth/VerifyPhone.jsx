import React from 'react';
import { Link } from 'react-router-dom';

/**
 * Phone/SMS verification is deferred. This route is kept only so old links do
 * not 404; it deliberately offers no OTP form and sends no SMS. Phone numbers
 * are always shown as "not verified" and cannot satisfy the identity gate.
 */
export default function VerifyPhone() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6">
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-8 text-center">
        <h1 className="text-2xl font-bold text-foreground">Phone verification unavailable</h1>
        <p className="mt-4 text-sm font-semibold leading-relaxed text-muted-foreground">
          SMS verification is not available yet. Your phone number is stored for contact only and
          is shown as <strong>not verified</strong>. Verify your email instead to unlock creating
          organizations, teams, players and tournaments.
        </p>
        <Link
          to="/verify-email"
          className="mt-6 block w-full rounded-lg bg-link px-6 py-3 text-sm font-bold capitalize text-link-foreground"
        >
          Verify email
        </Link>
        <Link to="/" className="mt-3 block text-sm font-bold capitalize text-muted-foreground underline">
          Back to site
        </Link>
      </div>
    </div>
  );
}
