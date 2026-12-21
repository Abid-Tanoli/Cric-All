import React from "react";
import { act, render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import matchesReducer from "../store/slices/matchesSlice";
import { Home } from "../pages/Home";
import { api } from "../services/api";

// The home route only loads data and hands it to SimpleHome; what the page
// looks like is covered by SimpleHome.test.jsx.
const { shown, handlers } = vi.hoisted(() => ({ shown: { props: null }, handlers: {} }));
vi.mock("../services/api", () => ({ api: { get: vi.fn() } }));
vi.mock("../services/socket", () => ({
  initSocket: () => ({ on: (event, fn) => { handlers[event] = fn; }, off: (event) => { delete handlers[event]; } }),
}));
vi.mock("../pages/home/SimpleHome", () => ({
  default: (props) => {
    shown.props = props;
    return null;
  },
}));

const match = { _id: "m1", status: "live", teams: [] };
const cup = { _id: "e1", name: "Baldia Cup" };
const featuredCup = { _id: "e2", name: "Orangi Cup", isFeatured: true };
const league = { _id: "t1", name: "Premier League" };

const renderHome = (replies) => {
  api.get.mockImplementation((url) => {
    const reply = replies[url] ?? [];
    return reply instanceof Error ? Promise.reject(reply) : Promise.resolve({ data: reply });
  });
  const store = configureStore({ reducer: { matches: matchesReducer } });
  return render(
    <Provider store={store}>
      <Home />
    </Provider>,
  );
};
const tournaments = () => shown.props.tournaments.map((t) => t._id);

beforeEach(() => {
  localStorage.clear();
  api.get.mockReset();
  shown.props = null;
});

describe("Home route", () => {
  it("counts the first render as loading, then hands over the matches", async () => {
    renderHome({ "/matches": [match] });
    expect(shown.props.loading).toBe(true);
    await waitFor(() => expect(shown.props.loading).toBe(false));
    expect(shown.props.matches.map((m) => m._id)).toEqual(["m1"]);
  });

  it("shows the events, and only the featured ones when there are any", async () => {
    const { unmount } = renderHome({ "/events": [cup] });
    await waitFor(() => expect(tournaments()).toEqual(["e1"]));
    unmount();

    renderHome({ "/events": [cup, featuredCup] });
    await waitFor(() => expect(tournaments()).toEqual(["e2"]));
  });

  it("uses the tournaments when there is no event, or the events do not load", async () => {
    const { unmount } = renderHome({ "/tournaments": [league] });
    await waitFor(() => expect(tournaments()).toEqual(["t1"]));
    unmount();

    renderHome({ "/events": new Error("down"), "/tournaments": { tournaments: [league] } });
    await waitFor(() => expect(tournaments()).toEqual(["t1"]));
  });

  it("loads the scores again after a ball", async () => {
    renderHome({ "/matches": [match] });
    await waitFor(() => expect(shown.props.loading).toBe(false));
    const calls = () => api.get.mock.calls.filter(([url]) => url === "/matches").length;
    expect(calls()).toBe(1);
    act(() => handlers["match:ballUpdate"]());
    await waitFor(() => expect(calls()).toBe(2), { timeout: 2000 });
  });
});
