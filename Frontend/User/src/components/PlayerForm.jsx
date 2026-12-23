import React from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { BATTING_POSITION_OPTIONS } from "@shared/battingPositions";
import LocationSelect from "@shared/components/LocationSelect.jsx";

const locationRefsSchema = z
  .object({
    countryId: z.string().nullable().optional(),
    provinceId: z.string().nullable().optional(),
    districtId: z.string().nullable().optional(),
    cityId: z.string().nullable().optional(),
    townId: z.string().nullable().optional(),
  })
  .optional();

const locationLabelsSchema = z
  .object({
    country: z.string().optional(),
    province: z.string().optional(),
    district: z.string().optional(),
    city: z.string().optional(),
    town: z.string().optional(),
  })
  .optional();

const userSchema = z.object({
  name: z.string().min(1, "Full name is required"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  phone: z.string().optional(),
  playingRole: z.string().min(1, "Playing role is required"),
  battingPosition: z.string().optional(),
  battingStyle: z.string().min(1, "Batting style is required"),
  bowlingStyle: z.string().min(1, "Bowling style is required"),
  category: z.string().optional(),
  subCategory: z.string().optional(),
  ageGroup: z.string().optional(),
  organization: z.string().optional(),
  address: z.object({
    town: z.string().optional(),
    district: z.string().optional(),
    city: z.string().min(1, "City is required"),
    province: z.string().min(1, "Province is required"),
  }).optional(),
  locationRefs: locationRefsSchema,
  locationLabels: locationLabelsSchema,
});

const adminSchema = z.object({
  name: z.string().min(1, "Full name is required"),
  playingRole: z.string().min(1, "Playing role is required"),
  battingPosition: z.string().optional(),
  battingStyle: z.string().min(1, "Batting style is required"),
  bowlingStyle: z.string().min(1, "Bowling style is required"),
  team: z.string().optional(),
  imageUrl: z.string().optional(),
  category: z.string().optional(),
  subCategory: z.string().optional(),
  ageGroup: z.string().optional(),
  organization: z.string().optional(),
  address: z.object({
    town: z.string().optional(),
    district: z.string().optional(),
    city: z.string().optional(),
    province: z.string().optional(),
  }).optional(),
  locationRefs: locationRefsSchema,
  locationLabels: locationLabelsSchema,
});

const playingRoles = ["Batsman", "Bowler", "All-Rounder", "Batting-All-Rounder", "Bowling-All-Rounder", "Wicket-Keeper"];
const battingStyles = ["Right-handed", "Left-handed"];
const bowlingStyles = [
  "Right-arm Fast", "Right-arm Fast-Medium", "Right-arm Medium",
  "Right-arm Off-break", "Right-arm Leg-break",
  "Left-arm Fast", "Left-arm Orthodox", "Not Applicable"
];
const categories = ["School", "College", "University", "Organization", "Business", "Industry", "Club", "International", "Other"];
const ageGroups = ["U-10", "U-13", "U-15", "U-17", "U-19", "Open"];

// FormField gives its control an id so the label is linked (screen readers read it, a tap focuses it).
const FieldIdContext = React.createContext(undefined);

function FormField({ label, children }) {
  const id = React.useId();
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-bold capitalize text-muted-foreground mb-2">
        {label}
      </label>
      <FieldIdContext.Provider value={id}>{children}</FieldIdContext.Provider>
    </div>
  );
}

// An error is the field's description, so it is read out with the field.
function useFieldIds(error) {
  const id = React.useContext(FieldIdContext);
  const ownId = React.useId();
  return { id, errorId: error ? `${id || ownId}-error` : undefined };
}

function FieldError({ id, error }) {
  if (!error) return null;
  return <p id={id} className="mt-1 text-sm font-bold text-destructive">{error}</p>;
}

function Select({ register, name, children, error, ...props }) {
  const { id, errorId } = useFieldIds(error);
  return (
    <>
      <select
        id={id}
        {...register(name)}
        aria-invalid={error ? true : undefined}
        aria-describedby={errorId}
        className="w-full p-3 bg-background border border-border rounded-xl focus:ring-2 focus:ring-link outline-none font-bold text-foreground transition-colors"
        {...props}
      >
        {children}
      </select>
      <FieldError id={errorId} error={error} />
    </>
  );
}

function Input({ register, name, type = "text", placeholder, error, ...props }) {
  const { id, errorId } = useFieldIds(error);
  return (
    <>
      <input
        id={id}
        {...register(name)}
        type={type}
        aria-invalid={error ? true : undefined}
        aria-describedby={errorId}
        className="w-full p-3 bg-background border border-border rounded-xl focus:ring-2 focus:ring-link outline-none font-bold text-foreground transition-colors"
        placeholder={placeholder}
        {...props}
      />
      <FieldError id={errorId} error={error} />
    </>
  );
}

