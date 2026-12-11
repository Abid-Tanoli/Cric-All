// One frontend source of truth for organization types.
//
// The values and per-type fields mirror Backend/src/services/organizationService.js
// and docs/registration-redesign.md §2. Keeping labels, field metadata and badge
// copy here means the User forms, public pages and Admin queue cannot drift.

export const ORG_TYPES = Object.freeze([
  {
    value: "local_club",
    label: "Local club",
    labelUr: "مقامی کلب",
    icon: "bat",
    description: "A community or neighbourhood cricket club.",
    fields: [],
  },
  {
    value: "registered_club",
    label: "Registered club",
    labelUr: "رجسٹرڈ کلب",
    icon: "scroll",
    description: "A formally registered club. Registration details can be reviewed for a Verified badge.",
    fields: [
      { key: "registrationNumber", label: "Registration number", hint: "Shown to platform admins only." },
      { key: "registrationAuthority", label: "Registration authority" },
      { key: "affiliation", label: "Affiliation (optional)" },
      { key: "foundedYear", label: "Founded year", type: "number", min: 1800 },
    ],
    verificationEligible: true,
  },
  {
    value: "school",
    label: "School",
    labelUr: "اسکول",
    icon: "school",
    description: "A school cricket programme.",
    fields: [
      { key: "institutionName", label: "Institution name" },
      {
        key: "educationLevel",
        label: "Education level",
        type: "select",
        options: ["primary", "middle", "high"],
      },
      { key: "affiliationBoard", label: "Affiliation board" },
    ],
  },
  {
    value: "college",
    label: "College",
    labelUr: "کالج",
    icon: "graduation",
    description: "A college or intermediate college.",
    fields: [
      { key: "institutionName", label: "Institution name" },
      {
        key: "educationLevel",
        label: "Education level",
        type: "select",
        options: ["intermediate", "degree"],
      },
      { key: "affiliationUniversity", label: "Affiliating university" },
    ],
  },
  {
    value: "university",
    label: "University",
    labelUr: "یونیورسٹی",
    icon: "landmark",
    description: "A university or higher-education department.",
    fields: [
      { key: "institutionName", label: "Institution name" },
      { key: "department", label: "Department (optional)" },
      { key: "affiliationBody", label: "Affiliating body (optional)" },
    ],
  },
  {
    value: "company",
    label: "Industry / company",
    labelUr: "صنعت / کمپنی",
    icon: "building",
    description: "A corporate or industry team.",
    fields: [
      { key: "companyName", label: "Company name" },
      { key: "industrySector", label: "Industry sector" },
    ],
  },
  {
    value: "foundation",
    label: "Foundation / NGO",
    labelUr: "فاؤنڈیشن / این جی او",
    icon: "handshake",
    description: "A foundation, trust or non-governmental organisation.",
    fields: [
      { key: "foundationName", label: "Foundation name" },
      { key: "registrationNumber", label: "Registration number (optional)", hint: "Shown to platform admins only." },
      { key: "focusArea", label: "Focus area" },
    ],
  },
  {
    value: "other",
    label: "Other",
    labelUr: "دیگر",
    icon: "help",
    description: "Something else — tell us what it is.",
    fields: [{ key: "typeNote", label: "What kind of organization is it?", type: "textarea" }],
  },
]);

export const ORG_TYPE_VALUES = ORG_TYPES.map((type) => type.value);

const BY_VALUE = new Map(ORG_TYPES.map((type) => [type.value, type]));

/** Team sides. `1st XI` is also what a legacy team with no role reads as. */
export const TEAM_ROLES = Object.freeze(["1st XI", "2nd XI", "U19", "U16", "women", "other"]);

export function teamRoleLabel(value) {
  return TEAM_ROLES.includes(value) ? value : "1st XI";
}

const metaFor = (value) => BY_VALUE.get(value) || BY_VALUE.get("other");

/**
 * The six first-choice cards shown before a player/org form. Organization cards
 * carry the orgType they preselect; the institution card starts at `school` and
 * remains switchable in the organization form's type picker.
 */
export const REGISTRATION_BRANCHES = Object.freeze([
  { key: "player", label: "Player", labelUr: "کھلاڑی", icon: "bat", description: "Create a player profile and join teams or events.", orgType: null },
  { key: "local_club", label: "Local club", labelUr: "مقامی کلب", icon: metaFor("local_club").icon, description: "A community or neighbourhood cricket club.", orgType: "local_club" },
  { key: "registered_club", label: "Registered club", labelUr: "رجسٹرڈ کلب", icon: metaFor("registered_club").icon, description: "A formally registered club with reviewable details.", orgType: "registered_club" },
  { key: "institution", label: "School / College / University", labelUr: "اسکول / کالج / یونیورسٹی", icon: metaFor("school").icon, description: "An educational institution cricket programme.", orgType: "school" },
  { key: "company", label: "Industry / company", labelUr: "صنعت / کمپنی", icon: metaFor("company").icon, description: "A corporate or industry cricket team.", orgType: "company" },
  { key: "foundation", label: "Foundation / NGO", labelUr: "فاؤنڈیشن / این جی او", icon: metaFor("foundation").icon, description: "A foundation, trust or non-governmental organisation.", orgType: "foundation" },
]);

