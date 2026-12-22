import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import BottomNav from "../components/BottomNav";
import { opensKeyboard } from "../utils/navPlaces";

const renderAt = (path, user = null) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <input aria-label="Club name" />
      <input aria-label="Agree" type="checkbox" />
      <BottomNav user={user} />
    </MemoryRouter>
  );

const bar = () => screen.queryByRole("navigation", { name: "Main" });
const links = () => within(bar()).getAllByRole("link");

afterEach(() => {
  document.documentElement.classList.remove("has-bottom-nav");
});

// T2.3 / 03-UI-UX.md §5.
describe("Bottom navigation", () => {
  it("has four big buttons; signed out, the last one is Join", () => {
    renderAt("/");
    expect(links().map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["Home", "/"],
      ["Matches", "/live"],
      ["Tournaments", "/tournaments"],
      ["Join", "/register"],
    ]);
    expect(document.documentElement).toHaveClass("has-bottom-nav");
  });

  it("has More as a fifth button that opens the More sheet", () => {
    const onOpenMore = vi.fn();
    render(
      <MemoryRouter initialEntries={["/"]}>
        <BottomNav user={null} onOpenMore={onOpenMore} />
      </MemoryRouter>
    );
    const more = within(bar()).getByRole("button", { name: "More" });
    expect(more).toHaveAttribute("aria-haspopup", "dialog");
    fireEvent.click(more);
    expect(onOpenMore).toHaveBeenCalledTimes(1);
  });

  it("shows a red dot on Matches, with words for screen readers, while a match is live", () => {
    const { rerender } = render(
      <MemoryRouter initialEntries={["/"]}>
        <BottomNav user={null} />
      </MemoryRouter>
    );
    expect(screen.queryByTestId("live-dot")).toBeNull();
    rerender(
      <MemoryRouter initialEntries={["/"]}>
        <BottomNav user={null} liveNow />
      </MemoryRouter>
    );
    const matches = within(bar()).getByRole("link", { name: /^Matches\s*, live now$/ });
    expect(within(matches).getByTestId("live-dot")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getAllByTestId("live-dot")).toHaveLength(1);
  });

  it("signed in, the last one is My club", () => {
    renderAt("/", { _id: "u1", name: "Abid" });
    expect(within(bar()).getByRole("link", { name: "My club" })).toHaveAttribute("href", "/organization");
  });

  it.each([
    ["/", "Home"],
    ["/live", "Matches"],
    ["/match/m1", "Matches"],
    ["/summary/m1", "Matches"],
    ["/series/s1/table", "Tournaments"],
    ["/tournaments", "Tournaments"],
    ["/organization", "My club"],
    ["/organization/o1/series/s1", "My club"],
  ])("marks %s as %s", (path, label) => {
    renderAt(path, { _id: "u1" });
    const current = links().filter((a) => a.getAttribute("aria-current") === "page");
    expect(current.map((a) => a.textContent)).toEqual([label]);
  });

  it("marks nothing on a More page such as Players", () => {
    renderAt("/players");
    expect(links().some((a) => a.hasAttribute("aria-current"))).toBe(false);
  });

  it("stays off the live scoring screen", () => {
    renderAt("/organization/o1/matches/m1/score/live", { _id: "u1" });
    expect(bar()).not.toBeInTheDocument();
    expect(document.documentElement).not.toHaveClass("has-bottom-nav");
  });

  it("steps aside while the keyboard is up, and comes back after", () => {
    renderAt("/");
    act(() => screen.getByLabelText("Club name").focus());
    expect(bar()).not.toBeInTheDocument();
    // The page keeps its bottom padding, so nothing jumps.
    expect(document.documentElement).toHaveClass("has-bottom-nav");
    act(() => screen.getByLabelText("Club name").blur());
    expect(bar()).toBeInTheDocument();
    // A checkbox brings up no keyboard.
    fireEvent.focusIn(screen.getByLabelText("Agree"));
    expect(bar()).toBeInTheDocument();
  });
});

describe("opensKeyboard", () => {
  it("is true for text-like fields only", () => {
    const make = (tag, type) => {
      const el = document.createElement(tag);
      if (type) el.type = type;
      return el;
    };
    expect(opensKeyboard(make("input"))).toBe(true);
    expect(opensKeyboard(make("input", "tel"))).toBe(true);
    expect(opensKeyboard(make("textarea"))).toBe(true);
    expect(opensKeyboard(make("input", "checkbox"))).toBe(false);
    expect(opensKeyboard(make("input", "radio"))).toBe(false);
    expect(opensKeyboard(make("select"))).toBe(false);
    expect(opensKeyboard(make("button"))).toBe(false);
    expect(opensKeyboard(null)).toBe(false);
  });
});
