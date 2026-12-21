import React from "react";
import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-background px-4 py-24 text-foreground flex items-center justify-center">
      <div className="text-center max-w-md">
        <div className="text-7xl font-black text-link mb-4">404</div>
        <h1 className="text-2xl font-black tracking-tight mb-3">Page Not Found</h1>
        <p className="text-muted-foreground text-sm mb-8">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <Link
          to="/"
          className="inline-block px-6 py-3 bg-link hover:bg-primary/90 text-link-foreground font-black text-sm capitalize rounded-xl transition-all shadow-lg"
        >
          Back to Home
        </Link>
      </div>
    </div>
  );
}