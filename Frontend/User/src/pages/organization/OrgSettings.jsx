import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  requestOrganizationVerification,
  updateOrganization,
} from "../../services/organizationApi";
import RequestDeletionButton from "../../components/RequestDeletionButton";
import LocationSelect from "../../../../Shared/components/LocationSelect.jsx";
import {
  emptyTypeDetails,
  legacyTypeForOrgType,
  orgTypeMeta,
  orgTypeOf,
  serializeTypeDetails,
  verificationBadge,
} from "../../../../Shared/orgTypes.js";
import { OrgTypeDetails, OrgTypePicker } from "./OrgTypeFields";
import { fieldError, orgFormErrors } from "./orgFormErrors";
import { PERMISSIONS, can } from "../../lib/orgUi";
import { Banner, Field, cardSubtle } from "./orgStyles";
import { Button, Input, NativeSelect, Textarea } from "@shared/ui/shadcn";
import { FormPage, FormSection } from "@shared/ui/patterns";
import { Icon } from "@shared/ui/icons";

const SOCIAL_PRESETS = ["facebook", "instagram", "x", "youtube", "linkedin", "tiktok", "whatsapp", "telegram"];

const emptyForm = (org) => ({
  name: org?.name || "",
  // Public by default: an organization created before the club page shipped
  // has no stored value and must still be reachable.
  isPublic: org?.isPublic !== false,
  shortName: org?.shortName || "",
  type: org?.type || "other",
  orgType: orgTypeOf(org),
  typeDetails: { ...emptyTypeDetails(orgTypeOf(org)), ...(org?.typeDetails || {}) },
  description: org?.description || "",
  website: org?.website || "",
  logoUrl: org?.logoUrl || "",
  coverUrl: org?.coverUrl || "",
  foundedYear: org?.foundedYear || "",
  location: {
    city: org?.location?.city || "",
    area: org?.location?.area || "",
    address: org?.location?.address || "",
    country: org?.location?.country || "",
  },
  locationRefs: {
    countryId: org?.locationRefs?.countryId || null,
    provinceId: org?.locationRefs?.provinceId || null,
    districtId: org?.locationRefs?.districtId || null,
    cityId: org?.locationRefs?.cityId || null,
    townId: org?.locationRefs?.townId || null,
  },
  locationLabels: {
    country: org?.locationLabels?.country || "",
    province: org?.locationLabels?.province || "",
    district: org?.locationLabels?.district || "",
    city: org?.locationLabels?.city || "",
    town: org?.locationLabels?.town || "",
  },
  contact: {
    phone: org?.contact?.phone || "",
    email: org?.contact?.email || "",
  },
  socialLinks: Object.entries(org?.socialLinks || {}),
  privacy: {
    contactInfo: org?.privacy?.contactInfo || "public",
    socialLinks: org?.privacy?.socialLinks || "public",
    location: org?.privacy?.location || "public",
  },
});

