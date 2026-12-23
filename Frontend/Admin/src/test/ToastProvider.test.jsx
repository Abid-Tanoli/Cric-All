import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { useToast } from "../components/Toast";
import { ToastProvider } from "../components/ToastProvider";

// The Admin toasts: any screen under the provider can show one; it goes away
// on a tap or after its time.
function Saver() {
  const { showToast } = useToast();
  return (
    <button type="button" onClick={() => showToast("Team saved", "success", 3000)}>
      Save
    </button>
  );
}

afterEach(() => vi.useRealTimers());

describe("Admin toasts", () => {
  it("shows a toast and closes it on a tap", () => {
    render(
      <ToastProvider>
        <Saver />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    const toast = screen.getByText("Team saved");
    expect(toast.parentElement.className).toContain("bg-success");
    fireEvent.click(toast);
    expect(screen.queryByText("Team saved")).not.toBeInTheDocument();
  });

  it("closes a toast after its time", () => {
    vi.useFakeTimers();
    render(
      <ToastProvider>
        <Saver />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    act(() => vi.advanceTimersByTime(2999));
    expect(screen.getByText("Team saved")).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByText("Team saved")).not.toBeInTheDocument();
  });
});
