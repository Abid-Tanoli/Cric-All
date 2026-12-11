import React, { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { logout } from "../store/slices/authSlice";
import { useNavigate } from "react-router-dom";
import { Button } from "@shared/ui/shadcn";
import { Icon } from "@shared/ui/icons";

export default function Navbar({ onMenuClick, compact = false }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);

  // Theme Management
  const [isDark, setIsDark] = useState(() => {
    return localStorage.getItem('theme') === 'dark' ||
      (!localStorage.getItem('theme') && window.matchMedia('(prefers-color-scheme: dark)').matches);
  });

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [isDark]);

  const handleLogout = () => {
    dispatch(logout());
    navigate("/admin/login");
  };

  return (
    <nav className="bg-card border-b border-border px-4 sm:px-6 py-2 flex items-center justify-between gap-2 min-w-0">
      <Button type="button" variant="ghost" size="icon" onClick={onMenuClick} className="lg:hidden -ml-2 shrink-0 text-xl text-muted-foreground" aria-label="Menu">
        <Icon name="menu" />
      </Button>

      <div className={`flex items-center gap-2 sm:gap-3 ml-auto min-w-0 ${compact ? "flex-wrap justify-end" : ""}`}>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => setIsDark(!isDark)}
          className="text-xl text-muted-foreground"
          aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
        >
          <Icon name={isDark ? "sun" : "moon"} />
        </Button>

        <div className="text-right hidden sm:block min-w-0">
          <p className="text-sm font-semibold text-foreground truncate">{user?.name || "Admin"}</p>
          <p className="text-sm text-muted-foreground truncate max-w-[140px]">{user?.email}</p>
        </div>
        <Button type="button" variant="outline" onClick={handleLogout}>
          <Icon name="logout" /> Log out
        </Button>
      </div>
    </nav>
  );
}
