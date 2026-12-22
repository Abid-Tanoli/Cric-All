import React, { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  createOrganization,
  createOrgTeam,
  listMyOrganizations,
  requestOrganizationVerification,
} from "../../services/organizationApi";
import { getStoredUser, notifyMembershipChanged, updateStoredUser } from "../auth/auth";
import LocationSelect from "../../../../Shared/components/LocationSelect.jsx";
import RegistrationBranch from "../../components/RegistrationBranch";
import {
  emptyTypeDetails,
  legacyTypeForOrgType,
  ORG_TYPE_VALUES,
  serializeTypeDetails,
  teamRoleLabel,
} from "../../../../Shared/orgTypes.js";
import { OrgTypeDetails, OrgTypePicker } from "./OrgTypeFields";
import { fieldError, orgFormErrors } from "./orgFormErrors";
import { Banner, Field } from "./orgStyles";
import { Button, Input, NativeSelect, Textarea } from "@shared/ui/shadcn";
import { FormPage, FormSection, HelpButton } from "@shared/ui/patterns";
import { Icon } from "@shared/ui/icons";

const emptyForm = {
  name: "",
  shortName: "",
  type: "other",
  orgType: "local_club",
  typeDetails: emptyTypeDetails("local_club"),
  requestVerification: false,
  createDefaultTeam: true,
  description: "",
  website: "",
  location: { city: "", area: "", address: "", country: "" },
  locationRefs: { countryId: null, provinceId: null, districtId: null, cityId: null, townId: null },
  locationLabels: { country: "", province: "", district: "", city: "", town: "" },
  contact: { phone: "", email: "" },
  socialLinks: [["", ""]],
  privacy: { contactInfo: "public", socialLinks: "public", location: "public" },
};

// Refusals a signed-in person can still meet here, in plain words. Any other
// error keeps the server's own message.
const CREATE_ERROR_MESSAGES = {
  EMAIL_NOT_VERIFIED:
    "Verify your email first, then create your club. Tap Verify email in the banner at the top and enter the 6-digit code.",
  ACCOUNT_SUSPENDED: "This account is suspended, so it cannot create a club. Please contact the CricAll admin.",
  ORG_ADMIN_REQUIRED:
    "This account cannot create a club yet. Sign out, sign in again and retry. If it still fails, ask the CricAll admin to create the club and hand it over to you.",
};

function createErrorMessage(error) {
  const code = error?.code || error?.response?.data?.code;
  return CREATE_ERROR_MESSAGES[code] || error?.message || "Could not create the organization";
}

