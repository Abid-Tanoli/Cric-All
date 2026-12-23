import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

import PlayerForm from "@shared/components/PlayerForm";

// An error under a field is read out with that field, so a screen reader
// user hears why the form did not save.
describe("Admin player form errors", () => {
  it("ties each error to its field", async () => {
    const onSubmit = vi.fn();
    render(<PlayerForm onSubmit={onSubmit} defaultValues={{}} />);
    fireEvent.click(screen.getByRole("button", { name: "Enlist Player" }));

    const name = screen.getByLabelText("Full Name");
    await waitFor(() => expect(name).toHaveAttribute("aria-invalid", "true"));
    expect(name).toHaveAccessibleDescription("Full name is required");
    expect(screen.getByLabelText("Batting Style")).toHaveAccessibleDescription("Batting style is required");
    expect(screen.getByLabelText("Batting Position")).not.toHaveAttribute("aria-invalid");
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
