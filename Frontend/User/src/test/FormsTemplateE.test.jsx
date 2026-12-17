import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, within, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import Account from "../pages/Account";
import MyPlayers from "../pages/MyPlayers";
import OrgSettings from "../pages/organization/OrgSettings";
import { listMyPlayers } from "../services/playerApi";

// D4 leftover (item 1): Account, My players and the club settings are form /
// owner screens, so they use template E (FormPage, FormSection, FormActions)
// and the kit Button and Dialog, like Create an organization.

vi.mock("../services/playerApi", () => ({
  createMyPlayer: vi.fn(),
  deleteMyPlayer: vi.fn(),
  listMyPlayers: vi.fn(),
  updateMyPlayer: vi.fn(),
}));

vi.mock("../pages/auth/auth", async (importOriginal) => ({
  ...(await importOriginal()),
  useStoredUser: () => ({ _id: "user-1", name: "Owner", emailVerified: true }),
  getStoredUser: () => ({ _id: "user-1", name: "Owner", email: "owner@example.test", emailVerified: true }),
}));

vi.mock("../services/organizationApi", () => ({
  updateOrganization: vi.fn(),
  requestOrganizationVerification: vi.fn(),
}));

vi.mock("../../../Shared/services/locationApi.js", () => ({
  fetchLocations: vi.fn().mockResolvedValue([]),
  fetchLocationPath: vi.fn().mockResolvedValue([]),
  suggestLocation: vi.fn(),
}));

const formPage = () => document.querySelector('[data-slot="form-page"]');
const actionBar = () => document.querySelector('[data-slot="form-actions"]');

// Every button and button-like link on the screen comes from the kit.
function expectKitButtonsOnly() {
  for (const el of screen.getAllByRole("button")) {
    expect(el, `"${el.textContent}" is not a kit Button`).toHaveAttribute("data-slot", "button");
  }
}

describe("Account on template E", () => {
  it("has one h1, a section per topic, kit buttons and kit badges", () => {
    render(
      <MemoryRouter>
        <Account />
      </MemoryRouter>
    );
    expect(formPage()).not.toBeNull();
    expect(screen.getByRole("heading", { level: 1, name: "Account" })).toBeInTheDocument();
    for (const name of ["Verification", "Password", "Delete this account"]) {
      expect(screen.getByRole("region", { name })).toBeInTheDocument();
    }
    const verification = screen.getByRole("region", { name: "Verification" });
    expect(within(verification).getByText("Verified")).toHaveAttribute("data-slot", "badge");
    expect(screen.getByRole("link", { name: "Change password" })).toHaveAttribute("data-slot", "button");
    expectKitButtonsOnly();
  });

  it("asks in a kit dialog before deleting the account", () => {
    render(
      <MemoryRouter>
        <Account />
      </MemoryRouter>
    );
    fireEvent.click(screen.getByRole("button", { name: "Delete my account" }));
    const dialog = screen.getByRole("dialog", { name: "Delete your account?" });
    const buttons = within(dialog).getAllByRole("button");
    expect(buttons.map((b) => b.textContent)).toEqual(["Keep it", "Delete permanently"]);
    fireEvent.click(within(dialog).getByRole("button", { name: "Keep it" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("My players on template E", () => {
  const player = {
    _id: "player-1",
    name: "Owner Player",
    playingRole: "Batsman",
    battingPosition: "",
    address: {},
    team: null,
  };

  beforeEach(() => {
    listMyPlayers.mockReset().mockResolvedValue({ items: [player], total: 1 });
  });

  const renderPage = () =>
    render(
      <MemoryRouter>
        <MyPlayers />
      </MemoryRouter>
    );

  it("has the form in one section with the Save bar, and the list after it", async () => {
    renderPage();
    await screen.findByText("Owner Player");
    expect(formPage()).not.toBeNull();
    expect(screen.getByRole("heading", { level: 1, name: "My players" })).toBeInTheDocument();
    const add = screen.getByRole("region", { name: "Add a player" });
    expect(within(add).getByLabelText("Full name")).toBeInTheDocument();
    expect(within(actionBar()).getByRole("button", { name: "Create profile" })).toHaveAttribute("type", "submit");

    // The Save bar belongs to the form only: the list is not inside it.
    const list = screen.getByRole("region", { name: "Your profiles" });
    expect(list.closest("form")).toBeNull();
    expect(add.closest("form")).toBe(actionBar().closest("form"));
    expectKitButtonsOnly();
  });

  it("Edit fills the form, with Cancel before Save changes", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Edit" }));
    expect(await screen.findByRole("region", { name: "Edit player" })).toBeInTheDocument();
    expect(screen.getByLabelText("Full name")).toHaveValue("Owner Player");
    expect(within(actionBar()).getAllByRole("button").map((b) => b.textContent)).toEqual(["Cancel", "Save changes"]);

    fireEvent.click(within(actionBar()).getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("region", { name: "Add a player" })).toBeInTheDocument();
    expect(screen.getByLabelText("Full name")).toHaveValue("");
  });

  it("asks in a kit dialog before deleting a profile", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
    const dialog = screen.getByRole("dialog", { name: "Delete Owner Player?" });
    expect(within(dialog).getAllByRole("button").map((b) => b.textContent)).toEqual(["Keep it", "Delete permanently"]);
    fireEvent.click(within(dialog).getByRole("button", { name: "Keep it" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});

describe("Organization settings on template E", () => {
  const org = {
    _id: "65b1000000000000000000aa",
    name: "Eagle Eleven",
    slug: "eagle-eleven",
    type: "club",
    orgType: "local_club",
    verificationStatus: "unverified",
    location: {},
    contact: {},
    socialLinks: {},
    privacy: {},
  };

  const renderSettings = (permissions) =>
    render(
      <MemoryRouter>
        <h1>Eagle Eleven</h1>
        <OrgSettings org={org} access={{ permissions }} />
      </MemoryRouter>
    );

  it("sits under the club page's h1: title as h2, one h3 section per group, Save in the bar", () => {
    renderSettings(["manage_org"]);
    expect(formPage()).not.toBeNull();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 2, name: "Organization settings" })).toBeInTheDocument();
    const sections = ["Details", "Location and contact", "Social links", "Public club page", "Verification", "Danger zone"];
    for (const name of sections) {
      expect(screen.getByRole("heading", { level: 3, name })).toBeInTheDocument();
      expect(screen.getByRole("region", { name })).toBeInTheDocument();
    }
    expect(within(actionBar()).getByRole("button", { name: "Save changes" })).toHaveAttribute("type", "submit");
    expect(screen.getByRole("button", { name: "Add link" })).toHaveAttribute("data-slot", "button");
  });

  it("someone who may not change the club sees the details without a Save bar", () => {
    renderSettings([]);
    expect(formPage()).not.toBeNull();
    expect(screen.getByText("Your roles do not allow changing these details.")).toBeInTheDocument();
    expect(actionBar()).toBeNull();
    expect(screen.getByLabelText("Name *")).toBeDisabled();
    expect(screen.queryByRole("region", { name: "Danger zone" })).toBeNull();
  });
});
