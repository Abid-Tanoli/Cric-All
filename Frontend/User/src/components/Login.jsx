import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import { login, loginWithGoogle } from '../pages/auth/auth';
import BrandMark from '@shared/branding/BrandMark';

const hasGoogleClientId = Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID && import.meta.env.VITE_GOOGLE_CLIENT_ID !== 'your_google_client_id.apps.googleusercontent.com');

export default function Login({ onSuccess, onCancel, embedded = false }) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErr(null);
    setLoading(true);
    try {
      const user = await login(identifier, password);
      onSuccess?.(user);
    } catch (error) {
      setErr(error.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    setErr(null);
    setLoading(true);
    try {
      const user = await loginWithGoogle(credentialResponse.credential);
      onSuccess?.(user);
    } catch (error) {
      setErr(error.response?.data?.message || 'Google login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={embedded ? "w-full" : "fixed inset-0 z-[80] flex items-center justify-center bg-foreground/70 px-4 backdrop-blur-sm"}>
      <div className="w-full max-w-md bg-card rounded-xl border border-border p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <BrandMark size={28} chip />
            <h3 className="text-xl font-bold text-foreground">Login</h3>
          </div>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg bg-background px-3 py-2 text-sm font-bold capitalize text-muted-foreground hover:bg-border"
            >
              Close
            </button>
          )}
        </div>

        {err && <p className="text-destructive mb-4 text-sm font-bold">{err}</p>}

        {hasGoogleClientId && (
          <>
            <div className="mb-6">
              <GoogleLogin
                onSuccess={handleGoogleSuccess}
                onError={() => setErr('Google sign-in failed')}
                theme="outline"
                size="large"
                text="signin_with"
                shape="rectangular"
                width="100%"
              />
            </div>

            <div className="relative mb-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-sm capitalize">
                <span className="bg-card px-4 text-muted-foreground font-bold">or continue with your account</span>
              </div>
            </div>
          </>
        )}

        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="block text-sm font-bold text-muted-foreground mb-2">Email or phone number</label>
            <input
              placeholder="your@email.com or 0300 1234567"
              type="text"
              autoComplete="username"
              value={identifier}
              onChange={e => setIdentifier(e.target.value)}
              className="w-full p-3 bg-background border border-border rounded-xl focus:ring-2 focus:ring-link outline-none font-bold text-foreground transition-colors"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-muted-foreground mb-2">Password</label>
            <input
              placeholder="Enter your password"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="w-full p-3 bg-background border border-border rounded-xl focus:ring-2 focus:ring-link outline-none font-bold text-foreground transition-colors"
            />
          </div>
          <div className="flex justify-between items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-3 bg-link hover:bg-primary/90 disabled:opacity-50 text-link-foreground font-bold text-sm capitalize rounded-xl transition-colors"
            >
              {loading ? 'Logging in...' : 'Login'}
            </button>
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-3 bg-background hover:bg-border text-foreground font-bold text-sm capitalize rounded-xl transition-colors"
              >
                Cancel
              </button>
            )}
          </div>
          <div className="pt-1 text-center">
            <Link to="/forgot-password" className="text-sm font-bold text-link hover:underline">
              Forgot password?
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
