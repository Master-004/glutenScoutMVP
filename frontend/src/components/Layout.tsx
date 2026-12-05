import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from "react-router-dom";
import { clarityEnabled } from "../lib/clarity";
import { useStore } from "../lib/store";
import { Start } from "./Start";
import { Icons } from "./ui";

const TABS = [
  { to: "/", label: "Dashboard", icon: Icons.dashboard, end: true },
  { to: "/search", label: "Search", icon: Icons.search, end: false },
  { to: "/my-meals", label: "My Meals", icon: Icons.bookmark, end: false },
  { to: "/profile", label: "Profile", icon: Icons.profile, end: false },
];

export function Layout() {
  const { started } = useStore();
  const { pathname } = useLocation();
  // The privacy page has to be readable before someone gets past the start screen.
  const onPrivacy = pathname === "/privacy";
  return (
    <div className={`app${started ? "" : " app-start"}`}>
      {started || onPrivacy ? <>
      {started && <nav className="tab-bar" aria-label="Main">
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.end} className="tab">
            {t.icon}<span>{t.label}</span>
          </NavLink>
        ))}
      </nav>}
      <main className="page">
        <Outlet />
      </main>
      </> : <Start />}
      <footer className="disclaimer">
        GlutenScout info comes from the community and may be out of date. Always confirm with the restaurant before ordering.
        {clarityEnabled && <> We use Microsoft Clarity to see how this prototype is used. <Link to="/privacy">Privacy</Link></>}
      </footer>
      <ScrollRestoration />
    </div>
  );
}
