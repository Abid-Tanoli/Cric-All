// Shared look of the organization dashboard tabs.
//
// They lived inline in the old single-file page; keeping them here means the
// seven components of the dashboard cannot drift apart visually, and a design
// tweak is one edit instead of seven.
//
// The controls themselves are the shared UI kit (Frontend/Shared/ui/shadcn):
// Button, Input, Textarea, NativeSelect and Card. The strings below are for the
// few places that are not a single kit component (a <form> or <section> laid
// out as a card, headings, alerts) and use the same --ui-* tokens.

import { Children, cloneElement, isValidElement, useId } from "react";
import { Input, Label, NativeSelect, Textarea, buttonVariants, cn } from "@shared/ui/shadcn";

export const card = "rounded-ui border border-border bg-card p-4 text-foreground sm:p-6";
export const cardSubtle = "rounded-ui border border-border bg-background p-4";
/** Card classes for a kit <Card> that replaces a `card` block (keeps the old spacing). */
export const cardKit = "gap-0 sm:p-6";

// Field look for a plain element that cannot be a kit control.
export const input =
  "w-full min-w-0 min-h-11 rounded-ui border border-input bg-card px-3 py-2 text-foreground placeholder:text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:bg-disabled disabled:text-disabled-foreground";

export const label = "flex items-center gap-2 font-semibold text-foreground mb-1.5";

/** Extra classes for a kit Button that replaces a danger button. */
export const dangerText = "text-destructive hover:text-destructive";

// Button classes for pages that still render a plain <button> (Account, My
// players, Community...): the kit Button look, allowed to wrap on a phone.
export const primaryButton = cn(buttonVariants(), "whitespace-normal text-center");
export const secondaryButton = cn(buttonVariants({ variant: "outline" }), "whitespace-normal text-center");
export const dangerButton = cn(buttonVariants({ variant: "outline", size: "sm" }), "whitespace-normal text-center", dangerText);

export const chip =
  "rounded-full border border-border bg-background px-3 py-1 text-sm font-bold capitalize text-muted-foreground";

export const alertError = "rounded-ui border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm font-semibold text-destructive";
export const alertSuccess =
  "rounded-ui border border-success/30 bg-success/10 px-4 py-3 text-sm font-semibold text-success";
export const alertInfo = "rounded-ui border border-border bg-background px-4 py-3 text-sm font-semibold text-muted-foreground";

export const sectionTitle = "text-base font-bold capitalize text-foreground";
export const eyebrow = "text-sm font-semibold capitalize text-muted-foreground";

export function Stat({ label: text, value, hint }) {
  return (
    <div className={cardSubtle}>
      <p className={eyebrow}>{text}</p>
      <div className="mt-1 text-2xl font-bold tabular-nums text-foreground">{value}</div>
      {hint ? <p className="mt-1 text-sm font-semibold capitalize text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

// Plain form elements and the kit controls that render one.
const CONTROL_TYPES = new Set(["input", "select", "textarea", Input, Textarea, NativeSelect]);

/**
 * A labelled form control.
 *
 * The label is wired to the control automatically: `useId` supplies a stable
 * id which is cloned onto a single control child, so `<label htmlFor>` points
 * at it. An id the caller already set is left alone.
 *
 * Why this matters: this component is used ~70 times across the seven dashboard
 * tabs and the player form, and every one of those fields previously rendered a
 * <label> with no `for` next to an <input> with no `id`. A screen reader
 * announced an unlabelled text field for all of them, and getByLabel() could
 * not find a single field. Fixing it here rather than per-field means a new tab
 * cannot reintroduce the bug.
 *
 * A Field whose child is not a single form control (the role pickers wrap a
 * group of toggle buttons) is rendered as a labelled group instead, because
 * `for` has nothing valid to point at there.
 */
export function Field({ label: text, children, hint, error }) {
  const generatedId = useId();
  const single = Children.count(children) === 1 ? Children.toArray(children)[0] : null;
  const isSingleControl = isValidElement(single) && CONTROL_TYPES.has(single.type);

  if (isSingleControl) {
    // Respect an id the caller already set; only fill in a missing one.
    const controlId = single.props.id || generatedId;
    const describedBy = [
      hint ? `${controlId}-hint` : single.props["aria-describedby"],
      error ? `${controlId}-error` : null,
    ]
      .filter(Boolean)
      .join(" ");
    return (
      <div>
        <Label className="mb-1.5" htmlFor={controlId}>
          {text}
        </Label>
        {cloneElement(single, {
          id: controlId,
          "aria-describedby": describedBy || undefined,
          "aria-invalid": error ? true : single.props["aria-invalid"],
        })}
        {hint ? (
          <p id={`${controlId}-hint`} className="mt-1 text-sm text-muted-foreground">
            {hint}
          </p>
        ) : null}
        {error ? (
          <p id={`${controlId}-error`} role="alert" className="mt-1 text-sm font-semibold text-destructive">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-labelledby={`${generatedId}-label`}
      aria-describedby={
        [hint ? `${generatedId}-hint` : null, error ? `${generatedId}-error` : null]
          .filter(Boolean)
          .join(" ") || undefined
      }
    >
      <span id={`${generatedId}-label`} className={cn(label, "text-base")}>
        {text}
      </span>
      {children}
      {hint ? (
        <p id={`${generatedId}-hint`} className="mt-1 text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${generatedId}-error`} role="alert" className="mt-1 text-sm font-semibold text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function Banner({ kind = "info", children }) {
  if (!children) return null;
  const cls = kind === "error" ? alertError : kind === "success" ? alertSuccess : alertInfo;
  return <div className={cls}>{children}</div>;
}

export default { card, cardSubtle, input, label, primaryButton, secondaryButton, dangerButton, chip };
