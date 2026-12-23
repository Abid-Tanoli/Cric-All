import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { MemoryRouter, Routes, Route, useNavigate } from "react-router-dom";
import axios from "axios";
import api from "../services/api";

import TeamDetail from "../components/admin/teams/TeamDetail";
import EventDetail from "../pages/EventDetail";
import LiveMatchView from "../pages/LiveMatchView";
import PlayerProfile from "../pages/PlayerProfile";
import Rankings from "../pages/Rankings";
import TeamEdit from "../pages/TeamEdit";
import EventSquadSelection from "../components/EventSquadSelection";

// Each screen asks for its data once when it opens, asks again when the id in
// the address changes, and does not keep asking on its own. These pin that
// while the effects' dependency lists are made complete.

const { showToast } = vi.hoisted(() => ({ showToast: vi.fn() }));

vi.mock("../services/api", () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
  API_BASE_URL: "http://localhost:5000/api",
}));
vi.mock("axios", () => ({ default: { get: vi.fn() } }));
vi.mock("../components/Toast", () => ({ useToast: () => ({ showToast }) }));
vi.mock("react-redux", () => ({ useDispatch: () => vi.fn() }));
vi.mock("../components/admin/teams/TeamForm", () => ({ default: () => <p>Team form</p> }));

const calls = (mock, prefix) => mock.get.mock.calls.filter(([url]) => String(url).startsWith(prefix)).length;
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 60)));

let goTo;
function Navigator() {
  goTo = useNavigate();
  return null;
}

function renderAt(path, pattern, element) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Navigator />
      <Routes>
        <Route path={pattern} element={element} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  // The screens log a failed load; the tests only count the requests.
  vi.spyOn(console, "error").mockImplementation(() => {});
  api.get.mockRejectedValue(new Error("offline"));
  axios.get.mockRejectedValue(new Error("offline"));
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("Admin screens load once per id", () => {
  it("team page", async () => {
    renderAt("/admin/teams/t1", "/admin/teams/:id", <TeamDetail />);
    await waitFor(() => expect(calls(api, "/teams/t1")).toBe(1));
    await settle();
    expect(calls(api, "/teams/t1")).toBe(1);
    act(() => goTo("/admin/teams/t2"));
    await waitFor(() => expect(calls(api, "/teams/t2")).toBe(1));
    await settle();
    expect(calls(api, "/teams/")).toBe(2);
  });

  it("event page", async () => {
    renderAt("/admin/events/e1", "/admin/events/:eventId", <EventDetail />);
    await waitFor(() => expect(calls(api, "/events/e1")).toBe(1));
    await settle();
    expect(calls(api, "/events/e1")).toBe(1);
    act(() => goTo("/admin/events/e2"));
    await waitFor(() => expect(calls(api, "/events/e2")).toBe(1));
    await settle();
    expect(calls(api, "/events/")).toBe(2);
  });

  it("player page", async () => {
    renderAt("/admin/players/p1", "/admin/players/:id", <PlayerProfile />);
    await waitFor(() => expect(calls(api, "/players/p1")).toBe(1));
    await settle();
    expect(calls(api, "/players/p1")).toBe(1);
    act(() => goTo("/admin/players/p2"));
    await waitFor(() => expect(calls(api, "/players/p2")).toBe(1));
    await settle();
    expect(calls(api, "/players/")).toBe(2);
  });

  it("team edit page", async () => {
    renderAt("/admin/teams/t1/edit", "/admin/teams/:id/edit", <TeamEdit />);
    await waitFor(() => expect(calls(api, "/teams/t1")).toBe(1));
    await settle();
    expect(calls(api, "/teams/t1")).toBe(1);
    act(() => goTo("/admin/teams/t2/edit"));
    await waitFor(() => expect(calls(api, "/teams/t2")).toBe(1));
    await settle();
    expect(calls(api, "/teams/")).toBe(2);
  });

  it("live match view asks every 5 seconds, from one timer", async () => {
    vi.useFakeTimers();
    renderAt("/admin/live/m1", "/admin/live/:id", <LiveMatchView />);
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(calls(axios, "http://localhost:5000/api/matches/m1")).toBe(1);
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(calls(axios, "http://localhost:5000/api/matches/m1")).toBe(2);
    act(() => goTo("/admin/live/m2"));
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(calls(axios, "http://localhost:5000/api/matches/m2")).toBe(1);
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(calls(axios, "http://localhost:5000/api/matches/m2")).toBe(2);
    expect(calls(axios, "http://localhost:5000/api/matches/m1")).toBe(2);
  });
});

describe("Rankings", () => {
  it("loads the open tab, the next tab when chosen, and again on Refresh", async () => {
    render(
      <MemoryRouter>
        <Rankings />
      </MemoryRouter>,
    );
    await waitFor(() => expect(calls(api, "/rankings-v2/overall")).toBe(1));
    await settle();
    expect(api.get).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Top Batsmen" }));
    await waitFor(() => expect(calls(api, "/players/rankings/batting")).toBe(1));

    fireEvent.click(screen.getByRole("button", { name: /Refresh/ }));
    await waitFor(() => expect(calls(api, "/players/rankings/batting")).toBe(2));
    await settle();
    expect(api.get).toHaveBeenCalledTimes(3);
  });
});

describe("Event squad picker", () => {
  it("loads the team's players once and shows the squad already saved", async () => {
    api.get.mockResolvedValue({
      data: {
        players: [
          { _id: "p1", name: "Amir" },
          { _id: "p2", name: "Babar" },
        ],
      },
    });
    const event = { _id: "e1", eventSquads: [{ team: "t1", players: ["p1"], captain: "p1", viceCaptain: "", wicketKeepers: [] }] };
    render(<EventSquadSelection event={event} team={{ _id: "t1", name: "City XI" }} onClose={vi.fn()} onSuccess={vi.fn()} />);

    expect(await screen.findByLabelText("Select Amir")).toBeChecked();
    expect(screen.getByLabelText("Select Babar")).not.toBeChecked();
    await settle();
    expect(api.get).toHaveBeenCalledTimes(1);
    expect(api.get).toHaveBeenCalledWith("/teams/t1");
  });
});
