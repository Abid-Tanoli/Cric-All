import { useEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

/**
 * Opens every new page at the top. Without it a phone keeps the old scroll
 * position, so a link tapped halfway down the club page opened the team page
 * halfway down too. Back and forward (POP) are left to the browser, which puts
 * the visitor where they were; a change of filters or tab on the same page
 * (search or hash only) does not move the page either.
 */
export default function ScrollToTop() {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  const lastPathname = useRef(pathname);

  useEffect(() => {
    if (lastPathname.current === pathname) return;
    lastPathname.current = pathname;
    if (navigationType === "POP") return;
    try {
      window.scrollTo(0, 0);
    } catch {
      // Not every environment implements scrolling (tests); nothing to do.
    }
  }, [pathname, navigationType]);

  return null;
}
