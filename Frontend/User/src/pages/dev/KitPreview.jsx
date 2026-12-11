import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Label, NativeSelect, Textarea, UrduHint } from "@shared/ui/shadcn";
import {
  Callout,
  DetailLayout,
  DetailTabs,
  EmptyState,
  EntityCard,
  EntityHeader,
  ErrorState,
  FormPage,
  FormSection,
  MatchRow,
  PageHeader,
  ResponsiveFilters,
  SectionHeader,
  Segmented,
  StatGrid,
  StatTile,
} from "@shared/ui/patterns";
import { FilterSelect } from "../../components/FilterBar";

// Dev-only (route /_kit, not in builds): every page pattern with sample data,
// to check at 360, 768 and 1280 in light and dark before a page uses it.
// docs/brand/07-DESIGN-ARCHITECTURE.md §5.

const LEVELS = [
  { value: "", label: "All levels" },
  { value: "club", label: "Club" },
  { value: "school", label: "School" },
];
const AGES = [
  { value: "", label: "All ages" },
  { value: "u19", label: "Under 19" },
];

function Section({ title, children }) {
  return (
    <section className="flex flex-col gap-3">
      <SectionHeader title={title} />
      {children}
    </section>
  );
}

export default function KitPreview() {
  const [status, setStatus] = useState("all");
  const [level, setLevel] = useState("club");
  const [age, setAge] = useState("");
  const [tab, setTab] = useState("about");
  const toggleTheme = () => document.documentElement.classList.toggle("dark");

  return (
    <div className="page-container flex flex-col gap-8 pb-12">
      <PageHeader
        title="Kit preview"
        description="Every page pattern, as pages should use them."
        breadcrumbs={[<Link key="home" to="/" className="text-link hover:underline">Home</Link>, "Kit preview"]}
        action={<Button variant="outline" onClick={toggleTheme}>Switch theme</Button>}
      />

      <Section title="Filters">
        <ResponsiveFilters
          activeCount={[level, age].filter(Boolean).length}
          onClear={() => { setLevel(""); setAge(""); }}
          search={<Input type="search" aria-label="Search teams" placeholder="Search teams" />}
        >
          <FilterSelect label="Level" value={level} options={LEVELS} onChange={setLevel} />
          <FilterSelect label="Age" value={age} options={AGES} onChange={setAge} />
        </ResponsiveFilters>
        <Segmented
          label="Match status"
          value={status}
          onChange={setStatus}
          options={[
            { value: "all", label: "All" },
            { value: "live", label: "Live", count: 1 },
            { value: "upcoming", label: "Upcoming" },
            { value: "results", label: "Results" },
          ]}
        />
      </Section>

      <Section title="Match rows">
        <ul className="grid gap-3 md:grid-cols-2">
          <li>
            <MatchRow
              as={Link}
              to="/_kit"
              status="live"
              meta="All Baldia T20 · Tahirabad Ground"
              teams={[{ name: "Young Star", score: "30/0", overs: "2.0" }, { name: "Sky Sports" }]}
            />
          </li>
          <li>
            <MatchRow
              status="result"
              meta="All Baldia T20"
              result="Sky Sports won by 9 wickets (14 balls remaining)"
              teams={[
                { name: "Young Star", score: "292/7", overs: "20.0", won: false },
                { name: "Sky Sports", score: "293/1", overs: "17.4", won: true },
              ]}
            />
          </li>
          <li>
            <MatchRow
              status="upcoming"
              meta="Orangi Cup"
              startLabel="Sat 13 Dec, 2:00 pm"
              teams={[{ name: "Orangi United" }, { name: "Khan Associates" }]}
            />
          </li>
        </ul>
      </Section>

      <Section title="Detail page header and stats">
        <EntityHeader
          name="Baldia Zalmi"
          titleAs="h2"
          kicker="Team"
          colour="#0a7d3c"
          meta={["1st XI", { label: "Local club", icon: "bat" }, "Pakistan"]}
          actions={<Button variant="outline">Share</Button>}
        />
        <StatGrid label="Team stats">
          <StatTile label="Players" value={15} />
          <StatTile label="Played" value={2} />
          <StatTile label="Won" value={1} />
          <StatTile label="Net run rate" value="2.80" hint="After 2 matches" />
        </StatGrid>
        <DetailTabs
          label="Team sections"
          sticky={false}
          value={tab}
          onValueChange={setTab}
          tabs={[
            { value: "about", label: "About" },
            { value: "squad", label: "Squad" },
            { value: "matches", label: "Matches" },
            { value: "stats", label: "Stats" },
            { value: "branches", label: "Branches" },
            { value: "posts", label: "Posts" },
          ]}
        >
          <DetailLayout
            railLabel="Top performers"
            rail={<Callout tone="neutral" title="Rail at 1280+">Below the main column on smaller screens.</Callout>}
          >
            <EmptyState icon="calendar" title={`The ${tab} tab`} description="Three tabs on a phone, five on a tablet, the rest under More." />
          </DetailLayout>
        </DetailTabs>
      </Section>

      <Section title="Entity cards">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {["Baldia Zalmi", "Family Stallions", "Ittehad Sports"].map((name, index) => (
            <li key={name}>
              <EntityCard
                as={Link}
                to="/_kit"
                title={name}
                subtitle="Local club · 1st XI"
                colour={index === 0 ? "#0a7d3c" : undefined}
                meta={["Club"]}
                footer="15 players"
              />
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Callouts and states">
        <Callout icon="award" title="Player of the Match">Raheel, 81 off 27</Callout>
        <Callout icon="warning" tone="warning" title="Rain delay">Play resumes at 4:30 pm.</Callout>
        <div className="grid gap-3 md:grid-cols-2">
          <EmptyState icon="calendar" title="No matches yet" description="Matches appear here once a club adds them." action={<Button asChild variant="outline"><Link to="/tournaments">Browse tournaments</Link></Button>} />
          <ErrorState onRetry={() => {}} />
        </div>
      </Section>

      <Section title="Form page (template E)">
        <div className="rounded-xl border border-dashed border-border p-4">
          <FormPage
            titleAs="h3"
            title="Create a team"
            description="One column, at most 640px wide. The Submit bar sticks to the bottom."
            onSubmit={(event) => event.preventDefault()}
            actions={
              <>
                <Button type="button" variant="outline">Cancel</Button>
                <Button type="submit">Create team</Button>
              </>
            }
          >
            <FormSection id="kit-team" title="Details" description="The name players and scorers will see.">
              <div className="flex flex-col gap-2">
                <Label htmlFor="kit-team-name">Team name</Label>
                <Input id="kit-team-name" placeholder="Karachi Falcons" />
                <UrduHint>Team ka naam likhein</UrduHint>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="kit-team-role">Team</Label>
                <NativeSelect id="kit-team-role" defaultValue="first">
                  <option value="first">First XI</option>
                  <option value="u19">Under 19</option>
                </NativeSelect>
              </div>
            </FormSection>
            <FormSection id="kit-team-about" title="About">
              <div className="flex flex-col gap-2">
                <Label htmlFor="kit-team-about-text">Short description</Label>
                <Textarea id="kit-team-about-text" rows={3} />
              </div>
            </FormSection>
          </FormPage>
        </div>
      </Section>

      <Section title="Kit primitives">
        <div className="flex flex-wrap gap-2">
          <Badge variant="live">Live</Badge>
          <Badge variant="success">Completed</Badge>
          <Badge variant="neutral">T20</Badge>
          <Badge variant="warning">Check first</Badge>
          <Badge>New</Badge>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button>Score your match free</Button>
          <Button variant="outline">Share</Button>
          <Button variant="ghost">Cancel</Button>
          <Button variant="destructive">End innings</Button>
        </div>
        <Card>
          <CardHeader>
            <CardTitle className="font-display text-title-card">A plain card</CardTitle>
          </CardHeader>
          <CardContent>Border, no shadow, rounded-xl.</CardContent>
        </Card>
      </Section>
    </div>
  );
}
