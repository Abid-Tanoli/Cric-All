import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import MyOrganization from "../pages/MyOrganization";
import { PERMISSIONS } from "../lib/orgUi";
import { acceptInvitationById, getMyOrgAccess, listMyInvitations, listMyOrganizations, listOrgEvents, listOrgMatches } from "../services/organizationApi";

const flags = vi.hoisted(() => ({ simpleUi: true }));
vi.mock("../config/features", () => ({
  isFeatureEnabled: (name) => Boolean(flags[name]),
  featureFlags: () => ({ ...flags }),
  default: {},
}));
vi.mock("../services/organizationApi", () => ({
  getMyOrgAccess: vi.fn(),
  acceptInvitationById: vi.fn(),
  listMyInvitations: vi.fn(),
  listMyOrganizations: vi.fn(),
  listOrgEvents: vi.fn(),
  listOrgMatches: vi.fn(),
  rejectInvitationById: vi.fn(),
}));
// One object, like the real hook (it keeps the user in state): a new object on
// every render would re-run the page's load effect forever.
const user = vi.hoisted(() => ({ _id: "u1", name: "Owner" }));
vi.mock("../pages/auth/auth", () => ({
  useStoredUser: () => user,
  notifyMembershipChanged: vi.fn(),
}));

// The section screens are large and tested on their own; here they only show
// which one opened and with what.
const stub = vi.hoisted(() => (name) =>
  function Stub(props) {
    return <div data-testid={name} data-creating={String(Boolean(props.initialCreating))} />;
  });
vi.mock("../pages/organization/OrgMatches", () => ({ default: stub("org-matches") }));
vi.mock("../pages/organization/OrgCompetitions", () => ({ default: stub("org-competitions") }));
vi.mock("../pages/organization/OrgTeams", () => ({ default: stub("org-teams") }));
vi.mock("../pages/organization/OrgMembers", () => ({ default: stub("org-members") }));
vi.mock("../pages/organization/OrgInvitations", () => ({ default: stub("org-invitations") }));
vi.mock("../pages/organization/OrgSettings", () => ({ default: stub("org-settings") }));
vi.mock("../pages/organization/OrgEvents", () => ({ default: stub("org-events") }));
vi.mock("../pages/organization/OrgIssueReports", () => ({ default: stub("org-reports") }));
vi.mock("../pages/organization/OrgOverview", () => ({ default: stub("org-overview") }));
vi.mock("../components/IssueReportButton", () => ({ default: () => <button type="button">Report an issue</button> }));

const OWNER = Object.values(PERMISSIONS);
const SCORER = [PERMISSIONS.SCORE_MATCH];
const org = { _id: "org1", name: "Eagle Eleven", slug: "eagle-eleven", orgType: "local_club", verificationStatus: "unverified", isPublic: true };
const team = (id, name) => ({ _id: id, name, shortName: name.slice(0, 3).toUpperCase() });
const matches = [
  { _id: "m-up", status: "upcoming", startAt: "2026-12-05T09:00:00Z", teams: [team("a", "Lions"), team("b", "Tigers")] },
  { _id: "m-live", status: "live", startAt: "2026-11-29T09:00:00Z", teams: [team("a", "Eagles"), team("b", "Hawks")] },
  { _id: "m-done", status: "completed", teams: [team("a", "Old"), team("b", "Game")] },
];

function renderPage(permissions = OWNER, entry = "/organization") {
  getMyOrgAccess.mockResolvedValue({ permissions, roles: [] });
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/organization" element={<MyOrganization />} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  flags.simpleUi = true;
  listMyOrganizations.mockReset().mockResolvedValue([org]);
  listMyInvitations.mockReset().mockResolvedValue([]);
  listOrgEvents.mockReset().mockResolvedValue({ items: [] });
  listOrgMatches.mockReset().mockResolvedValue({ items: matches });
  getMyOrgAccess.mockReset();
});

const sectionNav = () => screen.getByRole("navigation", { name: "Club sections" });

