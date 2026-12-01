import React, { useMemo, useState } from "react";
import { applyOrgTournamentFixtures, previewOrgTournamentFixtures } from "../../services/organizationApi";
import { competitionErrorMessage, idOf } from "../../lib/orgCompetitions";
import { WIZARD_FORMATS, defaultFormatFor, estimateFixtures, teamCountProblem } from "../../lib/fixtureWizard";
import { formatDateTime } from "../../lib/orgUi";
import { Field, card, eyebrow, input, primaryButton, secondaryButton, sectionTitle } from "./orgStyles";

const teamName = (team) => team?.name || team?.shortName || "Team";

function Urdu({ children }) {
  return (
    <p lang="ur" dir="rtl" className="mt-1 text-sm leading-relaxed text-cric-muted">
      {children}
    </p>
  );
}

function Step({ number, title, urdu, children }) {
  return (
    <section className="border-t border-cric-border pt-4 first:border-t-0 first:pt-0" aria-labelledby={`wizard-step-${number}`}>
      <h4 id={`wizard-step-${number}`} className="text-base font-bold text-cric-text">
        {number}. {title}
      </h4>
      {urdu ? <Urdu>{urdu}</Urdu> : null}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function slotText(match, byId) {
  if (match.bye) return `${teamName(byId.get(idOf(match.team1)))} has a bye`;
  if (match.team1 && match.team2) return `${teamName(byId.get(idOf(match.team1)))} v ${teamName(byId.get(idOf(match.team2)))}`;
  if (match.seeds?.length) return match.seeds.join(" v ");
  return match.label || "To be decided";
}

/**
 * Create fixtures for any common format: pick a format card, pick teams, set
 * the options (with defaults), read the rules in plain words, check the
 * generated fixture list, then confirm. Nothing is saved before Confirm.
 */
export default function FixtureWizard({ orgId, tournamentId, detail, onSaved, onError }) {
  const teams = useMemo(() => detail?.teams || [], [detail]);
  const byId = useMemo(() => new Map(teams.map((t) => [idOf(t), t])), [teams]);
  const [picked, setPicked] = useState(() => teams.map(idOf));
  const [format, setFormat] = useState(() => defaultFormatFor(detail?.organizationRef, teams.length));
  const [opts, setOpts] = useState({
    legs: 1,
    bestOf: 3,
    playoffs: "none",
    seeding: "seeded",
    thirdPlace: false,
    groupCount: 2,
    qualifiersPerGroup: 2,
    reserveDay: false,
    startAt: "",
    gapHours: 2,
    venue: "",
  });
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);

  const set = (key, value) => {
    setOpts((prev) => ({ ...prev, [key]: value }));
    setPreview(null);
  };
  const pickFormat = (value) => {
    setFormat(value);
    setPreview(null);
  };
  const toggleTeam = (id) => {
    setPicked((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    setPreview(null);
  };

  const estimate = estimateFixtures(format, picked.length, opts);
  const problem = teamCountProblem(format, picked.length);

  const payload = () => ({
    format,
    teamIds: picked,
    legs: opts.legs,
    bestOf: opts.bestOf,
    playoffs: opts.playoffs,
    withFinal: opts.playoffs === "final",
    seeding: opts.seeding,
    thirdPlace: opts.thirdPlace,
    groupCount: format === "group" && !(detail?.groups || []).length ? opts.groupCount : undefined,
    qualifiersPerGroup: format === "group" ? opts.qualifiersPerGroup : undefined,
    reserveDay: opts.reserveDay,
    startAt: opts.startAt,
    gapHours: Number(opts.gapHours) || 2,
    venue: opts.venue,
    // The random draw shown in the preview is the one that gets created.
    drawSeed: preview?.drawSeed,
  });

  const runPreview = async () => {
    setBusy(true);
    onError("");
    try {
      const response = await previewOrgTournamentFixtures(orgId, tournamentId, payload());
      setPreview(response?.preview || null);
    } catch (error) {
      onError(competitionErrorMessage(error, "Could not preview the fixtures."));
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    setBusy(true);
    onError("");
    try {
      const response = await applyOrgTournamentFixtures(orgId, tournamentId, payload());
      setPreview(null);
      onSaved(response?.message || "Fixtures created.");
    } catch (error) {
      onError(competitionErrorMessage(error, "Could not create the fixtures."));
    } finally {
      setBusy(false);
    }
  };

  const created = (preview?.matches || []).filter((m) => !m.isTbd && !m.bye).length;
  const later = (preview?.matches || []).filter((m) => m.isTbd && !m.bye).length;

  return (
    <div className={card}>
      <p className={eyebrow}>Create fixtures</p>
      <h3 className={`${sectionTitle} mt-1`}>Tournament format</h3>
      <div className="mt-4 space-y-5">
        <Step number={1} title="Pick a format" urdu="میچ یا ٹورنامنٹ کی قسم چنیں">
          <div role="radiogroup" aria-label="Format" className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {WIZARD_FORMATS.map((f) => {
              const selected = f.value === format;
              const est = estimateFixtures(f.value, picked.length, opts);
              return (
                <button
                  key={f.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => pickFormat(f.value)}
                  className={`min-h-[44px] rounded-xl border p-3 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-cric-accent ${
                    selected ? "border-cric-accent bg-cric-accent/10" : "border-cric-border bg-cric-card hover:border-cric-accent/60"
                  }`}
                >
                  <span className="block text-base font-bold text-cric-text">{f.label}</span>
                  <span className="mt-0.5 block text-sm text-cric-muted">{f.explain}</span>
                  <span lang="ur" dir="rtl" className="mt-1 block text-sm text-cric-muted">
                    {f.urdu}
                  </span>
                  <span className="mt-2 block text-xs font-bold text-cric-text">
                    {picked.length} teams → {est.matches} matches, {est.rounds} rounds
                  </span>
                </button>
              );
            })}
          </div>
        </Step>

        <Step number={2} title={`Teams (${picked.length} of ${teams.length})`} urdu="کھیلنے والی ٹیمیں چنیں۔ اوپر والی ٹیم پہلی سیڈ ہے">
          {teams.length === 0 ? (
            <p className="text-sm text-cric-muted">Add teams in the Teams tab first.</p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {teams.map((team) => {
                const id = idOf(team);
                const seed = picked.indexOf(id);
                return (
                  <li key={id}>
                    <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border border-cric-border px-3">
                      <input type="checkbox" checked={seed >= 0} onChange={() => toggleTeam(id)} className="h-5 w-5" />
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold">{teamName(team)}</span>
                      {seed >= 0 ? <span className="text-xs font-bold text-cric-muted">Seed {seed + 1}</span> : null}
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
          {problem ? <p className="mt-2 text-sm font-semibold text-red-600">{problem}</p> : null}
        </Step>

        <Step number={3} title="Rules and schedule" urdu="قواعد اور شیڈول، پہلے سے بہتر انتخاب موجود ہے">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {format === "series" ? (
              <div>
                <Field label="Number of matches (best of)">
                  <select value={opts.bestOf} onChange={(e) => set("bestOf", Number(e.target.value))} className={input}>
                    {[1, 3, 5, 7].map((n) => (
                      <option key={n} value={n}>
                        Best of {n}
                      </option>
                    ))}
                  </select>
                </Field>
                <Urdu>کتنے میچ کھیلے جائیں گے</Urdu>
              </div>
            ) : null}
            {format === "round-robin" || format === "group" ? (
              <div>
                <Field label="Rounds">
                  <select value={opts.legs} onChange={(e) => set("legs", Number(e.target.value))} className={input}>
                    <option value={1}>Single round (each pair once)</option>
                    <option value={2}>Double round (home and away)</option>
                  </select>
                </Field>
                <Urdu>ہر جوڑی ایک بار یا دو بار کھیلے</Urdu>
              </div>
            ) : null}
            {format === "round-robin" ? (
              <div>
                <Field label="After the league">
                  <select value={opts.playoffs} onChange={(e) => set("playoffs", e.target.value)} className={input}>
                    <option value="none">No playoffs (table decides)</option>
                    <option value="final">Final: 1st v 2nd</option>
                    <option value="top4">Semi-finals (1v4, 2v3) and final</option>
                  </select>
                </Field>
                <Urdu>لیگ کے بعد فائنل یا سیمی فائنل</Urdu>
              </div>
            ) : null}
            {format === "group" ? (
              <>
                {(detail?.groups || []).length ? (
                  <p className="text-sm text-cric-muted sm:col-span-2">Using the {detail.groups.length} groups set in the Groups tab.</p>
                ) : (
                  <div>
                    <Field label="Number of groups">
                      <select value={opts.groupCount} onChange={(e) => set("groupCount", Number(e.target.value))} className={input}>
                        {[1, 2, 4].map((n) => (
                          <option key={n} value={n}>
                            {n} group{n > 1 ? "s" : ""}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Urdu>ٹیمیں خود بخود گروپوں میں بانٹی جائیں گی</Urdu>
                  </div>
                )}
                <div>
                  <Field label="Teams that qualify from each group">
                    <select value={opts.qualifiersPerGroup} onChange={(e) => set("qualifiersPerGroup", Number(e.target.value))} className={input}>
                      {[1, 2, 4].map((n) => (
                        <option key={n} value={n}>
                          Top {n}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Urdu>ہر گروپ سے اگلے مرحلے میں جانے والی ٹیمیں</Urdu>
                </div>
              </>
            ) : null}
            {format === "knockout" ? (
              <div>
                <Field label="Draw">
                  <select value={opts.seeding} onChange={(e) => set("seeding", e.target.value)} className={input}>
                    <option value="seeded">Seeded (team order above)</option>
                    <option value="random">Random draw</option>
                  </select>
                </Field>
                <Urdu>ترتیب کے مطابق یا قرعہ اندازی</Urdu>
              </div>
            ) : null}
            {format === "knockout" || format === "group" ? (
              <label className="flex min-h-[44px] items-center gap-3 text-sm font-semibold">
                <input type="checkbox" checked={opts.thirdPlace} onChange={(e) => set("thirdPlace", e.target.checked)} className="h-5 w-5" />
                <span>
                  Third-place match
                  <span lang="ur" dir="rtl" className="block text-sm font-normal text-cric-muted">
                    تیسری پوزیشن کا میچ
                  </span>
                </span>
              </label>
            ) : null}
            {format !== "single" && format !== "series" ? (
              <label className="flex min-h-[44px] items-center gap-3 text-sm font-semibold">
                <input type="checkbox" checked={opts.reserveDay} onChange={(e) => set("reserveDay", e.target.checked)} className="h-5 w-5" />
                <span>
                  Reserve day for knockout matches
                  <span lang="ur" dir="rtl" className="block text-sm font-normal text-cric-muted">
                    بارش کی صورت میں اگلا دن
                  </span>
                </span>
              </label>
            ) : null}
            <div>
              <Field label="First match starts">
                <input type="datetime-local" value={opts.startAt} onChange={(e) => set("startAt", e.target.value)} className={input} />
              </Field>
              <Urdu>پہلے میچ کا وقت</Urdu>
            </div>
            <div>
              <Field label="Hours between matches">
                <input type="number" min={1} value={opts.gapHours} onChange={(e) => set("gapHours", e.target.value)} className={input} />
              </Field>
              <Urdu>دو میچوں کے درمیان گھنٹے</Urdu>
            </div>
            <div>
              <Field label="Venue">
                <input value={opts.venue} onChange={(e) => set("venue", e.target.value)} className={input} maxLength={200} />
              </Field>
              <Urdu>میدان کا نام</Urdu>
            </div>
          </div>
        </Step>

        <Step number={4} title="Check the fixtures" urdu="محفوظ کرنے سے پہلے میچوں کی فہرست دیکھیں">
          <p className="text-sm font-semibold text-cric-text">
            {picked.length} teams → {estimate.matches} matches, {estimate.rounds} rounds
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={runPreview} disabled={busy || Boolean(problem)} className={secondaryButton}>
              {busy && !preview ? "Working…" : "Show fixtures"}
            </button>
            <button type="button" onClick={confirm} disabled={busy || !preview || Boolean(problem)} className={primaryButton}>
              Confirm and create
            </button>
          </div>

          {preview ? (
            <div className="mt-4 space-y-3">
              {preview.rulesText?.length ? (
                <ul className="list-disc space-y-1 pl-5 text-sm text-cric-text">
                  {preview.rulesText.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                  {preview.format === "series" && preview.bestOf > 1 ? (
                    <li>The series is decided once a team reaches {preview.decidesAfter} wins; any match left is a dead rubber.</li>
                  ) : null}
                </ul>
              ) : null}
              {preview.warnings?.length ? (
                <p role="alert" className="text-sm font-semibold text-red-600">
                  {preview.warnings.join(" ")}
                </p>
              ) : null}
              <p className="text-sm text-cric-muted">
                {created} match{created === 1 ? "" : "es"} will be created now
                {later ? `; ${later} later, once their teams are known (create them from this tab)` : ""}.
              </p>
              <ol className="divide-y divide-cric-border rounded-xl border border-cric-border">
                {preview.matches.map((match) => (
                  <li key={match.matchNumber} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-3 py-2 text-sm">
                    <span className="min-w-0">
                      <span className="mr-2 font-bold text-cric-muted">
                        {match.stageLabel || (match.group ? `${match.group} · R${match.round}` : `R${match.round}`)}
                      </span>
                      <span className={match.isTbd ? "text-cric-muted" : "font-semibold"}>{slotText(match, byId)}</span>
                    </span>
                    {match.startAt && !match.bye ? <span className="text-xs text-cric-muted">{formatDateTime(match.startAt)}</span> : null}
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
        </Step>
      </div>
    </div>
  );
}
