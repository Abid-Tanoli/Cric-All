import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { EditBallModal } from "@shared/scoring/components/BallByBallFeed";

// The scorer's Edit ball screen fixes a ball's runs, its extra, or how a
// batter was out. It cannot add a wicket or take one away: that changes who
// is out and who is at the crease, which only Undo and a fresh ball keep
// right (Abid, 17 Dec 2026). The server refuses such an edit, so the screen
// does not offer it.

const open = (ball) => {
  const onSave = vi.fn().mockResolvedValue(undefined);
  render(<EditBallModal ball={ball} overNum={2} ballNum={3} displayBallNum={3} onSave={onSave} onClose={() => {}} />);
  return onSave;
};

describe("Edit ball: wickets", () => {
  it("offers no wicket on a ball that was not one, and says to use Undo", async () => {
    const onSave = open({ runs: 1, isWicket: false, wicketType: "" });

    expect(screen.queryByRole("combobox", { name: "Wicket" })).toBeNull();
    expect(screen.getByText(/to add a wicket, undo back to this ball/i)).toBeInTheDocument();

    fireEvent.change(screen.getByRole("combobox", { name: "Runs" }), { target: { value: "4" } });
    fireEvent.click(screen.getByRole("button", { name: /update ball/i }));
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(onSave.mock.calls[0][0]).toMatchObject({ runs: 4, isWicket: false, wicketType: "" });
  });

  it("lets the scorer change how a batter was out, but not take the wicket away", async () => {
    const onSave = open({ runs: 0, isWicket: true, wicketType: "runOut" });

    const wicket = screen.getByRole("combobox", { name: "Wicket" });
    expect(wicket).toHaveValue("runOut");
    const options = Array.from(wicket.querySelectorAll("option")).map((o) => o.value);
    expect(options).not.toContain("");
    expect(options).toEqual(expect.arrayContaining(["bowled", "caught", "lbw", "runOut", "stumped", "hitWicket"]));
    expect(screen.getByText(/to take this wicket away, undo back to this ball/i)).toBeInTheDocument();

    fireEvent.change(wicket, { target: { value: "bowled" } });
    fireEvent.click(screen.getByRole("button", { name: /update ball/i }));
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(onSave.mock.calls[0][0]).toMatchObject({ isWicket: true, wicketType: "bowled" });
  });

  it("offers only a run-out when the non-striker was out, and says why", async () => {
    // The scoring screen has players as objects; an older ball may hold ids.
    for (const id of [(p) => p, (p) => ({ _id: p, name: p })]) {
      const { unmount } = render(
        <EditBallModal
          ball={{ runs: 0, isWicket: true, wicketType: "runOut", batsmanOnStrike: id("p1"), batsmanNonStrike: id("p2"), dismissedPlayer: "p2" }}
          overNum={0} ballNum={1} displayBallNum={1} onSave={vi.fn()} onClose={() => {}}
        />
      );
      const options = Array.from(screen.getByRole("combobox", { name: "Wicket" }).querySelectorAll("option")).map((o) => o.value);
      expect(options).toEqual(["runOut"]);
      expect(screen.getByText(/the non-striker was out, so this cannot be caught/i)).toHaveTextContent(/to change who was out .* undo back to this ball/i);
      unmount();
    }
  });

  it("offers every way out when the striker was run out", () => {
    open({ runs: 0, isWicket: true, wicketType: "runOut", batsmanOnStrike: { _id: "p1" }, batsmanNonStrike: { _id: "p2" }, dismissedPlayer: "p1" });
    expect(screen.getByRole("combobox", { name: "Wicket" }).querySelectorAll("option")).toHaveLength(6);
    expect(screen.queryByText(/the non-striker was out/i)).toBeNull();
  });

  it("shows a wicket saved under the older name as the same choice", () => {
    open({ runs: 0, isWicket: true, wicketType: "run out" });
    expect(screen.getByRole("combobox", { name: "Wicket" })).toHaveValue("runOut");
  });
});
