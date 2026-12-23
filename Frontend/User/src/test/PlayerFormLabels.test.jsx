import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import axe from "axe-core";
import PlayerForm from "../components/PlayerForm";

// Every field in the sign-up player form is read out with its label, and an
// error is read out with the field it belongs to (axe "label" and the
// accessible description), so screen reader users can fill it in.
beforeEach(() => {
  // The place picker asks the locations API; an empty answer is enough here.
  globalThis.fetch = vi.fn(async () => ({ ok: true, json: async () => ({ locations: [] }) }));
});

const USER_FIELDS = [
  ["Email Address", "email"],
  ["Phone Number (optional)", "phone"],
  ["Password", "password"],
  ["Full Name", "name"],
  ["Playing Role", "playingRole"],
  ["Batting Position", "battingPosition"],
  ["Batting Style", "battingStyle"],
  ["Bowling Style", "bowlingStyle"],
];

describe("PlayerForm labels", () => {
  it("links every labelled field to its label (sign-up)", () => {
    render(<PlayerForm mode="user" onSubmit={vi.fn()} />);
    for (const [label, name] of USER_FIELDS) {
      expect(screen.getByLabelText(label)).toHaveAttribute("name", name);
    }
  });

  it("links the admin-only fields too", () => {
    render(<PlayerForm mode="admin" onSubmit={vi.fn()} />);
    expect(screen.getByLabelText("Team Assignment")).toHaveAttribute("name", "team");
    expect(screen.getByLabelText("Photo URL")).toHaveAttribute("name", "imageUrl");
  });

  it("reads each error out with its field", async () => {
    const onSubmit = vi.fn();
    render(<PlayerForm mode="user" onSubmit={onSubmit} />);
    fireEvent.click(screen.getByRole("button", { name: "Create Player Account" }));

    const name = screen.getByLabelText("Full Name");
    await waitFor(() => expect(name).toHaveAttribute("aria-invalid", "true"));
    expect(name).toHaveAccessibleDescription("Full name is required");
    expect(screen.getByLabelText("Playing Role")).toHaveAccessibleDescription("Playing role is required");
    expect(screen.getByPlaceholderText("City")).toHaveAccessibleDescription("City is required");
    expect(screen.getByLabelText("Email Address")).not.toHaveAccessibleDescription("Full name is required");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("passes axe's form rules with errors showing", async () => {
    const { container } = render(<PlayerForm mode="user" onSubmit={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Create Player Account" }));
    await waitFor(() => expect(screen.getByLabelText("Full Name")).toHaveAttribute("aria-invalid", "true"));

    const result = await axe.run(container, {
      runOnly: { type: "rule", values: ["label", "select-name", "aria-valid-attr-value", "duplicate-id-aria"] },
    });
    expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  });
});
