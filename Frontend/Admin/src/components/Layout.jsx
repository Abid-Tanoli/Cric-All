import React, { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { BackButton } from "@shared/ui/shadcn/back-button";
import { useCloseOnBack } from "@shared/navigation/backNavigation";
import { getAdminBackFallback } from "../navigation/backRoutes";
import Navbar from "./Navbar";
import Sidebar from "./Sidebar";
import { LayoutContext } from "../context/LayoutContext";
import SocketStatusIndicator from "../../../Shared/components/SocketStatusIndicator";
import { getSocket } from "../store/socket";

export default function Layout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const isLiveScoring = /^\/admin\/score\/[^/]+/.test(location.pathname);
  const navigate = useNavigate();
  const backFallback = getAdminBackFallback(location.pathname, location.search);
  // Phone Back closes the slide-in menu instead of leaving the page.
  useCloseOnBack(sidebarOpen, () => setSidebarOpen(false));

  const toggleSidebar = () => setSidebarOpen((v) => !v);

  return (
    <LayoutContext.Provider value={{ toggleSidebar, sidebarOpen, isLiveScoring }}>
      <SocketStatusIndicator getSocket={getSocket} />
      {/* overflow-x-clip (not hidden) here and on <main>: hidden turns them into
          scroll boxes that never scroll, so sticky bars inside (the scoring
          Wicket / Submit bar) stop sticking to the screen. The page scrolls. */}
      <div className="min-h-screen bg-background text-foreground transition-colors duration-300 max-w-full overflow-x-clip">
        {sidebarOpen && (
          <div
            className="fixed inset-0 bg-black/50 z-40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        )}

        <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

        <div className="lg:ml-64 flex flex-col min-h-screen min-w-0">
          <div className={isLiveScoring ? "hidden xl:block" : ""}>
            <Navbar onMenuClick={toggleSidebar} compact={isLiveScoring} />
          </div>
          {/* The page padding lives here, once: pages do not add their own.
              Live scoring keeps the full width for the pad. */}
          <main className={`flex-1 overflow-x-clip min-w-0 ${isLiveScoring ? "" : "p-4 md:p-6 lg:p-8"}`}>
            {/* Wide screens: content stops at ~1536px instead of stretching edge to edge. */}
            <div className="mx-auto w-full min-w-0 max-w-[96rem]">
            {backFallback && !isLiveScoring ? (
              <div className="mb-3">
                <BackButton navigate={navigate} fallback={backFallback} />
              </div>
            ) : null}
            {children}
            </div>
          </main>
        </div>
      </div>
    </LayoutContext.Provider>
  );
}
