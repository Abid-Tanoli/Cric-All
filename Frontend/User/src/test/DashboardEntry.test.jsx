import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import DashboardEntry from "../pages/DashboardEntry";
import { listMyOrganizations } from "../services/organizationApi";

// A stable object, like the real hook (it keeps the user in state).
const session = vi.hoisted(() => ({ user: null }));
vi.mock("../pages/auth/auth", () => ({ useStoredUser: () => session.user }));
vi.mock("../services/organizationApi", () => ({ listMyOrganizations: vi.fn() }));
vi.mock("../pages/HandlerDashboard", () => ({ default: () => <p>Old handler page</p> }));

const HANDLER = { _id: "u1", name: "Abid", accountType: "organization_admin" };

const renderAt = (path = "/dashboard") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/dashboard" element={<DashboardEntry />} />
        <Route path="/organization" element={<p>My club page</p>} />
        <Route path="/login" element={<p>Login page</p>} />
      </Routes>
    </MemoryRouter>
  );

beforeEach(() => {
  session.user = HANDLER;
  listMyOrganizations.mockReset();
});

// T6.3 (F8): old /dashboard links keep working and land in My club.
describe("/dashboard", () => {
  it("sends a club member straight to My club", async () => {
    listMyOrganizations.mockResolvedValue([{ _id: "org1" }]);
    renderAt();
    expect(await screen.findByText("My club page")).toBeInTheDocument();
  });

  it("shows an old handler without a club how to create one, above the earlier requests", async () => {
    listMyOrganizations.mockResolvedValue([]);
    renderAt();
    expect(await screen.findByRole("heading", { name: "Clubs now run from My club" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Create my club" })).toHaveAttribute("href", "/organization/new");
    expect(screen.getByText("Old handler page")).toBeInTheDocument();
  });

  it("sends any other account to My club without asking for its clubs", async () => {
    session.user = { _id: "u2", name: "Fan", accountType: "user" };
    renderAt();
    expect(await screen.findByText("My club page")).toBeInTheDocument();
    expect(listMyOrganizations).not.toHaveBeenCalled();
  });

  it("asks a signed-out visitor to log in", async () => {
    session.user = null;
    renderAt();
    expect(await screen.findByText("Login page")).toBeInTheDocument();
  });

  it("?legacy=1 still opens the old page as it was", async () => {
    listMyOrganizations.mockResolvedValue([{ _id: "org1" }]);
    renderAt("/dashboard?legacy=1");
    expect(await screen.findByText("Old handler page")).toBeInTheDocument();
    expect(screen.queryByText("Clubs now run from My club")).not.toBeInTheDocument();
  });
});
