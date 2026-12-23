import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import api from "../services/api";
import PlayerProfile from "../pages/PlayerProfile";

// The Admin player page draws the player's role as an icon: in the round
// avatar (no photo), beside the role under the name, and in the playing
// profile. Every role the player form offers has one.
vi.mock("../services/api", () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));

const ROLES = ["Batsman", "Bowler", "All-Rounder", "Batting-All-Rounder", "Bowling-All-Rounder", "Wicket-Keeper"];

describe("Admin player page role icon", () => {
  it.each(ROLES)("shows an icon for a %s", async (playingRole) => {
    api.get.mockResolvedValue({
      data: { _id: "p1", name: "Amir", playingRole, battingStyle: "Right-handed", bowlingStyle: "Right-arm medium", stats: {} },
    });
    const { container } = render(
      <MemoryRouter initialEntries={["/admin/players/p1"]}>
        <Routes>
          <Route path="/admin/players/:id" element={<PlayerProfile />} />
        </Routes>
      </MemoryRouter>,
    );
    await screen.findByRole("heading", { name: "Amir" });
    // The role under the name carries its icon; the same icon is drawn in the
    // avatar and the playing profile too (Batsman and Bowler also head their
    // statistics with it).
    const roleLine = screen.getAllByText(playingRole).find((el) => el.tagName === "SPAN");
    const icon = roleLine.querySelector("[data-icon]");
    expect(icon).not.toBeNull();
    const name = icon.getAttribute("data-icon");
    expect(container.querySelectorAll(`[data-icon="${name}"]`).length).toBeGreaterThanOrEqual(3);
  });
});
