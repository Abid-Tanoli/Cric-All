import React, { useEffect, useState } from "react";
import { Icon } from "@shared/ui/icons";

export default function OfflineBanner({
  message = "Internet connection required for live actions.",
}) {
  const [offline, setOffline] = useState(null);

  useEffect(() => {
    const sync = () => setOffline(typeof navigator !== "undefined" ? !navigator.onLine : false);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  if (offline === null || !offline) return null;

  return (
    <div
      role="alert"
      className="fixed top-0 left-0 right-0 z-[100] bg-destructive text-destructive-foreground text-center text-sm sm:text-sm font-bold px-4 py-2 shadow-lg"
    >
      <Icon name="warning" /> {message}
    </div>
  );
}