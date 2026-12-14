import { ChevronRight, Minus, Plus } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  cloneElement,
  createContext,
  isValidElement,
  useContext,
  type ButtonHTMLAttributes,
  type ComponentType,
  type InputHTMLAttributes,
  type ReactElement,
  type ReactNode,
} from "react";
import { Link, useLocation } from "react-router";
import { SPRING_GENTLE, TRANSITION_INSTANT } from "../lib/motionTokens";
import { getBreadcrumbsForPath, type BreadcrumbItem } from "../lib/portalNavigation";

type ButtonVariant = "primary" | "secondary" | "outline" | "danger" | "ghost";
type ButtonSize = "md" | "icon";

const BUTTON_VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-on-primary shadow-[0_1px_2px_rgba(11,59,43,0.18),0_4px_12px_-4px_rgba(20,90,65,0.3)] hover:bg-primary-hover",
  secondary:
    "border border-primary/30 bg-secondary-container text-on-secondary-container hover:border-primary/50 hover:bg-surface-container-high",
  outline:
    "border border-outline/35 bg-surface text-on-surface hover:border-outline/60 hover:bg-surface-container",
  danger:
    "border border-error/35 bg-error-container text-on-error-container hover:border-error/60 hover:opacity-95",
  ghost: "text-on-surface-variant hover:bg-surface-container hover:text-on-surface",
};

const BUTTON_SIZE_CLASS: Record<ButtonSize, string> = {
  md: "min-h-11 px-4 py-2 text-sm",
  icon: "h-11 w-11 shrink-0 p-0",
};

export function buttonClassName({
  variant = "primary",
  size = "md",
  className = "",
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}): string {
  return `inline-flex items-center justify-center gap-2 rounded-[10px] font-bold transition-all duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 ${BUTTON_VARIANT_CLASS[variant]} ${BUTTON_SIZE_CLASS[size]} ${className}`.trim();
}

export function Button({
  variant = "primary",
  size = "md",
  type = "button",
  className = "",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  return <button type={type} className={buttonClassName({ variant, size, className })} {...rest} />;
}

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`noor-card p-5 sm:p-6 ${className}`.trim()}>{children}</div>;
}

export function SectionCard({
  title,
  description,
  icon: Icon,
  badge,
  action,
  children,
  className = "",
}: {
  title: string;
  description?: string;
  icon?: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  badge?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`noor-card space-y-5 p-5 sm:p-6 ${className}`.trim()}>
      <div className="flex flex-col gap-3 border-b border-outline/15 pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          {Icon ? (
            <span
              aria-hidden="true"
              className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-primary/20 bg-secondary-container text-primary"
            >
              <Icon className="h-5 w-5" aria-hidden={true} />
            </span>
          ) : null}
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold tracking-tight text-on-surface sm:text-lg">{title}</h2>
              {badge}
            </div>
            {description ? (
              <p className="text-xs leading-relaxed text-on-surface-variant sm:text-sm">{description}</p>
            ) : null}
          </div>
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      {children}
    </section>
  );
}

