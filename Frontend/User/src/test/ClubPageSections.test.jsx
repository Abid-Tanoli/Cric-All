// A3: the public club page shows the club's squad, photos, videos and posts,
// each on its own tab (design D2), and the phone's Back closes an open photo.
import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import ClubProfile from "../pages/ClubProfile";
import { api } from "../services/api";
import { clubPhotos, clubVideos, safeMediaUrl, youtubeId } from "../pages/club/clubMedia";

vi.mock("../services/api", () => ({
  api: { get: vi.fn() },
}));

let communityEnabled = true;
vi.mock("../community/CommunityConfigContext", () => ({
  useCommunityConfig: () => ({ status: "ready", enabled: communityEnabled }),
}));

const player = (n, extra = {}) => ({
  _id: `p${n}`,
  name: `Player Name ${n}`,
  playingRole: n === 1 ? "Batsman" : "Bowler",
  jerseyNumber: n === 1 ? 7 : null,
  imageUrl: "",
  ...extra,
});

const TEAM_A = {
  _id: "team-a",
  name: "Baldia Stars",
  teamRole: "first_xi",
  players: [player(1), player(2)],
  media: [
    { url: "/uploads/net-practice.jpg", caption: "Net practice", addedAt: "2026-11-01" },
    { url: "javascript:alert(1)", caption: "bad" },
  ],
  videos: [
    { url: "https://youtu.be/dQw4w9WgXcQ", title: "Final highlights" },
    { url: "https://example.com/clip", title: "Club clip" },
  ],
  privacy: { media: "public" },
};

const TEAM_B = {
  _id: "team-b",
  name: "Baldia Stars U19",
  teamRole: "u19",
  players: Array.from({ length: 14 }, (_, i) => player(100 + i)),
  media: [{ url: "https://cdn.example.com/u19.jpg", caption: "U19 squad" }],
  videos: [],
  privacy: { media: "public" },
};

const CLUB = {
  organization: { _id: "org-1", name: "Baldia Club", slug: "baldia-club", socialLinks: {} },
  teams: [TEAM_A, TEAM_B],
  upcomingMatches: [],
  recentResults: [],
  topPerformers: { topRunScorer: null, topWicketTaker: null, bestStrikeRate: null },
};

const POST = {
  _id: "post-1",
  kind: "article",
  title: "We won the Baldia T20",
  body: "A great final.",
  status: "published",
  createdAt: "2026-11-20T10:00:00.000Z",
  authorUser: { _id: "u1", name: "Club Owner" },
  subject: { type: "team", ref: { _id: "team-a", name: "Baldia Stars" } },
};

function mockApi(club = CLUB, postsByTeam = { "team-a": [POST] }) {
  api.get.mockImplementation((url) => {
    if (String(url).startsWith("/organizations/public/")) return Promise.resolve({ data: club });
    const match = String(url).match(/^\/community\/teams\/([^/]+)\/posts$/);
    if (match) return Promise.resolve({ data: { posts: postsByTeam[match[1]] || [], hasMore: false } });
    return Promise.reject(new Error(`unexpected ${url}`));
  });
}

function renderClub({ entries = ["/club/baldia-club"], index } = {}) {
  return render(
    <MemoryRouter initialEntries={entries} initialIndex={index ?? entries.length - 1}>
      <Routes>
        <Route path="/" element={<p>Home page</p>} />
        <Route path="/organization" element={<p>My club page</p>} />
        <Route path="/club/:slug" element={<ClubProfile />} />
      </Routes>
    </MemoryRouter>,
  );
}

/** Opens a club page tab by its label, once the page has loaded. */
async function openTab(name) {
  fireEvent.click(await screen.findByRole("tab", { name }));
}

beforeEach(() => {
  api.get.mockReset();
  communityEnabled = true;
});

