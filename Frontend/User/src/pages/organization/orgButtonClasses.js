import { buttonVariants, cn } from "@shared/ui/shadcn";
import { dangerText } from "./orgStyles";

// Button classes for pages that still render a plain <button> (Account, My
// players, Community...): the kit Button look, allowed to wrap on a phone.
export const primaryButton = cn(buttonVariants(), "whitespace-normal text-center");
export const secondaryButton = cn(buttonVariants({ variant: "outline" }), "whitespace-normal text-center");
export const dangerButton = cn(buttonVariants({ variant: "outline", size: "sm" }), "whitespace-normal text-center", dangerText);