export function Badge({
  tone = "neutral",
  children,
  className = "",
}: {
  tone?: "neutral" | "success" | "danger" | "primary";
  children: ReactNode;
  className?: string;
}) {
  const toneClass =
    tone === "success"
      ? "border border-primary/20 bg-secondary-container text-on-secondary-container"
      : tone === "danger"
        ? "border border-error/25 bg-error-container text-on-error-container"
        : tone === "primary"
          ? "bg-primary text-on-primary"
          : "border border-outline/20 bg-surface-container text-on-surface-variant";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-0.5 text-xs font-bold ${toneClass} ${className}`.trim()}
    >
      {children}
    </span>
  );
}

export function PageHeader({
  title,
  subtitle,
  breadcrumbs,
  badge,
  action,
}: {
  title: string;
  subtitle: string;
  breadcrumbs?: BreadcrumbItem[];
  badge?: string;
  action?: ReactNode;
}) {
  const location = useLocation();
  const items = breadcrumbs ?? getBreadcrumbsForPath(location.pathname);

  return (
    <header className="relative flex flex-col gap-4 border-b border-outline/20 pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 space-y-2">
        {items.length > 1 ? (
          <nav
            aria-label="Breadcrumb"
            className="inline-flex flex-wrap items-center gap-1 rounded-[10px] border border-outline/18 bg-surface-container/65 px-2.5 py-0.5 text-xs font-semibold text-on-surface-variant"
          >
            {items.map((crumb, idx) => (
              <span key={`${crumb.label}-${idx}`} className="inline-flex items-center gap-1">
                {idx > 0 ? <ChevronRight className="h-3.5 w-3.5 text-outline" aria-hidden="true" /> : null}
                {crumb.to ? (
                  <Link
                    to={crumb.to}
                    className="inline-flex min-h-11 items-center rounded-[6px] px-1.5 text-primary underline-offset-4 hover:underline"
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span aria-current="page" className="px-1 font-bold text-on-surface">
                    {crumb.label}
                  </span>
                )}
              </span>
            ))}
          </nav>
        ) : null}
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-bold tracking-tight text-on-surface sm:text-[28px]">{title}</h1>
          {badge ? <Badge tone="primary">{badge}</Badge> : null}
        </div>
        <p className="max-w-2xl text-sm leading-relaxed text-on-surface-variant sm:text-base">{subtitle}</p>
        <div className="flex items-center gap-1.5 pt-0.5" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-primary" />
          <span className="h-1 w-3 rounded-full bg-tertiary" />
          <span className="h-1 w-1.5 rounded-full bg-tertiary/55" />
        </div>
      </div>
      {action ? <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div> : null}
    </header>
  );
}

interface FormFieldA11y {
  describedBy?: string;
  invalid: boolean;
}

const FormFieldA11yContext = createContext<FormFieldA11y | null>(null);

export function useFormFieldA11y() {
  return useContext(FormFieldA11yContext);
}

export function FormField({
  id,
  label,
  labelRight,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  labelRight?: ReactNode;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  const describedByIds: string[] = [];
  if (hint) describedByIds.push(`${id}-hint`);
  if (error) describedByIds.push(`${id}-error`);
  const describedBy = describedByIds.length > 0 ? describedByIds.join(" ") : undefined;
  const invalid = Boolean(error);

  let enhancedChildren = children;
  if (isValidElement(children)) {
    const childType = children.type;
    const isNativeControl =
      typeof childType === "string" &&
      (childType === "input" || childType === "select" || childType === "textarea");
    if (isNativeControl) {
      const existingProps = children.props as Record<string, unknown>;
      const mergedDescribedBy = [existingProps["aria-describedby"], describedBy]
        .filter((v): v is string => typeof v === "string" && v.length > 0)
        .join(" ");
      enhancedChildren = cloneElement(children as ReactElement<Record<string, unknown>>, {
        "aria-invalid": existingProps["aria-invalid"] ?? invalid,
        ...(mergedDescribedBy ? { "aria-describedby": mergedDescribedBy } : {}),
      });
    }
  }

  return (
    <FormFieldA11yContext.Provider value={{ describedBy, invalid }}>
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor={id} className="block text-sm font-semibold text-on-surface">
            {label}
          </label>
          {labelRight}
        </div>
        {enhancedChildren}
        {hint ? (
          <p id={`${id}-hint`} className="text-xs leading-relaxed text-on-surface-variant">
            {hint}
          </p>
        ) : null}
        {error ? (
          <p id={`${id}-error`} role="alert" className="text-xs font-semibold text-on-error-container">
            {error}
          </p>
        ) : null}
      </div>
    </FormFieldA11yContext.Provider>
  );
}

export function SwitchControl({
  id,
  label,
  description,
  checked,
  disabled = false,
  onChange,
}: {
  id: string;
  label: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div
      className={`flex min-h-14 items-center justify-between gap-4 rounded-xl border px-4 py-3 transition-colors ${
        checked
          ? "border-primary/40 bg-secondary-container/35"
          : "border-outline/22 bg-surface hover:border-outline/40"
      }`}
    >
      <div className="min-w-0 space-y-0.5">
        <label htmlFor={id} className="block text-sm font-semibold text-on-surface">
          {label}
        </label>
        {description ? (
          <p className="text-xs leading-relaxed text-on-surface-variant">{description}</p>
        ) : null}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-full px-1.5 py-1 text-xs font-bold transition-colors disabled:opacity-50"
      >
        <span className={`text-xs font-bold ${checked ? "text-primary" : "text-on-surface-variant"}`}>
          {checked ? "Aktif" : "Nonaktif"}
        </span>
        <span
          aria-hidden="true"
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors ${
            checked ? "border-primary bg-primary" : "border-outline/45 bg-surface-container-high"
          }`}
        >
          <span
            className={`inline-block h-5 w-5 rounded-full shadow-sm transition-transform ${
              checked ? "translate-x-5.5 bg-on-primary" : "translate-x-0.5 bg-surface"
            }`}
          />
        </span>
      </button>
    </div>
  );
}

