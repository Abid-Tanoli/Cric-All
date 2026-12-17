// Page patterns (Frontend/Shared/ui/patterns), design architecture D0.
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, within, fireEvent } from "@testing-library/react";
import {
  PageHeader,
  SectionHeader,
  EntityHeader,
  EntityCard,
  StatGrid,
  StatTile,
  MatchRow,
  Segmented,
  Callout,
  EmptyState,
  ErrorState,
  ResponsiveFilters,
  FormPage,
  FormSection,
  initialsOf,
} from "@shared/ui/patterns";

afterEach(() => {
  delete window.matchMedia;
});

describe("PageHeader and SectionHeader", () => {
  it("gives the page one h1, a description and desktop breadcrumbs", () => {
    render(<PageHeader title="Matches" description="Live, upcoming and results" breadcrumbs={["Home", "Matches"]} />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Matches");
    expect(screen.getByText("Live, upcoming and results")).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Breadcrumb" })).toHaveClass("hidden", "lg:block");
  });

  it("section heading is an h2 in Night Ink with its count beside it", () => {
    render(<SectionHeader title="Clubs" count="8 teams" action={<a href="/teams">See all</a>} />);
    const heading = screen.getByRole("heading", { level: 2, name: "Clubs" });
    expect(heading).toHaveClass("text-foreground");
    expect(heading.className).not.toMatch(/italic|text-link|font-black/);
    expect(screen.getByText("8 teams")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See all" })).toHaveAttribute("href", "/teams");
  });
});

describe("EntityHeader and EntityCard", () => {
  it("shows the name as h1, initials without a logo, chips and the team colour stripe", () => {
    const { container } = render(
      <EntityHeader name="Baldia Zalmi" colour="#0a7d3c" meta={["1st XI", { label: "Local club", icon: "bat" }]} />,
    );
    expect(screen.getByRole("heading", { level: 1, name: "Baldia Zalmi" })).toBeInTheDocument();
    expect(screen.getByText("BZ")).toBeInTheDocument();
    expect(screen.getByText("1st XI")).toBeInTheDocument();
    expect(screen.getByText("Local club")).toBeInTheDocument();
    expect(container.querySelector('[data-slot="entity-colour"]')).toHaveStyle({ backgroundColor: "#0a7d3c" });
    expect(container.querySelector('[data-slot="entity-header"]').className).not.toMatch(/bg-night|gradient|shadow/);
  });

  it("has no stripe without a team colour, and uses the logo when there is one", () => {
    const { container } = render(<EntityHeader name="Sky Sports" logo="/logo.png" />);
    expect(container.querySelector('[data-slot="entity-colour"]')).toBeNull();
    expect(container.querySelector("img")).toHaveAttribute("src", "/logo.png");
  });

  it("a card can be a link, with the title as h3", () => {
    render(<EntityCard as="a" href="/teams/1" title="Young Star" subtitle="Club · 1st XI" footer="15 players" />);
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "/teams/1");
    expect(within(link).getByRole("heading", { level: 3, name: "Young Star" })).toBeInTheDocument();
    expect(within(link).getByText("15 players")).toBeInTheDocument();
  });
});

describe("StatTile", () => {
  it("is a description list, every tile the same colour", () => {
    render(
      <StatGrid label="Team stats">
        <StatTile label="Players" value={15} />
        <StatTile label="NRR" value={null} />
      </StatGrid>,
    );
    const list = screen.getByLabelText("Team stats");
    expect(list.tagName).toBe("DL");
    expect(within(list).getByText("Players").tagName).toBe("DT");
    expect(within(list).getByText("15")).toHaveClass("text-foreground", "tabular-nums");
    expect(within(list).getByText("–")).toBeInTheDocument();
  });
});

describe("MatchRow", () => {
  it("a live match says Live in words and the side still to bat is Yet to bat, not 0/0", () => {
    render(
      <MatchRow
        status="live"
        meta="All Baldia T20"
        teams={[{ name: "Young Star", score: "30/0", overs: "2.0" }, { name: "Sky Sports" }]}
      />,
    );
    expect(screen.getByText("Live")).toBeInTheDocument();
    const rows = screen.getAllByRole("listitem");
    expect(rows[0]).toHaveTextContent("30/0");
    expect(rows[1]).toHaveTextContent("Yet to bat");
    expect(rows[1].textContent).not.toMatch(/\d+\/\d+/);
  });

  it("an upcoming match shows no score and no Yet to bat", () => {
    render(<MatchRow status="upcoming" startLabel="Sat 13 Dec, 2:00 pm" teams={[{ name: "A" }, { name: "B" }]} />);
    expect(screen.getByText("Upcoming")).toBeInTheDocument();
    expect(screen.queryByText("Yet to bat")).toBeNull();
    expect(screen.getByText("Sat 13 Dec, 2:00 pm")).toBeInTheDocument();
  });

  it("a result is Night Ink text, and the losing side is quieter", () => {
    render(
      <MatchRow
        status="result"
        result="Sky Sports won by 9 wickets"
        teams={[{ name: "Young Star", score: "292/7", won: false }, { name: "Sky Sports", score: "293/1", won: true }]}
      />,
    );
    expect(screen.getByText("Sky Sports won by 9 wickets")).toHaveClass("text-foreground");
    expect(screen.getByText("292/7")).toHaveClass("text-muted-foreground");
    expect(screen.getByText("293/1")).not.toHaveClass("text-muted-foreground");
  });
});

describe("MatchRow in a grouped list (D1)", () => {
  it("names a special state in the badge and keeps a quiet note beside it", () => {
    render(<MatchRow status="live" statusLabel="Innings break" note="Scorecard only" teams={[{ name: "A", score: "120/4" }, { name: "B" }]} />);
    expect(screen.getByText("Innings break")).toBeInTheDocument();
    expect(screen.queryByText("Live")).toBeNull();
    expect(screen.getByText("Scorecard only")).toBeInTheDocument();
  });

  it("a finished match never says Yet to bat, and shows a Result badge only when asked", () => {
    const { rerender } = render(<MatchRow status="result" teams={[{ name: "A", score: "120/4" }, { name: "B" }]} />);
    expect(screen.queryByText("Yet to bat")).toBeNull();
    expect(screen.queryByText("Result")).toBeNull();
    rerender(<MatchRow status="result" statusLabel="Result" teams={[{ name: "A", score: "120/4" }, { name: "B" }]} />);
    expect(screen.getByText("Result")).toBeInTheDocument();
  });

  it("an inset row has no border of its own", () => {
    const { container } = render(<MatchRow inset status="upcoming" teams={[{ name: "A" }, { name: "B" }]} />);
    const row = container.querySelector("[data-slot=match-row]");
    expect(row).not.toHaveClass("border");
    expect(row).not.toHaveClass("rounded-xl");
  });
});

describe("EntityCard slots (D1)", () => {
  it("shows a status badge, quiet facts (not pills) and a body line", () => {
    render(
      <EntityCard
        title="Baldia T20"
        badge={<span>Completed</span>}
        meta={[{ label: "8 teams", icon: "users" }]}
      >
        <p>Champions: Sky Sports</p>
      </EntityCard>,
    );
    expect(screen.getByText("Completed")).toBeInTheDocument();
    expect(screen.getByText("8 teams").closest("[data-slot=badge]")).toBeNull();
    expect(screen.getByText("Champions: Sky Sports")).toBeInTheDocument();
  });
});

describe("Segmented", () => {
  it("marks the chosen option and reports a new choice", () => {
    const onChange = vi.fn();
    render(
      <Segmented
        label="Match status"
        value="all"
        onChange={onChange}
        options={[{ value: "all", label: "All" }, { value: "live", label: "Live" }]}
      />,
    );
    expect(screen.getByRole("group", { name: "Match status" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Live" }));
    expect(onChange).toHaveBeenCalledWith("live");
    expect(screen.getByRole("button", { name: "All" }).className).not.toMatch(/bg-primary|bg-link/);
  });
});

describe("Callout, EmptyState and ErrorState", () => {
  it("an award is a neutral callout, not the warning colour", () => {
    const { container } = render(<Callout icon="award" title="Player of the Match">Raheel</Callout>);
    const box = container.querySelector('[data-slot="callout"]');
    expect(box).toHaveAttribute("data-tone", "neutral");
    expect(box.className).not.toMatch(/warning/);
    expect(screen.getByText("Raheel")).toBeInTheDocument();
  });

  it("empty and error states say one thing and offer one way forward", () => {
    const onRetry = vi.fn();
    render(
      <>
        <EmptyState title="No matches yet" action={<a href="/tournaments">Browse tournaments</a>} />
        <ErrorState onRetry={onRetry} />
      </>,
    );
    expect(screen.getByText("No matches yet")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("This did not load");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe("ResponsiveFilters", () => {
  const filters = (
    <select aria-label="Level">
      <option value="">All levels</option>
    </select>
  );

  it("shows the controls in one row on wider screens", () => {
    render(<ResponsiveFilters activeCount={2}>{filters}</ResponsiveFilters>);
    expect(screen.getByRole("combobox", { name: "Level" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Filters/ })).toBeNull();
  });

  it("on a phone, one Filters button with the count opens a sheet with the controls", () => {
    window.matchMedia = vi.fn().mockImplementation(() => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    render(<ResponsiveFilters activeCount={2}>{filters}</ResponsiveFilters>);
    expect(screen.queryByRole("combobox", { name: "Level" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Filters (2)" }));
    const sheet = screen.getByRole("dialog", { name: "Filters" });
    expect(within(sheet).getByRole("combobox", { name: "Level" })).toBeInTheDocument();
    expect(within(sheet).getByRole("button", { name: "Show results" })).toBeInTheDocument();
  });
});

describe("initialsOf", () => {
  it("takes the first letters of the first two words", () => {
    expect(initialsOf("Baldia Zalmi")).toBe("BZ");
    expect(initialsOf("sky")).toBe("S");
    expect(initialsOf("")).toBe("?");
  });
});

describe("FormPage (template E, D4)", () => {
  it("is one column at most 640px with the title as h1, and the body is a form", () => {
    const onSubmit = vi.fn((event) => event.preventDefault());
    const { container } = render(
      <FormPage
        title="Create a team"
        description="You become its owner."
        onSubmit={onSubmit}
        actions={<><button type="button">Cancel</button><button type="submit">Create team</button></>}
      >
        <FormSection id="details" title="Details" description="The name players see.">
          <label htmlFor="team-name">Team name</label>
          <input id="team-name" />
        </FormSection>
      </FormPage>,
    );
    const page = container.querySelector('[data-slot="form-page"]');
    expect(page).toHaveClass("max-w-[40rem]", "mx-auto");
    expect(screen.getByRole("heading", { level: 1, name: "Create a team" })).toBeInTheDocument();
    expect(screen.getByText("You become its owner.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Create team" }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("a section is a bordered card named by its heading, never a shadow", () => {
    render(
      <FormSection id="contact" title="Contact">
        <input aria-label="Phone" />
      </FormSection>,
    );
    const section = screen.getByRole("region", { name: "Contact" });
    expect(section).toHaveClass("border", "border-border", "bg-card");
    expect(section.className).not.toMatch(/shadow/);
  });

  it("inside a screen that already has an h1, the title and sections step down a level", () => {
    render(
      <FormPage title="Organization settings" titleAs="h2">
        <FormSection id="contact" title="Contact" titleAs="h3">
          <input aria-label="Phone" />
        </FormSection>
      </FormPage>,
    );
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
    expect(screen.getByRole("heading", { level: 2, name: "Organization settings" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "Contact" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Contact" })).toBeInTheDocument();
  });

  it("the Submit bar sticks above the phone's bottom bar, main button last", () => {
    const { container } = render(
      <FormPage title="Settings" actions={<><button type="button">Cancel</button><button type="submit">Save</button></>}>
        <p>Fields</p>
      </FormPage>,
    );
    const bar = container.querySelector('[data-slot="form-actions"]');
    expect(bar).toHaveClass("sticky", "bottom-[var(--cric-bottom-nav,0px)]");
    const buttons = within(bar).getAllByRole("button");
    expect(buttons.at(-1)).toHaveTextContent("Save");
    expect(container.querySelector("form")).toBeNull();
  });
});