export function branchForOrgType(value) {
  const orgType = normalizeOrgType(value);
  return REGISTRATION_BRANCHES.find((branch) => branch.orgType === orgType) || null;
}

/** Legacy `type` slugs still written by older clients, mapped to the new enum. */
const LEGACY_TO_ORG_TYPE = Object.freeze({
  club: "local_club",
  local_club: "local_club",
  registered_club: "registered_club",
  school: "school",
  college: "college",
  university: "university",
  industry: "company",
  business: "company",
  corporate: "company",
  company: "company",
  ngo: "foundation",
  foundation: "foundation",
  other: "other",
});

export function normalizeOrgType(value) {
  const raw = String(value || "").trim().toLowerCase();
  return BY_VALUE.has(raw) ? raw : LEGACY_TO_ORG_TYPE[raw] || "other";
}

/** Resolves an orgType from an organization payload (new field wins). */
export function orgTypeOf(org) {
  if (!org) return "other";
  if (BY_VALUE.has(org.orgType)) return org.orgType;
  return normalizeOrgType(org.type);
}

export function orgTypeMeta(value) {
  // Callers pass either a raw enum/legacy slug or a whole organization object.
  // Resolving objects through orgTypeOf keeps `orgTypeLabel(org)` honest when a
  // legacy `type` and the new `orgType` disagree on the same payload.
  const resolved = value && typeof value === "object" ? orgTypeOf(value) : normalizeOrgType(value);
  return BY_VALUE.get(resolved) || BY_VALUE.get("other");
}

export function orgTypeLabel(value) {
  return orgTypeMeta(value).label;
}

/** Legacy slug written alongside orgType so older clients still understand it. */
const ORG_TYPE_TO_LEGACY = Object.freeze({
  local_club: "club",
  registered_club: "club",
  school: "school",
  college: "college",
  university: "university",
  company: "business",
  foundation: "ngo",
  other: "other",
});

export function legacyTypeForOrgType(value) {
  return ORG_TYPE_TO_LEGACY[normalizeOrgType(value)] || "other";
}

export function orgTypeIcon(value) {
  return orgTypeMeta(value).icon;
}

export function fieldsForOrgType(value) {
  return orgTypeMeta(value).fields || [];
}

/** Empty details object for the selected type. */
export function emptyTypeDetails(value) {
  return fieldsForOrgType(value).reduce((acc, field) => {
    acc[field.key] = "";
    return acc;
  }, {});
}

/** Drops fields belonging to a different type and trims what the API will store. */
export function serializeTypeDetails(value, details = {}) {
  const fields = fieldsForOrgType(value);
  const out = {};
  for (const field of fields) {
    const raw = details?.[field.key];
    if (raw === undefined || raw === null) continue;
    const text = String(raw).trim();
    if (text) out[field.key] = field.type === "number" ? Number(text) : text;
  }
  return out;
}

/** Badge copy shared by org settings, team cards and the Admin queue. */
export const VERIFICATION_BADGES = Object.freeze({
  verified: { label: "Verified", className: "border-success/40 bg-success/5 text-success" },
  pending: { label: "Pending review", className: "border-warning/40 bg-warning-soft text-warning" },
  rejected: { label: "Not verified", className: "border-destructive/40 bg-destructive/10 text-destructive" },
  unverified: { label: "Unverified", className: "border-border bg-background text-muted-foreground" },
});

export function verificationBadge(status) {
  const key = String(status || "unverified").toLowerCase();
  return VERIFICATION_BADGES[key] || VERIFICATION_BADGES.unverified;
}

export default {
  ORG_TYPES,
  ORG_TYPE_VALUES,
  TEAM_ROLES,
  teamRoleLabel,
  REGISTRATION_BRANCHES,
  branchForOrgType,
  normalizeOrgType,
  orgTypeOf,
  orgTypeMeta,
  orgTypeLabel,
  legacyTypeForOrgType,
  orgTypeIcon,
  fieldsForOrgType,
  emptyTypeDetails,
  serializeTypeDetails,
  VERIFICATION_BADGES,
  verificationBadge,
};
