import React, { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../../services/api";
import PasswordField from "../../components/PasswordField";

export default function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (password !== confirmPassword) {
      setError("Passwords don't match");
      return;
    }
    setLoading(true);
    try {
      await api.post(`/admin/reset-password/${token}`, { password });
      navigate("/admin/login", { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || "Password reset failed. The link may be invalid or expired.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6">
      <div className="w-full max-w-md">
        <div className="bg-card rounded-xl p-6 sm:p-8 border border-border">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-foreground">Reset password</h1>
            <p className="text-muted-foreground mt-2">Choose a new password for your account</p>
          </div>

          {error && (
            <div className="mb-6 p-4 bg-destructive/10 border border-destructive/40 rounded-xl text-destructive text-sm">
              {error}
            </div>
          )}

          <form onSubmit={onSubmit} className="space-y-5">
            <PasswordField
              label="New Password"
              placeholder="Minimum 8 characters, letters & numbers"
              error={password ? "" : undefined}
              inputProps={{
                value: password,
                onChange: (e) => setPassword(e.target.value),
                required: true,
              }}
            />
            <PasswordField
              label="Confirm New Password"
              placeholder="••••••••"
              error={confirmPassword ? "" : undefined}
              inputProps={{
                value: confirmPassword,
                onChange: (e) => setConfirmPassword(e.target.value),
                required: true,
              }}
            />

            <p className="text-sm text-muted-foreground">Use at least 8 characters including a letter and a number.</p>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 disabled:opacity-50 font-semibold text-sm rounded-lg transition-colors inline-flex items-center justify-center gap-2 min-h-12 bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {loading ? "Resetting..." : "Reset Password"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            <Link to="/admin/login" className="text-link font-bold hover:underline">
              Back to sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}