export default function PlayerForm({
  mode = "admin",
  onSubmit,
  teams = [],
  loading = false,
  editingId = null,
  defaultValues = {},
  onCancel,
  submitButtonText,
}) {
  const schema = mode === "user" ? userSchema : adminSchema;
  const { register, handleSubmit, setValue, control, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues,
  });

  // useWatch, not watch(): the React compiler cannot memoize around watch(),
  // whose value changes without React knowing, so it would skip this form.
  const locationRefs = useWatch({ control, name: "locationRefs" }) || {};
  const locationLabels = useWatch({ control, name: "locationLabels" }) || {};
  const legacyCity = defaultValues?.address?.city || "";
  const legacyProvince = defaultValues?.address?.province || "";

  // The tree selection stays the source of truth for filters, while the
  // free-text fields below keep receiving the same names so existing screens
  // and older records keep working unchanged.
  const applyLocation = (refs, labels) => {
    setValue("locationRefs", refs);
    setValue("locationLabels", labels);
    for (const key of ["town", "district", "city", "province"]) {
      setValue(`address.${key}`, labels[key] || "");
    }
  };

  const handleFormSubmit = async (data) => {
    await onSubmit(data);
  };

  const buttonText = submitButtonText || (
    mode === "user" ? "Create Player Account"
    : editingId ? "Update File"
    : "Enlist Player"
  );

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-5">
      {mode === "user" && (
        <>
          <FormField label="Email Address">
            <Input register={register} name="email" type="email" placeholder="your@email.com" error={errors.email?.message} />
          </FormField>
          <FormField label="Phone Number (optional)">
            <Input register={register} name="phone" type="tel" placeholder="0300 1234567" error={errors.phone?.message} />
          </FormField>
          <FormField label="Password">
            <Input register={register} name="password" type="password" placeholder="Minimum 8 characters" error={errors.password?.message} />
          </FormField>
        </>
      )}

      <FormField label="Full Name">
        <Input register={register} name="name" placeholder="Enter full name" error={errors.name?.message} />
      </FormField>

      <FormField label="Playing Role">
        <Select register={register} name="playingRole" error={errors.playingRole?.message}>
          <option value="">Select Role</option>
          {playingRoles.map(r => <option key={r} value={r}>{r}</option>)}
        </Select>
      </FormField>

      <FormField label="Batting Position">
        <Select register={register} name="battingPosition">
          <option value="">Not set</option>
          {BATTING_POSITION_OPTIONS.map(({ value, label }) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </Select>
      </FormField>

      <FormField label="Batting Style">
        <Select register={register} name="battingStyle" error={errors.battingStyle?.message}>
          <option value="">Select Style</option>
          {battingStyles.map(s => <option key={s} value={s}>{s}</option>)}
        </Select>
      </FormField>

      <FormField label="Bowling Style">
        <Select register={register} name="bowlingStyle" error={errors.bowlingStyle?.message}>
          <option value="">Select Style</option>
          {bowlingStyles.map(s => <option key={s} value={s}>{s}</option>)}
        </Select>
      </FormField>

      {mode === "admin" && (
        <>
          <FormField label="Team Assignment">
            <Select register={register} name="team">
              <option value="">Agent (No Team)</option>
              {teams.map(t => (
                <option key={t._id} value={t._id}>{t.name}</option>
              ))}
            </Select>
          </FormField>

          <FormField label="Photo URL">
            <Input register={register} name="imageUrl" placeholder="https://..." />
          </FormField>
        </>
      )}

      <div className="bg-background p-4 rounded-xl border border-border space-y-3">
        <label className="block text-sm font-bold capitalize text-foreground mb-1">
          Categorization
        </label>
        <select aria-label="Category" {...register("category")} className="w-full p-2 bg-card border border-border rounded-lg text-sm font-bold text-foreground">
          {categories.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <Input register={register} name="subCategory" placeholder="Sub-Category (e.g. CS, Eng)" />
        <select aria-label="Age group" {...register("ageGroup")} className="w-full p-2 bg-card border border-border rounded-lg text-sm font-bold text-foreground">
          {ageGroups.map(a => <option key={a} value={a}>{a}</option>)}
        </select>
        <Input register={register} name="organization" placeholder="Institution Name" />
      </div>

      <div className="bg-background p-4 rounded-xl border border-border space-y-2">
        <label className="block text-sm font-bold capitalize text-muted-foreground mb-1">
          Location
        </label>
        <LocationSelect
          compact
          value={locationRefs}
          labels={locationLabels}
          legacyHint={
            !locationRefs.cityId && (legacyCity || legacyProvince)
              ? [legacyCity, legacyProvince].filter(Boolean).join(", ")
              : ""
          }
          onChange={applyLocation}
        />
        <Input register={register} name="address.town" placeholder="Town" />
        <Input register={register} name="address.district" placeholder="District" />
        <Input register={register} name="address.city" placeholder="City" error={errors.address?.city?.message} />
        <Input register={register} name="address.province" placeholder="Province" error={errors.address?.province?.message} />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full py-4 bg-link hover:bg-link/90 text-link-foreground font-bold text-sm capitalize rounded-xl transition-colors active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {loading ? "Submitting..." : buttonText}
      </button>

      {editingId && onCancel && (
        <button
          type="button"
          onClick={onCancel}
          className="w-full py-4 bg-background hover:bg-border text-foreground font-bold text-sm capitalize rounded-xl transition-colors"
        >
          Cancel
        </button>
      )}
    </form>
  );
}