export function UnsavedChangesBar({
  dirty,
  busy = false,
  saveLabel = "Simpan Perubahan",
  onDiscard,
  onSave,
}: {
  dirty: boolean;
  busy?: boolean;
  saveLabel?: string;
  onDiscard: () => void;
  onSave?: () => void;
}) {
  const prefersReduced = useReducedMotion();

  return (
    <AnimatePresence initial={false}>
      {dirty ? (
        <motion.div
          role="status"
          aria-live="polite"
          initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.98 }}
          transition={prefersReduced ? TRANSITION_INSTANT : SPRING_GENTLE}
          className="sticky bottom-20 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-tertiary/55 bg-primary-container px-4 py-3 text-sm font-semibold text-on-primary-container shadow-xl lg:bottom-4"
        >
          <div className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-tertiary" aria-hidden="true" />
            <span>Ada perubahan yang belum disimpan.</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <motion.button
              type="button"
              disabled={busy}
              whileTap={prefersReduced ? undefined : { scale: 0.96 }}
              onClick={onDiscard}
              className="inline-flex min-h-11 items-center rounded-[10px] border border-on-primary/30 bg-secondary px-4 text-xs font-bold text-on-secondary transition-colors hover:bg-secondary/80 disabled:opacity-60"
            >
              Batalkan
            </motion.button>
            {onSave ? (
              <motion.button
                type="button"
                disabled={busy}
                whileTap={prefersReduced ? undefined : { scale: 0.96 }}
                onClick={onSave}
                className="inline-flex min-h-11 items-center rounded-[10px] bg-tertiary px-4 text-xs font-bold text-on-tertiary transition-colors hover:brightness-105 disabled:opacity-60"
              >
                {busy ? "Menyimpan..." : saveLabel}
              </motion.button>
            ) : (
              <motion.button
                type="submit"
                disabled={busy}
                whileTap={prefersReduced ? undefined : { scale: 0.96 }}
                className="inline-flex min-h-11 items-center rounded-[10px] bg-tertiary px-4 text-xs font-bold text-on-tertiary transition-colors hover:brightness-105 disabled:opacity-60"
              >
                {busy ? "Menyimpan..." : saveLabel}
              </motion.button>
            )}
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

export function NumberStepper({
  id,
  value,
  min,
  max,
  step = 1,
  unit,
  disabled = false,
  ariaLabelTarget,
  onStep,
  inputProps,
}: {
  id: string;
  value?: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  disabled?: boolean;
  ariaLabelTarget: string;
  onStep: (nextValue: number) => void;
  inputProps?: InputHTMLAttributes<HTMLInputElement>;
}) {
  const prefersReduced = useReducedMotion();
  const safeVal = typeof value === "number" && Number.isFinite(value) ? value : min;
  const canDecrement = !disabled && safeVal > min;
  const canIncrement = !disabled && safeVal < max;

  return (
    <div className="flex items-stretch gap-1.5">
      <motion.button
        type="button"
        disabled={!canDecrement}
        whileTap={prefersReduced || !canDecrement ? undefined : { scale: 0.92 }}
        aria-label={`Kurangi ${ariaLabelTarget}`}
        onClick={() => onStep(Math.max(min, safeVal - step))}
        className="inline-flex h-12 w-11 shrink-0 items-center justify-center rounded-[10px] border border-outline/45 bg-surface-container text-on-surface transition-colors hover:border-outline/75 hover:bg-surface-container-high disabled:opacity-40"
      >
        <Minus className="h-4 w-4" aria-hidden="true" />
      </motion.button>

      <div className="flex h-12 min-w-0 flex-1 items-center gap-1 rounded-[10px] border border-outline/45 bg-surface px-2.5 transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
        <input
          id={id}
          type="number"
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          {...inputProps}
          className="tabular-nums h-full min-w-0 flex-1 appearance-none bg-transparent text-center font-mono text-base font-bold text-on-surface focus:outline-none disabled:opacity-70 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        {unit ? (
          <span className="shrink-0 rounded-[6px] bg-surface-container px-2 py-0.5 text-[11px] font-bold text-on-surface-variant">
            {unit}
          </span>
        ) : null}
      </div>

      <motion.button
        type="button"
        disabled={!canIncrement}
        whileTap={prefersReduced || !canIncrement ? undefined : { scale: 0.92 }}
        aria-label={`Tambah ${ariaLabelTarget}`}
        onClick={() => onStep(Math.min(max, safeVal + step))}
        className="inline-flex h-12 w-11 shrink-0 items-center justify-center rounded-[10px] border border-outline/45 bg-surface-container text-on-surface transition-colors hover:border-outline/75 hover:bg-surface-container-high disabled:opacity-40"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
      </motion.button>
    </div>
  );
}

export const inputClassName =
  "min-h-12 w-full rounded-[10px] border border-outline/45 bg-surface px-3.5 py-2.5 text-base text-on-surface placeholder:text-on-surface-variant/75 transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:bg-surface-container disabled:opacity-70";
