import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import { GoogleLogin } from "@react-oauth/google";
import { login, clearError } from "../../store/slices/authSlice";
import api from "../../services/api";
import { consumeSessionMessage } from "../../services/authSession";
import PasswordField from "../../components/PasswordField";
import BrandMark from "@shared/branding/BrandMark";

const hasGoogleClientId = Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID && import.meta.env.VITE_GOOGLE_CLIENT_ID !== 'your_google_client_id.apps.googleusercontent.com');

const LoginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

export default function AdminLogin() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { loading, error, token } = useSelector((state) => state.auth);
  const [sessionMessage, setSessionMessage] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(LoginSchema),
  });

  useEffect(() => {
    if (token) {
      navigate("/admin");
    }
  }, [token, navigate]);

  useEffect(() => {
    setSessionMessage(consumeSessionMessage() || "");
  }, []);

  useEffect(() => {
    return () => {
      dispatch(clearError());
    };
  }, [dispatch]);

  const onSubmit = async (data) => {
    await dispatch(login(data));
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    try {
      const res = await api.post("/auth/google/admin", {
        credential: credentialResponse.credential,
      });
      const { token, user } = res.data;
      dispatch({ type: "auth/login/fulfilled", payload: { token, user } });
    } catch (err) {
      dispatch({ type: "auth/login/rejected", payload: err.response?.data?.message || "Google login failed" });
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6">
      <div className="w-full max-w-md">
        <div className="bg-card rounded-xl p-6 sm:p-8 border border-border">
          <div className="text-center mb-8">
            <div className="flex justify-center mb-3"><BrandMark size={44} chip /></div>
            <h1 className="text-3xl font-bold text-foreground">CricAll Admin</h1>
            <p className="text-muted-foreground mt-2">Sign in to your account</p>
          </div>

          {(sessionMessage || error) && (
            <div className="mb-6 p-4 bg-destructive/10 border border-destructive/40 rounded-xl text-destructive text-sm">
              {sessionMessage || error}
            </div>
          )}

          {hasGoogleClientId && (
            <>
              <div className="mb-6">
                <GoogleLogin
                  onSuccess={handleGoogleSuccess}
                  onError={() => dispatch({ type: "auth/login/rejected", payload: "Google sign-in failed" })}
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
                  <span className="bg-card px-4 text-muted-foreground font-bold">or continue with email</span>
                </div>
              </div>
            </>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div>
              <label className="block text-sm font-bold capitalize text-muted-foreground mb-2">
                Email Address
              </label>
              <input
                {...register("email")}
                type="email"
                className="w-full px-4 py-3 bg-background border border-border rounded-xl focus:ring-2 focus:ring-link outline-none font-bold text-foreground"
                placeholder="admin@cricall.com"
              />
              {errors.email && (
                <p className="mt-2 text-sm text-destructive font-bold">{errors.email.message}</p>
              )}
            </div>

            <div>
              <PasswordField
                label="Password"
                placeholder="••••••••"
                error={errors.password?.message}
                inputProps={register("password")}
              />
              <div className="mt-2 text-right">
                <Link to="/admin/forgot-password" className="text-sm font-bold text-link hover:underline">
                  Forgot password?
                </Link>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 disabled:opacity-50 font-semibold text-sm rounded-lg transition-colors inline-flex items-center justify-center gap-2 min-h-12 bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Don't have an account?{" "}
            <Link to="/admin/register" className="text-link font-bold hover:underline">
              Register here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
