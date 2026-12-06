import { Children, isValidElement, type ReactNode } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Divider as AstryxDivider } from "@astryxdesign/core/Divider";
import { Text } from "@astryxdesign/core/Text";
import { cn } from "@/lib/utils";

/*
 * Form helpers. Inputs stay native (server actions read FormData) and use
 * the token-backed .ui-* classes in globals.css so they match Astryx
 * controls; submit buttons are Astryx Buttons.
 */
export const inputClass = "ui-control";
export const selectClass = "ui-control";
export const textareaClass = "ui-control";
export const labelClass = "ui-label";

export const buttonClass = "ui-btn ui-btn-primary";
export const secondaryButtonClass = "ui-btn ui-btn-secondary";
export const dangerButtonClass = "ui-btn ui-btn-danger";

export function Field({
  label,
  htmlFor,
  hint,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className={labelClass} htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint ? (
        <Text type="supporting" color="secondary" as="p">
          {hint}
        </Text>
      ) : null}
    </div>
  );
}

const SUBMIT_VARIANT = { primary: "primary", secondary: "secondary", danger: "destructive" } as const;

export function SubmitButton({
  children,
  variant = "primary",
  className,
  formAction,
}: {
  children: ReactNode;
  variant?: "primary" | "secondary" | "danger";
  className?: string;
  formAction?: (formData: FormData) => void | Promise<void>;
}) {
  // Astryx Button has no formAction prop; a per-button server action keeps a
  // native button with the matching token-backed styling.
  if (formAction) {
    const styles = { primary: buttonClass, secondary: secondaryButtonClass, danger: dangerButtonClass }[variant];
    return (
      <button type="submit" formAction={formAction} className={cn(styles, className)}>
        {children}
      </button>
    );
  }
  // Astryx Button takes its text as `label` and a leading icon as `icon`;
  // split legacy children (optional icon element + text) into those props.
  const parts = Children.toArray(children);
  const icon = parts.find((part) => isValidElement(part));
  const label = parts
    .filter((part) => typeof part === "string" || typeof part === "number")
    .join(" ")
    .trim();
  return <Button type="submit" variant={SUBMIT_VARIANT[variant]} label={label || "Submit"} icon={icon} className={className} />;
}

export function FormGrid({ children, cols = 2 }: { children: ReactNode; cols?: 2 | 3 | 4 }) {
  const grid = { 2: "sm:grid-cols-2", 3: "sm:grid-cols-2 lg:grid-cols-3", 4: "sm:grid-cols-2 lg:grid-cols-4" }[cols];
  return <div className={cn("grid grid-cols-1 gap-4", grid)}>{children}</div>;
}

export function Divider({ children }: { children?: ReactNode }) {
  return (
    <div className="my-5">
      <AstryxDivider label={children} />
    </div>
  );
}
