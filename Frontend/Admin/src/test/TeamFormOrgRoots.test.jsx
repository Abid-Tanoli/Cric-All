import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import TeamForm from "../components/admin/teams/TeamForm";
import api from "../services/api";

vi.mock("../services/api", () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
  API_BASE_URL: "http://localhost:5000/api",
}));

const SCHOOL = "a".repeat(24);
const COLLEGE = "b".repeat(24);
const ROOT = "c".repeat(24);

const categories = [
  { _id: SCHOOL, name: "School", slug: "school" },
  { _id: COLLEGE, name: "College", slug: "college" },
];

// Every /organizations/roots request, with the category it asked for
// (from the query string or from axios params).
function rootsCalls() {
  return api.get.mock.calls
    .filter(([url]) => String(url).startsWith("/organizations/roots"))
    .map(([url, config]) => {
      const fromUrl = new URL(String(url), "http://x").searchParams.get("category");
      return config?.params?.category ?? fromUrl;
    });
}

function answer(chain = []) {
  api.get.mockImplementation((url) => {
    if (url === "/team-categories") return Promise.resolve({ data: categories });
    if (url === `/organizations/${ROOT}/chain`) return Promise.resolve({ data: chain });
    if (String(url).startsWith("/organizations/roots")) {
      return Promise.resolve({ data: [{ _id: ROOT, name: "Beaconhouse" }] });
    }
    return Promise.resolve({ data: [] });
  });
}

describe("TeamForm root organizations", () => {
  beforeEach(() => {
    api.get.mockReset();
  });

  it("asks for the roots of the chosen category", async () => {
    answer();
    render(<TeamForm editMode={false} onSave={vi.fn()} onCancel={vi.fn()} />);

    fireEvent.change(await screen.findByLabelText("Category"), { target: { value: "College" } });

    await waitFor(() => expect(rootsCalls()).toContain(COLLEGE));
    expect(rootsCalls().every((category) => category === SCHOOL || category === COLLEGE)).toBe(true);
  });

  it("never asks for roots without a category when the team's main organization has none", async () => {
    answer([{ _id: ROOT, name: "Loose Club" }]);
    const team = {
      _id: "t1",
      name: "Loose XI",
      category: "School",
      categoryRef: { _id: SCHOOL },
      organizationRef: { _id: ROOT },
      players: [],
    };
    render(<TeamForm editMode currentTeam={team} onSave={vi.fn()} onCancel={vi.fn()} />);

    const main = await screen.findByLabelText("Main Organization");
    await waitFor(() => expect(main).toHaveValue(ROOT));
    expect(screen.getByRole("option", { name: "Loose Club" })).toBeInTheDocument();
    for (const category of rootsCalls()) {
      expect(category).toMatch(/^[a-f\d]{24}$/);
    }
  });

  it("lists the roots of the main organization's category when editing", async () => {
    answer([{ _id: ROOT, name: "Beaconhouse", category: { _id: SCHOOL, name: "School" } }]);
    const team = {
      _id: "t2",
      name: "Beacon XI",
      category: "School",
      categoryRef: { _id: SCHOOL },
      organizationRef: { _id: ROOT },
      players: [],
    };
    render(<TeamForm editMode currentTeam={team} onSave={vi.fn()} onCancel={vi.fn()} />);

    const main = await screen.findByLabelText("Main Organization");
    await waitFor(() => expect(main).toHaveValue(ROOT));
    expect(rootsCalls().length).toBeGreaterThan(0);
    expect(rootsCalls().every((category) => category === SCHOOL)).toBe(true);
  });
});