export default function OrgSettings({ org, access, onSaved }) {
  const [form, setForm] = useState(() => emptyForm(org));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [notice, setNotice] = useState("");

  const permissions = access?.permissions || [];
  const editable = can(permissions, PERMISSIONS.MANAGE_ORG);

  // The form is (re)seeded from `org` by remounting this component under a new
  // key at the call site, so there is no "reset on change" effect here.

  // A Map comes back as a plain object from JSON; normalise both shapes.
  const socialEntries = useMemo(() => form.socialLinks, [form.socialLinks]);

  const setTop = (key) => (event) => setForm((f) => ({ ...f, [key]: event.target.value }));
  const chooseType = (orgType) =>
    setForm((f) => ({
      ...f,
      orgType,
      type: legacyTypeForOrgType(orgType),
      typeDetails: emptyTypeDetails(orgType),
    }));
  const setDetail = (key, value) =>
    setForm((f) => ({ ...f, typeDetails: { ...f.typeDetails, [key]: value } }));
  const setNested = (group, key) => (event) =>
    setForm((f) => ({ ...f, [group]: { ...f[group], [key]: event.target.value } }));

  const addSocial = () => setForm((f) => ({ ...f, socialLinks: [...f.socialLinks, ["", ""]] }));
  const updateSocial = (index, position, value) =>
    setForm((f) => {
      const next = f.socialLinks.map((pair) => [...pair]);
      next[index][position] = value;
      return { ...f, socialLinks: next };
    });
  const removeSocial = (index) =>
    setForm((f) => ({ ...f, socialLinks: f.socialLinks.filter((_, i) => i !== index) }));

  const socialPayload = () => {
    const out = {};
    for (const [key, value] of socialEntries) {
      const cleanKey = key.trim().toLowerCase();
      const cleanValue = value.trim();
      if (cleanKey && cleanValue) out[cleanKey] = cleanValue;
    }
    return out;
  };

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setErr("");
    setFieldErrors({});
    setNotice("");
    try {
      const payload = {
        name: form.name.trim(),
        isPublic: form.isPublic,
        shortName: form.shortName.trim(),
        type: form.type,
        orgType: form.orgType,
        typeDetails: serializeTypeDetails(form.orgType, form.typeDetails),
        description: form.description.trim(),
        website: form.website.trim(),
        logoUrl: form.logoUrl.trim(),
        coverUrl: form.coverUrl.trim(),
        foundedYear: form.foundedYear === "" ? null : Number(form.foundedYear),
        location: {
          city: form.location.city.trim(),
          area: form.location.area.trim(),
          address: form.location.address.trim(),
          country: form.location.country.trim(),
        },
        contact: {
          phone: form.contact.phone.trim(),
          email: form.contact.email.trim(),
        },
        socialLinks: socialPayload(),
        privacy: { ...form.privacy },
        locationRefs: form.locationRefs,
        locationLabels: form.locationLabels,
      };
      const res = await updateOrganization(org._id, payload);
      setNotice(res.message || "Organization updated.");
      setForm(emptyForm(res.organization));
      onSaved?.(res.organization);
    } catch (error) {
      setErr(error.message || "Could not save the organization");
      setFieldErrors(orgFormErrors(error));
    } finally {
      setBusy(false);
    }
  };

  // The toggle writes immediately rather than waiting for Save: it is a single
  // privacy decision and its audit entry is most useful at the moment it is made.
  const togglePublicPage = async (event) => {
    const next = event.target.checked;
    setBusy(true);
    setErr("");
    setNotice("");
    try {
      const res = await updateOrganization(org._id, { isPublic: next });
      setForm((current) => ({ ...current, isPublic: res.organization?.isPublic !== false }));
      setNotice(
        next
          ? "The public club page is visible again."
          : "The public club page is now private. Visitors get a not-found page.",
      );
      onSaved?.(res.organization);
    } catch (error) {
      setErr(error.message || "Could not change the public page setting");
    } finally {
      setBusy(false);
    }
  };

  const requestVerification = async () => {
    setBusy(true);
    setErr("");
    setFieldErrors({});
    setNotice("");
    try {
      const res = await requestOrganizationVerification(org._id);
      setNotice(res.message || "Verification request sent.");
      onSaved?.(res.organization);
    } catch (error) {
      setErr(error.message || "Could not request verification");
      setFieldErrors(orgFormErrors(error));
    } finally {
      setBusy(false);
    }
  };

  const privacySelect = (key) => (
    <NativeSelect value={form.privacy[key]} onChange={setNested("privacy", key)}>
      <option value="public">Public</option>
      <option value="hidden">Hidden</option>
    </NativeSelect>
  );

  const locationError =
    fieldError(fieldErrors, "locationRefs") ||
    fieldError(fieldErrors, "locationLabels") ||
    fieldError(fieldErrors, "location");
  const typeDetailsError = fieldError(fieldErrors, "typeDetails");
  const socialLinksError = fieldError(fieldErrors, "socialLinks");

  // Template E (D4 leftover): one column, a section per group, Save in the
  // sticky bar. This screen sits inside the club page, which already has the
  // h1 (the club name), so the title is an h2 and the sections are h3.
  return (
    <FormPage
      titleAs="h2"
      title="Organization settings"
      description={
        editable
          ? "Changes take effect immediately and are recorded in the activity log."
          : "Your roles do not allow changing these details."
      }
      onSubmit={save}
      actions={
        editable ? (
          <Button type="submit" disabled={busy || form.name.trim().length < 2}>
            {busy ? "Saving…" : "Save changes"}
          </Button>
        ) : null
      }
    >
      {err ? <Banner kind="error">{err}</Banner> : null}
      {notice ? <Banner kind="success">{notice}</Banner> : null}

      <FormSection id="org-settings-details" title="Details" titleAs="h3">
        <fieldset disabled={!editable || busy} className="min-w-0 space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Name *" error={fieldError(fieldErrors, "name")}>
              <Input value={form.name} onChange={setTop("name")} required minLength={2} maxLength={150} />
            </Field>
            <Field
              label="Short name"
              hint="Shown next to the full name in lists."
              error={fieldError(fieldErrors, "shortName")}
            >
              <Input value={form.shortName} onChange={setTop("shortName")} maxLength={20} />
            </Field>
          </div>

          <OrgTypePicker value={form.orgType} onChange={chooseType} />
          <OrgTypeDetails orgType={form.orgType} value={form.typeDetails} onChange={setDetail} />
          {typeDetailsError ? (
            <p role="alert" className="mt-1 text-sm font-bold text-destructive">
              {typeDetailsError}
            </p>
          ) : null}

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Website" error={fieldError(fieldErrors, "website")}>
              <Input value={form.website} onChange={setTop("website")} placeholder="https://…" />
            </Field>
            <Field label="Founded (year)" error={fieldError(fieldErrors, "foundedYear")}>
              <Input
                type="number"
                value={form.foundedYear}
                onChange={setTop("foundedYear")}
                min={1800}
                max={new Date().getFullYear() + 1}
              />
            </Field>
          </div>

          <Field label="About" error={fieldError(fieldErrors, "description")}>
            <Textarea value={form.description} onChange={setTop("description")} rows={4} maxLength={2000} />
          </Field>

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Logo URL" error={fieldError(fieldErrors, "logoUrl")}>
              <Input value={form.logoUrl} onChange={setTop("logoUrl")} placeholder="https://…" />
            </Field>
            <Field label="Cover image URL" error={fieldError(fieldErrors, "coverUrl")}>
              <Input value={form.coverUrl} onChange={setTop("coverUrl")} placeholder="https://…" />
            </Field>
          </div>
        </fieldset>
      </FormSection>

      <FormSection id="org-settings-location" title="Location and contact" titleAs="h3">
        <fieldset disabled={!editable || busy} className="min-w-0 space-y-4">
          <LocationSelect
            compact
            value={form.locationRefs}
            labels={form.locationLabels}
            legacyHint={[form.location.city, form.location.area, form.location.country].filter(Boolean).join(", ")}
            error={locationError}
            onChange={(refs, labels) =>
              setForm((f) => ({ ...f, locationRefs: refs, locationLabels: labels }))
            }
          />
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Area / neighbourhood (optional)" error={fieldError(fieldErrors, "location.area")}>
              <Input value={form.location.area} onChange={setNested("location", "area")} />
            </Field>
            <Field label="Address (optional)" error={fieldError(fieldErrors, "location.address")}>
              <Input value={form.location.address} onChange={setNested("location", "address")} />
            </Field>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Contact phone" error={fieldError(fieldErrors, "contact.phone")}>
              <Input value={form.contact.phone} onChange={setNested("contact", "phone")} />
            </Field>
          </div>
          <Field label="Public contact email" error={fieldError(fieldErrors, "contact.email")}>
            <Input type="email" value={form.contact.email} onChange={setNested("contact", "email")} />
          </Field>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Location visibility" error={fieldError(fieldErrors, "privacy.location")}>{privacySelect("location")}</Field>
            <Field label="Contact visibility" error={fieldError(fieldErrors, "privacy.contactInfo")}>{privacySelect("contactInfo")}</Field>
            <Field label="Social links visibility" error={fieldError(fieldErrors, "privacy.socialLinks")}>{privacySelect("socialLinks")}</Field>
          </div>
        </fieldset>
      </FormSection>

      <FormSection
        id="org-settings-social"
        title="Social links"
        titleAs="h3"
        description={
          can(permissions, PERMISSIONS.MANAGE_SOCIAL_LINKS) || editable
            ? "Add any network — the list is not limited to the presets."
            : "Only owners and admins can change these."
        }
      >
        <fieldset disabled={!editable || busy} className="min-w-0 space-y-3">
          {socialEntries.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-background p-5 text-center text-muted-foreground">
              No social links yet.
            </p>
          ) : (
            socialEntries.map(([key, value], index) => (
              <div key={index} className={`${cardSubtle} grid gap-3 sm:grid-cols-[160px_1fr_auto] sm:items-center`}>
                <Input
                  value={key}
                  onChange={(e) => updateSocial(index, 0, e.target.value)}
                  placeholder="instagram"
                  list="social-presets"
                  maxLength={30}
                  aria-label={`Network ${index + 1}`}
                />
                <Input
                  value={value}
                  onChange={(e) => updateSocial(index, 1, e.target.value)}
                  placeholder="https://instagram.com/yourclub"
                  aria-label={`Link ${index + 1}`}
                />
                <Button variant="outline" size="sm" type="button" onClick={() => removeSocial(index)} className="text-destructive hover:text-destructive">
                  Remove
                </Button>
              </div>
            ))
          )}
          {socialLinksError ? (
            <p role="alert" className="mt-1 text-sm font-bold text-destructive">
              {socialLinksError}
            </p>
          ) : null}
          <Button variant="outline" type="button" onClick={addSocial} className="self-start">
            <Icon name="plus" /> Add link
          </Button>
        </fieldset>
        <datalist id="social-presets">
          {SOCIAL_PRESETS.map((preset) => (
            <option key={preset} value={preset} />
          ))}
        </datalist>
      </FormSection>

      <FormSection
        id="org-settings-public"
        title="Public club page"
        titleAs="h3"
        description={
          org?.slug ? (
            <>
              Lives at{" "}
              <Link to={`/club/${org.slug}`} className="font-semibold text-link underline underline-offset-4">
                /club/{org.slug}
              </Link>
              . Private details (registration number, contact, members) are never shown.
            </>
          ) : (
            "A public address is assigned automatically."
          )
        }
      >
        <label className="flex min-h-11 items-center gap-3 font-semibold text-foreground">
          <input
            type="checkbox"
            checked={form.isPublic}
            onChange={togglePublicPage}
            disabled={!editable || busy}
            className="size-5 shrink-0"
          />
          Show the club page publicly
        </label>
      </FormSection>

      {editable && (
        <FormSection
          id="org-settings-verification"
          title="Verification"
          titleAs="h3"
          description="Verification is handled by the CricAll platform team, not by members."
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-muted-foreground">
              Current status:{" "}
              <span className={`rounded-full border px-2 py-0.5 text-sm font-bold capitalize ${verificationBadge(org?.verificationStatus).className}`}>
                {verificationBadge(org?.verificationStatus).label}
              </span>
            </p>
            {orgTypeMeta(form.orgType).verificationEligible &&
            !["pending", "verified"].includes(String(org?.verificationStatus || "unverified")) ? (
              <Button variant="outline" type="button" onClick={requestVerification} disabled={busy}>
                Request verification
              </Button>
            ) : null}
          </div>
        </FormSection>
      )}

      {editable && (
        <FormSection
          id="org-settings-danger"
          title="Danger zone"
          titleAs="h3"
          description="Organization deletion is handled by the platform administrator. Send a request with your reason."
        >
          <div>
            <RequestDeletionButton
              orgId={org._id}
              targetType="other"
              targetId={org._id}
              subject={`Delete organization: ${org.name}`}
              label="Request organization deletion"
            />
          </div>
        </FormSection>
      )}
    </FormPage>
  );
}
