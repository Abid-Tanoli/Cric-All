import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "../services/api";
import { LIVE_STATUS_PARAM, useHasLiveMatch } from "../hooks/useHasLiveMatch";

vi.mock("../services/api", () => ({ api: { get: vi.fn() } }));

afterEach(() => vi.clearAllMocks());

// Brand refresh step 3.5: the Matches tab's red dot.
describe("useHasLiveMatch", () => {
  it("asks for one in-play match and is true when there is one", async () => {
    api.get.mockResolvedValue({ data: [{ _id: "m1", status: "live" }] });
    const { result } = renderHook(() => useHasLiveMatch());
    await waitFor(() => expect(result.current).toBe(true));
    expect(api.get).toHaveBeenCalledWith("/matches", expect.objectContaining({ params: { status: LIVE_STATUS_PARAM, limit: 1 } }));
  });

  it("is false when nothing is in play", async () => {
    api.get.mockResolvedValue({ data: [] });
    const { result } = renderHook(() => useHasLiveMatch());
    await waitFor(() => expect(api.get).toHaveBeenCalled());
    expect(result.current).toBe(false);
  });

  it("stays quiet when the request fails", async () => {
    api.get.mockRejectedValue(new Error("offline"));
    const { result } = renderHook(() => useHasLiveMatch());
    await waitFor(() => expect(api.get).toHaveBeenCalled());
    expect(result.current).toBe(false);
  });

  it("does not ask at all when switched off", () => {
    renderHook(() => useHasLiveMatch(false));
    expect(api.get).not.toHaveBeenCalled();
  });
});