describe("club media helpers", () => {
  it("reads YouTube ids from watch, short, shorts and embed links only", () => {
    expect(youtubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://youtu.be/dQw4w9WgXcQ?t=10")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://youtube.com/shorts/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://www.youtube.com/embed/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://evil.example/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(youtubeId("https://youtube.com/watch?v=short")).toBeNull();
    expect(youtubeId("not a url")).toBeNull();
  });

  it("keeps only http(s) links and own uploads", () => {
    expect(safeMediaUrl("javascript:alert(1)")).toBe("");
    expect(safeMediaUrl("data:image/png;base64,AAAA")).toBe("");
    expect(safeMediaUrl("https://cdn.example.com/a.jpg")).toBe("https://cdn.example.com/a.jpg");
    expect(safeMediaUrl("/uploads/a.jpg")).toMatch(/^https?:\/\/.+\/uploads\/a\.jpg$/);
    expect(safeMediaUrl("")).toBe("");
  });

  it("skips a team that keeps its media private", () => {
    const hidden = { ...TEAM_A, privacy: { media: "hidden" } };
    expect(clubPhotos([hidden])).toEqual([]);
    expect(clubVideos([hidden])).toEqual([]);
    expect(clubPhotos([TEAM_A]).map((p) => p.caption)).toEqual(["Net practice"]);
  });
});

describe("public club page sections", () => {
  it("shows the squad with shirt numbers and roles, linking each player", async () => {
    mockApi();
    renderClub();

    await openTab("Squad");
    const squad = await screen.findByRole("region", { name: "Squad" });
    expect(within(squad).getByText("Player Name 1").closest("a")).toHaveAttribute("href", "/players/p1");
    expect(within(squad).getByText("#7")).toBeInTheDocument();
    expect(within(squad).getByText("Batsman")).toBeInTheDocument();
    expect(within(squad).getByRole("link", { name: /^Baldia Stars/ })).toHaveAttribute("href", "/teams/team-a");
  });

  it("switches teams with tabs and shows a long squad on request", async () => {
    mockApi();
    renderClub();

    await openTab("Squad");
    const squad = await screen.findByRole("region", { name: "Squad" });
    fireEvent.click(within(squad).getByRole("tab", { name: "Baldia Stars U19" }));
    expect(within(squad).getByRole("tab", { name: "Baldia Stars U19" })).toHaveAttribute("aria-selected", "true");
    expect(within(squad).getAllByRole("link", { name: /Player Name 1\d\d/ })).toHaveLength(8);
    fireEvent.click(within(squad).getByRole("button", { name: "Show all 14 players" }));
    expect(within(squad).getAllByRole("link", { name: /Player Name 1\d\d/ })).toHaveLength(14);
  });

  it("shows the teams' photos, drops unsafe links, and opens a photo full screen", async () => {
    mockApi();
    renderClub();

    await openTab("Photos");
    const photos = await screen.findByRole("region", { name: "Photos (2)" });
    const tiles = within(photos).getAllByRole("button", { name: /Open photo/ });
    expect(tiles).toHaveLength(2);
    fireEvent.click(within(photos).getByRole("button", { name: "Open photo: Net practice" }));
    const viewer = screen.getByRole("dialog", { name: "Photo" });
    expect(within(viewer).getByText("Net practice")).toBeInTheDocument();
    fireEvent.click(within(viewer).getByRole("button", { name: "Next" }));
    expect(within(viewer).getByText("U19 squad")).toBeInTheDocument();
    fireEvent.click(within(viewer).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog", { name: "Photo" })).not.toBeInTheDocument();
  });

  it("plays a YouTube video in place and links any other video", async () => {
    mockApi();
    renderClub();

    await openTab("Videos");
    const videos = await screen.findByRole("region", { name: "Videos (2)" });
    expect(document.querySelector("iframe")).toBeNull();
    fireEvent.click(within(videos).getByRole("button", { name: "Play Final highlights" }));
    const frame = videos.querySelector("iframe");
    expect(frame).toHaveAttribute("src", "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1");
    const other = within(videos).getByText("Club clip").closest("a");
    expect(other).toHaveAttribute("href", "https://example.com/clip");
    expect(other).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("shows the club's latest community posts", async () => {
    mockApi();
    renderClub();

    await openTab("Posts");
    const posts = await screen.findByRole("region", { name: "Posts" });
    expect(within(posts).getByText("We won the Baldia T20")).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith("/community/teams/team-a/posts", expect.anything());
  });

  it("leaves out Posts while the community is off, and its tab too", async () => {
    communityEnabled = false;
    mockApi();
    renderClub();

    const tabs = await screen.findByRole("tablist", { name: "Club sections" });
    expect(within(tabs).queryByRole("tab", { name: "Posts" })).not.toBeInTheDocument();
    expect(within(tabs).getByRole("tab", { name: "Photos" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Posts" })).not.toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalledWith("/community/teams/team-a/posts", expect.anything());
  });
});

describe("photo viewer and the phone's Back button", () => {
  it("Back closes the open photo instead of leaving the club page", async () => {
    mockApi();
    renderClub();
    await openTab("Photos");
    const photos = await screen.findByRole("region", { name: "Photos (2)" });

    vi.useFakeTimers();
    try {
      fireEvent.click(within(photos).getByRole("button", { name: "Open photo: Net practice" }));
      expect(screen.getByRole("dialog", { name: "Photo" })).toBeInTheDocument();
      act(() => vi.runAllTimers());
      act(() => window.dispatchEvent(new PopStateEvent("popstate")));
      expect(screen.queryByRole("dialog", { name: "Photo" })).not.toBeInTheDocument();
      expect(screen.getByRole("region", { name: "Photos (2)" })).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});
