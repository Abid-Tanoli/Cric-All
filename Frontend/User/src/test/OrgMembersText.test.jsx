import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

const api = vi.hoisted(() => ({
  listOrgMembers: vi.fn(),
  addOrgMember: vi.fn(),
}));

vi.mock("../services/organizationApi", () => ({
  listOrgMembers: api.listOrgMembers,
  addOrgMember: api.addOrgMember,
  removeOrgMember: vi.fn(),
  transferOwnership: vi.fn(),
  updateOrgMemberRoles: vi.fn(),
}));

import OrgMembers from "../pages/organization/OrgMembers";

const access = {
  roles: ["owner"],
  permissions: ["manage_members", "invite_members"],
  grantableRoles: ["admin", "player"],
};

const members = {
  items: [
    { _id: "m1", roles: ["owner"], user: { _id: "u1", name: "Abid" } },
    { _id: "m2", roles: ["player"], user: { _id: "u2", name: "Bilal" } },
  ],
  total: 2,
  page: 1,
  pages: 1,
};

// The page once held text saved through the wrong encoding, so "…" showed
// as "â€¦" and "·" as "Â·". These read what a member actually sees.
describe("OrgMembers text", () => {
  it("says Loading members… while the list loads", async () => {
    api.listOrgMembers.mockReturnValue(new Promise(() => {}));
    render(<OrgMembers orgId="org-1" access={access} currentUserId="u1" />);

    expect(screen.getByText("Loading members…")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/â€|Â/);
  });

  it("separates the count and the roles note with a middle dot", async () => {
    api.listOrgMembers.mockResolvedValue(members);
    render(<OrgMembers orgId="org-1" access={access} currentUserId="u1" />);

    expect(await screen.findByText("2 active members · a person can hold several roles")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/â€|Â/);
  });

  it("labels the busy Add member button Adding…", async () => {
    api.listOrgMembers.mockResolvedValue(members);
    api.addOrgMember.mockReturnValue(new Promise(() => {}));
    render(<OrgMembers orgId="org-1" access={access} currentUserId="u1" />);

    fireEvent.change(await screen.findByPlaceholderText("teammate@example.com or 0300 1234567"), {
      target: { value: "bilal@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add member" }));

    expect(await screen.findByRole("button", { name: "Adding…" })).toBeDisabled();
    expect(document.body.textContent).not.toMatch(/â€|Â/);
  });
});