export default function CreateOrganization() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const storedUser = getStoredUser();
  const requestedType = searchParams.get("orgType");
  const orgTypeFromUrl = ORG_TYPE_VALUES.includes(requestedType) ? requestedType : "";
  // Sign-up sends the club name it collected, so it is not typed twice.
  const nameFromUrl = (searchParams.get("name") || "").trim().slice(0, 150);

  const [form, setForm] = useState(() => ({
    ...emptyForm,
    name: nameFromUrl,
    orgType: orgTypeFromUrl || emptyForm.orgType,
    type: legacyTypeForOrgType(orgTypeFromUrl || emptyForm.orgType),
    typeDetails: emptyTypeDetails(orgTypeFromUrl || emptyForm.orgType),
  }));
  const [parents, setParents] = useState([]);
  const [parent, setParent] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [created, setCreated] = useState(null);
  const [retryBusy, setRetryBusy] = useState(false);
  const [retryError, setRetryError] = useState("");

  useEffect(() => {
    listMyOrganizations()
      .then((res) => {
        const manageable = (Array.isArray(res) ? res : []).filter(
          (org) => (org.myRoles || []).includes("owner") || (org.myRoles || []).includes("admin")
        );
        setParents(manageable);
      })
      .catch(() => setParents([]));
  }, []);

  const setTop = (key) => (event) => setForm((f) => ({ ...f, [key]: event.target.value }));
  const chooseType = (orgType) =>
    setForm((f) => ({
      ...f,
      orgType,
      type: legacyTypeForOrgType(orgType),
      typeDetails: emptyTypeDetails(orgType),
      requestVerification: false,
    }));
  const chooseBranch = (branch) => {
    if (!branch.orgType) {
      navigate("/register?mode=register&branch=player", { replace: true });
      return;
    }
    setSearchParams({ orgType: branch.orgType }, { replace: true });
    chooseType(branch.orgType);
  };
  const setDetail = (key, value) =>
    setForm((f) => ({ ...f, typeDetails: { ...f.typeDetails, [key]: value } }));
  const setNested = (group, key) => (event) =>
    setForm((f) => ({ ...f, [group]: { ...f[group], [key]: event.target.value } }));

  const setSocial = (index, position, value) =>
    setForm((f) => {
      const next = f.socialLinks.map((pair) => [...pair]);
      next[index][position] = value;
      return { ...f, socialLinks: next };
    });

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setErr("");
    setFieldErrors({});
    try {
      const socialLinks = {};
      for (const [key, value] of form.socialLinks) {
        const cleanKey = key.trim().toLowerCase();
        const cleanValue = value.trim();
        if (cleanKey && cleanValue) socialLinks[cleanKey] = cleanValue;
      }

      const payload = {
        name: form.name.trim(),
        shortName: form.shortName.trim(),
        type: form.type,
        orgType: form.orgType,
        createDefaultTeam: form.createDefaultTeam,
        typeDetails: serializeTypeDetails(form.orgType, form.typeDetails),
        description: form.description.trim(),
        website: form.website.trim(),
        location: {
          city: form.location.city.trim(),
          area: form.location.area.trim(),
          address: form.location.address.trim(),
          country: form.location.country.trim(),
        },
        contact: { phone: form.contact.phone.trim(), email: form.contact.email.trim() },
        socialLinks,
        privacy: { ...form.privacy },
        locationRefs: form.locationRefs,
        locationLabels: form.locationLabels,
      };
      if (parent) payload.parent = parent;

      const res = await createOrganization(payload);
      // A "Player" or Google account becomes a club admin with its first club;
      // keep the cached session in step so the header shows the club tools.
      if (res.accountType && res.accountType !== storedUser?.accountType) {
        updateStoredUser({ accountType: res.accountType });
      }
      if (form.requestVerification && payload.typeDetails.registrationNumber) {
        await requestOrganizationVerification(res.organization._id);
      }
      // This account now belongs to an organization. The header caches that
      // fact per signed-in session, so it has to be told before we navigate.
      notifyMembershipChanged();
      setCreated({
        organization: res.organization,
        team: res.defaultTeam || null,
        failure: res.defaultTeamError || "",
        teamName: form.name.trim() || res.organization.name,
      });
    } catch (error) {
      setErr(createErrorMessage(error));
      setFieldErrors(orgFormErrors(error));
    } finally {
      setBusy(false);
    }
  };

  const retryTeam = async () => {
    if (!created) return;
    setRetryBusy(true);
    setRetryError("");
    try {
      const result = await createOrgTeam(created.organization._id, {
        name: created.teamName,
        teamRole: "1st XI",
      });
      const team = result?.team || result;
      setCreated((current) => ({ ...current, team, failure: "" }));
    } catch (error) {
      setRetryError(error.message || "Could not create the team");
    } finally {
      setRetryBusy(false);
    }
  };

  if (!storedUser) return null;

  if (!orgTypeFromUrl) {
    return (
      <div className="page-container pb-8 text-foreground">
        <FormPage
          title="Create an organization"
          description="Pick what you are registering. You can add teams and players next."
          help={<HelpButton topic="createClub" />}
        >
          <RegistrationBranch onSelect={chooseBranch} />
        </FormPage>
      </div>
    );
  }

  if (created) {
    const orgId = created.organization._id;
    // "What next" card after a save (§6 owner flow): one main step, two others.
    return (
      <div className="page-container pb-8 text-foreground">
        <FormPage
          title="Organization created"
          description={
            <>
              <span className="font-semibold text-foreground">{created.organization.name}</span> is ready. You are its owner.
            </>
          }
          actions={
            <>
              <Button asChild variant="outline"><Link to={`/organization?org=${orgId}`}>
                Go to organization
              </Link></Button>
              <Button variant="outline"
                type="button"
                onClick={() => navigate(`/organization?org=${orgId}&tab=teams`)}
              >
                Add another team
              </Button>
              <Button
                type="button"
                onClick={() => navigate(`/organization?org=${orgId}&tab=players`)}
              >
                Add players
              </Button>
            </>
          }
        >
          {created.team ? (
            <p className="rounded-xl border border-success/40 bg-success/5 p-3 font-semibold text-success">
              First team “{created.team.name}” ({teamRoleLabel(created.team.teamRole)}) is ready.
            </p>
          ) : (
            <div className="rounded-xl border border-warning/40 bg-warning-soft p-3 text-warning-soft-foreground">
              <p className="font-semibold">
                {created.failure || "Default team was not created"}
              </p>
              <Button variant="outline" size="sm" className="mt-3"
                type="button"
                onClick={retryTeam}
                disabled={retryBusy}
              >
                {retryBusy ? "Creating…" : "Create team now"}
              </Button>
              {retryError ? <p className="mt-2 text-sm font-semibold text-destructive">{retryError}</p> : null}
            </div>
          )}
        </FormPage>
      </div>
    );
  }

  const locationError =
    fieldError(fieldErrors, "locationRefs") ||
    fieldError(fieldErrors, "locationLabels") ||
    fieldError(fieldErrors, "location");
  const typeDetailsError = fieldError(fieldErrors, "typeDetails");
  const socialLinksError = fieldError(fieldErrors, "socialLinks");

  return (
    <div className="page-container pb-8 text-foreground">
      <FormPage
        title="Create an organization"
        description="No admin approval needed: you become its owner and can invite members and create teams straight away."
        help={<HelpButton topic="createClub" />}
        onSubmit={submit}
        actions={
          <>
            <Button asChild variant="outline"><Link to="/organization">
              Cancel
            </Link></Button>
            <Button type="submit" disabled={busy || form.name.trim().length < 2}>
              {busy ? "Creating…" : "Create organization"}
            </Button>
          </>
        }
      >
        {err ? <Banner kind="error">{err}</Banner> : null}

        <FormSection id="org-details" title="Details">
          <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
            <Field label="Name *" error={fieldError(fieldErrors, "name")}>
              <Input
                value={form.name}
                onChange={setTop("name")}
                placeholder="e.g. Crescent Public School Cricket Club"
                required
                minLength={2}
                maxLength={150}
              />
            </Field>
            <Field label="Short name" error={fieldError(fieldErrors, "shortName")}>
              <Input value={form.shortName} onChange={setTop("shortName")} maxLength={20} />
            </Field>
          </div>

          <div className="rounded-xl border border-border bg-background p-4">
            <p className="font-semibold text-foreground">
              A first team will be created automatically
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              “{form.name.trim() || "Your organization"}” · 1st XI · your account becomes its manager.
            </p>
            <label className="mt-3 flex items-start gap-3 text-sm font-semibold text-foreground">
              <input
                type="checkbox"
                checked={form.createDefaultTeam}
                onChange={(event) => setForm((f) => ({ ...f, createDefaultTeam: event.target.checked }))}
                className="mt-0.5 h-4 w-4 accent-link"
              />
              <span>Create the first team automatically (recommended)</span>
            </label>
          </div>

          <OrgTypePicker value={form.orgType} onChange={chooseType} />

          <div>
            <OrgTypeDetails orgType={form.orgType} value={form.typeDetails} onChange={setDetail} />
            {typeDetailsError ? (
              <p role="alert" className="mt-1 text-sm font-bold text-destructive">
                {typeDetailsError}
              </p>
            ) : null}
          </div>

          {form.orgType === "registered_club" ? (
            <label className="flex items-start gap-3 rounded-xl border border-border bg-background p-3 text-sm font-semibold text-foreground">
              <input
                type="checkbox"
                checked={form.requestVerification}
                onChange={(event) => setForm((f) => ({ ...f, requestVerification: event.target.checked }))}
                className="mt-1 h-4 w-4 accent-link"
              />
              <span>
                Request verification after saving
                <span className="mt-1 block text-sm font-normal text-muted-foreground">
                  A platform admin reviews the registration number. Nothing is shown publicly except the badge.
                </span>
              </span>
            </label>
          ) : null}

          <div className="grid gap-4">
            <Field label="Website" error={fieldError(fieldErrors, "website")}>
              <Input value={form.website} onChange={setTop("website")} placeholder="https://…" />
            </Field>
            <Field label="Sub-organization of" hint={parents.length === 0 ? "You manage no parent org yet." : undefined}>
              <NativeSelect value={parent} onChange={(e) => setParent(e.target.value)}>
                <option value="">— None (top level) —</option>
                {parents.map((org) => (
                  <option key={org._id} value={org._id}>
                    {org.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </div>

          <div>
            <Field label="About" error={fieldError(fieldErrors, "description")}>
              <Textarea
                value={form.description}
                onChange={setTop("description")}
                rows={4}
                maxLength={2000}
                placeholder="What this organization does, who it serves, how to reach it."
              />
            </Field>
          </div>
        </FormSection>

        <FormSection id="org-location" title="Location and contact">
          <div>
            <LocationSelect
              compact
              value={form.locationRefs}
              labels={form.locationLabels}
              legacyHint={[form.location.city, form.location.country].filter(Boolean).join(", ")}
              error={locationError}
              onChange={(refs, labels) =>
                setForm((f) => ({ ...f, locationRefs: refs, locationLabels: labels }))
              }
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Area / neighbourhood (optional)" error={fieldError(fieldErrors, "location.area")}>
              <Input value={form.location.area} onChange={setNested("location", "area")} />
            </Field>
            <Field label="Contact phone" error={fieldError(fieldErrors, "contact.phone")}>
              <Input value={form.contact.phone} onChange={setNested("contact", "phone")} />
            </Field>
          </div>
          <div>
            <Field label="Public contact email" error={fieldError(fieldErrors, "contact.email")}>
              <Input
                type="email"
                value={form.contact.email}
                onChange={setNested("contact", "email")}
              />
            </Field>
          </div>
        </FormSection>

        <FormSection id="org-social" title="Social links" description="Optional. You can add more later.">
          <div className="space-y-3">
            {form.socialLinks.map(([key, value], index) => (
              <div key={index} className="grid gap-3 sm:grid-cols-[9rem_1fr_auto] sm:items-center">
                <Input
                  value={key}
                  onChange={(e) => setSocial(index, 0, e.target.value)}
                  placeholder="instagram"
                  maxLength={30}
                />
                <Input
                  value={value}
                  onChange={(e) => setSocial(index, 1, e.target.value)}
                  placeholder="https://instagram.com/yourclub"
                />
                <Button variant="outline" size="sm" className="text-destructive hover:text-destructive"
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, socialLinks: f.socialLinks.filter((_, i) => i !== index) }))}
                >
                  Remove
                </Button>
              </div>
            ))}
          </div>
          {socialLinksError ? (
            <p role="alert" className="text-sm font-semibold text-destructive">
              {socialLinksError}
            </p>
          ) : null}
          <Button variant="outline" size="sm" className="self-start"
            type="button"
            onClick={() => setForm((f) => ({ ...f, socialLinks: [...f.socialLinks, ["", ""]] }))}
          >
            <Icon name="plus" /> Add another link
          </Button>
        </FormSection>
      </FormPage>
    </div>
  );
}