// T2.4 / 03-UI-UX.md §5 and §6.2.
describe("Simple club dashboard", () => {
  it("opens on Home: four sections, one big Start a match, and the matches to score", async () => {
    renderPage();
    expect(await screen.findByRole("heading", { level: 1, name: "Eagle Eleven" })).toBeInTheDocument();
    await screen.findByRole("navigation", { name: "Club sections" });
    expect(within(sectionNav()).getAllByRole("button").map((b) => b.textContent)).toEqual(["Home", "Matches", "Teams", "More"]);
    expect(screen.getByText(/Local club · Unverified · Public club page/)).toBeInTheDocument();

    expect(await screen.findByRole("button", { name: "Start a match" })).toHaveAttribute("data-slot", "button");
    const live = await screen.findByRole("link", { name: "Continue scoring" });
    expect(live).toHaveAttribute("href", "/organization/org1/matches/m-live/score/live");
    expect(screen.getByRole("link", { name: "Start scoring" })).toHaveAttribute("href", "/organization/org1/matches/m-up/score/live");
    // Kit Button and Card only: the old .ui-button / .ui-card classes are gone.
    expect(live).toHaveAttribute("data-slot", "button");
    expect(screen.getByRole("region", { name: "Live and next" })).toHaveAttribute("data-slot", "card");
    expect(document.querySelector(".ui-button, .ui-card")).toBeNull();
    // Live first, completed matches left out.
    const rows = screen.getAllByRole("listitem").map((li) => li.textContent);
    expect(rows[0]).toMatch(/EAG v HAW/);
    expect(rows.join(" ")).not.toMatch(/OLD v GAM/);
  });

  it("Start a match opens Matches with the new-fixture form already open", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Start a match" }));
    expect(await screen.findByTestId("org-matches")).toHaveAttribute("data-creating", "true");
    expect(screen.getByRole("tab", { name: "Fixtures" })).toHaveAttribute("aria-selected", "true");

    // Coming back to Matches through the nav does not reopen the form.
    fireEvent.click(within(sectionNav()).getByRole("button", { name: "Home" }));
    fireEvent.click(within(sectionNav()).getByRole("button", { name: "Matches" }));
    expect(await screen.findByTestId("org-matches")).toHaveAttribute("data-creating", "false");
  });

  it("the Tournaments and Teams shortcuts open their screens", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Tournaments" }));
    expect(await screen.findByTestId("org-competitions")).toBeInTheDocument();
    fireEvent.click(within(sectionNav()).getByRole("button", { name: "Home" }));
    await screen.findByRole("button", { name: "Start a match" });
    // "Teams" is both a section and a Home shortcut: use the shortcut.
    const tile = screen.getAllByRole("button", { name: "Teams" }).find((b) => !sectionNav().contains(b));
    fireEvent.click(tile);
    expect(await screen.findByTestId("org-teams")).toBeInTheDocument();
  });

  it("More keeps every old screen: people, club details, reports, events, summary", async () => {
    renderPage();
    fireEvent.click(within(await screen.findByRole("navigation", { name: "Club sections" })).getByRole("button", { name: "More" }));
    for (const label of ["People", "Club details", "My reports", "Events", "Club summary"]) {
      expect(screen.getByRole("button", { name: new RegExp(`^${label}`) })).toBeInTheDocument();
    }
    expect(screen.getByRole("link", { name: "View public club page" })).toHaveAttribute("href", "/club/eagle-eleven");
    expect(screen.getByRole("link", { name: "Create another club" })).toHaveAttribute("href", "/organization/new");
    expect(screen.getByRole("link", { name: "View public club page" })).toHaveAttribute("data-slot", "button");
    expect(screen.getByRole("link", { name: "Create another club" })).toHaveAttribute("data-slot", "button");
    expect(document.querySelector(".ui-button, .ui-card")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /^People/ }));
    expect(await screen.findByTestId("org-members")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Invitations" }));
    expect(await screen.findByTestId("org-invitations")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "‹ More" }));
    expect(screen.getByRole("button", { name: /^Club details/ })).toBeInTheDocument();
  });

  it("a scorer sees no Start a match and no Teams section, but can score", async () => {
    renderPage(SCORER);
    expect(await screen.findByRole("link", { name: "Continue scoring" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Start a match" })).not.toBeInTheDocument();
    expect(within(sectionNav()).getAllByRole("button").map((b) => b.textContent)).toEqual(["Home", "Matches", "More"]);
    fireEvent.click(within(sectionNav()).getByRole("button", { name: "More" }));
    expect(screen.queryByRole("button", { name: /^Club details/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^My reports/ })).toBeInTheDocument();
  });

  it("a plain member gets Tournaments only under Matches, and no scoring buttons", async () => {
    renderPage([]);
    await screen.findByRole("heading", { level: 1, name: "Eagle Eleven" });
    await waitFor(() => expect(listOrgMatches).toHaveBeenCalled());
    expect(screen.queryByRole("link", { name: /scoring/ })).not.toBeInTheDocument();
    fireEvent.click(within(sectionNav()).getByRole("button", { name: "Matches" }));
    expect(await screen.findByTestId("org-competitions")).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Fixtures" })).not.toBeInTheDocument();
  });

  it("opens the section named in the URL, so the back button and shared links work", async () => {
    renderPage(OWNER, "/organization?org=org1&s=more&sub=details");
    expect(await screen.findByTestId("org-settings")).toBeInTheDocument();
  });

  it("an invitation shows on top with big Accept and Decline buttons", async () => {
    listMyInvitations.mockResolvedValue([
      {
        _id: "inv1",
        inviter: { name: "Abid" },
        organization: { name: "Baldia Zalmi" },
        roles: ["owner"],
        expiresAt: "2026-12-06T00:00:00Z",
      },
    ]);
    acceptInvitationById.mockReset().mockResolvedValue({ ok: true });
    renderPage();
    expect(await screen.findByText(/invited you to join/)).toHaveTextContent("Abid invited you to join Baldia Zalmi as Owner.");
    expect(screen.getByRole("button", { name: "Decline" })).toHaveAttribute("data-slot", "button");
    expect(screen.getByRole("button", { name: "Accept" })).toHaveAttribute("data-slot", "button");
    expect(document.querySelector(".ui-button")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Accept" }));
    await waitFor(() => expect(acceptInvitationById).toHaveBeenCalledWith("inv1"));
    await waitFor(() => expect(screen.queryByText(/invited you to join/)).not.toBeInTheDocument());
  });

  it("VITE_SIMPLE_UI=false brings back the old nine tabs", async () => {
    flags.simpleUi = false;
    renderPage();
    expect(await screen.findByRole("button", { name: "Overview" })).toBeInTheDocument();
    // The old layout adds permission-gated tabs once access has loaded.
    expect(await screen.findByRole("button", { name: "Settings" })).toBeInTheDocument();
    for (const label of ["Members", "Invitations", "Competitions"]) {
      expect(screen.getByRole("button", { name: label })).toBeInTheDocument();
    }
    expect(screen.queryByRole("navigation", { name: "Club sections" })).not.toBeInTheDocument();
  });
});
