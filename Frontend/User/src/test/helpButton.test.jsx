// The "?" help on hard screens (PRD R13, UI-UX §8) and its WhatsApp button,
// which stays hidden until the build has VITE_HELP_WHATSAPP.
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import {
  FormPage,
  HelpButton,
  HELP_TOPICS,
  normalizeWhatsappNumber,
  whatsappHelpLink,
} from "@shared/ui/patterns";
import ScoringMobileBar from "@shared/scoring/components/ScoringMobileBar";

afterEach(cleanup);

const open = (name) => fireEvent.click(screen.getByRole("button", { name: `Help: ${name}` }));

describe("normalizeWhatsappNumber", () => {
  it("turns the ways people write a Pakistani mobile number into wa.me digits", () => {
    for (const raw of ["0300-1234567", "0300 1234567", "+92 300 1234567", "92-300-1234567", "0092 300 1234567"]) {
      expect(normalizeWhatsappNumber(raw)).toBe("923001234567");
    }
  });

  it("gives nothing for an empty, missing or too short value, so the button stays hidden", () => {
    for (const raw of ["", "   ", undefined, null, "12345", "not a number"]) {
      expect(normalizeWhatsappNumber(raw)).toBe("");
    }
  });
});

describe("whatsappHelpLink", () => {
  it("opens a chat with the number and a first message naming the screen", () => {
    const link = new URL(whatsappHelpLink("923001234567", "Score a ball", "/organization/1/matches/2/score/live"));
    expect(link.origin + link.pathname).toBe("https://wa.me/923001234567");
    expect(link.searchParams.get("text")).toBe(
      "Hi CricAll, I need help: Score a ball\nPage: /organization/1/matches/2/score/live",
    );
  });
});

describe("HelpButton", () => {
  it("shows the steps and the Urdu line, and no WhatsApp button while no number is set", () => {
    render(<HelpButton topic="scoring" whatsapp="" />);
    open("Score a ball");
    const help = HELP_TOPICS.scoring;
    expect(screen.getByRole("heading", { name: help.title })).toBeTruthy();
    for (const step of help.steps) expect(screen.getByText(step)).toBeTruthy();
    const urdu = screen.getByText(help.urdu);
    expect(urdu.getAttribute("lang")).toBe("ur");
    expect(urdu.getAttribute("dir")).toBe("rtl");
    expect(screen.queryByRole("link", { name: /Ask on WhatsApp/ })).toBeNull();
  });

  it("with a number, adds Ask on WhatsApp that opens wa.me in a new tab", () => {
    render(<HelpButton topic="createClub" whatsapp="0300-1234567" />);
    open("Create your club");
    const link = screen.getByRole("link", { name: /Ask on WhatsApp/ });
    expect(link.getAttribute("href")).toMatch(/^https:\/\/wa\.me\/923001234567\?text=/);
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("draws nothing for a topic it does not know", () => {
    const { container } = render(<HelpButton topic="nope" whatsapp="923001234567" />);
    expect(container.innerHTML).toBe("");
  });

  it("every topic has a title, two to four short steps and one Urdu line", () => {
    for (const [key, topic] of Object.entries(HELP_TOPICS)) {
      expect(topic.title, key).toBeTruthy();
      expect(topic.steps.length, key).toBeGreaterThanOrEqual(2);
      expect(topic.steps.length, key).toBeLessThanOrEqual(4);
      for (const step of topic.steps) expect(step.length, `${key}: ${step}`).toBeLessThanOrEqual(80);
      expect(topic.urdu, key).toMatch(/[\u0600-\u06FF]/);
    }
  });
});

describe("where the help sits", () => {
  it("a form page shows it beside its title", () => {
    render(<FormPage title="Create an organization" help={<HelpButton topic="createClub" whatsapp="" />}>body</FormPage>);
    const header = screen.getByRole("heading", { level: 1, name: "Create an organization" }).closest("header");
    expect(header.querySelector('[aria-label="Help: Create your club"]')).toBeTruthy();
  });

  it("the scoring bar has it next to the theme switch", () => {
    // A saved theme, so the bar does not ask matchMedia (jsdom has none).
    localStorage.setItem("theme", "light");
    render(<ScoringMobileBar view="score" onViewChange={() => {}} />);
    open("Score a ball");
    expect(screen.getByText(HELP_TOPICS.scoring.steps[3])).toBeTruthy();
  });
});
