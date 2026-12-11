import React, { useState } from "react";
import { Link } from "react-router-dom";
import api from "../../services/api";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const res = await api.post("/admin/forgot-password", { email });
      setMessage(res.data?.message || "If an account exists for this email, a reset link has been sent");
    } catch (err) {
      setError(err.response?.data?.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6">
      <div className="w-full max-w-md">
        <div className="bg-card rounded-xl p-6 sm:p-8 border border-border">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-foreground">Forgot password</h1>
            <p className="text-muted-foreground mt-2">Enter your admin email to receive a reset link</p>
          </div>

          {message && (
            <div className="mb-6 p-4 bg-success/5 border border-success/40 rounded-xl text-success text-sm">
              {message}
            </div>
          )}
          {error && (
            <div className="mb-6 p-4 bg-destructive/10 border border-destructive/40 rounded-xl text-destructive text-sm">
              {error}
            </div>
          )}

          <form onSubmit={onSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-bold capitalize text-muted-foreground mb-2">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 bg-background border border-border rounded-xl focus:ring-2 focus:ring-link outline-none font-bold text-foreground"
                placeholder="admin@cricall.com"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 disabled:opacity-50 font-semibold text-sm rounded-lg transition-colors inline-flex items-center justify-center gap-2 min-h-12 bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {loading ? "Sending..." : "Send Reset Link"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Remembered it?{" "}
            <Link to="/admin/login" className="text-link font-bold hover:underline">
              Sign in here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}