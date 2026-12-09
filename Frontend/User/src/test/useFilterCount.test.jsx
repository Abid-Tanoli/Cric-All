// D1: the "Filters (n)" count on the phone filter button.
import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import useFilterCount from "../hooks/useFilterCount";

function Count({ keys, extra }) {
  return <output>{useFilterCount(keys, extra)}</output>;
}

const renderAt = (url, keys, extra) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Count keys={keys} extra={extra} />
    </MemoryRouter>,
  );

describe("useFilterCount", () => {
  it("counts each URL filter once and every place level together as one Place", () => {
    renderAt("/teams?orgType=school&country=pk&city=khi&town=baldia", ["orgType", "ageGroup", "country", "province", "district", "city", "town"]);
    expect(screen.getByRole("status")).toHaveTextContent("2");
  });

  it("adds the filters a page keeps in its own state, and ignores empty values", () => {
    renderAt("/players?orgType=", ["orgType", "city"], 2);
    expect(screen.getByRole("status")).toHaveTextContent("2");
  });
});
