import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import ScrollToTop from "../components/ScrollToTop";

function Club() {
  const navigate = useNavigate();
  return (
    <>
      <p>Club page</p>
      <Link to="/teams/t1">Open team</Link>
      <button type="button" onClick={() => navigate("/club/c1?level=school")}>Filter</button>
    </>
  );
}

function Team() {
  const navigate = useNavigate();
  return (
    <>
      <p>Team page</p>
      <button type="button" onClick={() => navigate(-1)}>Back</button>
    </>
  );
}

function renderApp() {
  return render(
    <MemoryRouter initialEntries={["/club/c1"]}>
      <ScrollToTop />
      <Routes>
        <Route path="/club/:slug" element={<Club />} />
        <Route path="/teams/:id" element={<Team />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  window.scrollTo = vi.fn();
});

describe("ScrollToTop", () => {
  it("opens a new page at the top, but leaves Back and filter changes alone", () => {
    renderApp();
    window.scrollTo.mockClear(); // the first page is the browser's business

    fireEvent.click(screen.getByRole("link", { name: "Open team" }));
    expect(screen.getByText("Team page")).toBeInTheDocument();
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0);

    window.scrollTo.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByText("Club page")).toBeInTheDocument();
    expect(window.scrollTo).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Filter" }));
    expect(window.scrollTo).not.toHaveBeenCalled();
  });
});
