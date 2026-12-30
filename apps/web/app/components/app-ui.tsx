"use client";

import { AlertOctagon, AlertTriangle, ArrowLeft, Info } from "lucide-react";
import NextLink from "next/link";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";

export function cx(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

export const pageClassName = "flex min-w-0 flex-1 flex-col gap-6 py-4";
export const surfaceClassName =
  "evidence-dossier-surface relative min-w-0 rounded-sm border border-rule bg-ink text-paper shadow-xl shadow-black/40";
export const sectionHeaderClassName =
  "evidence-dossier-header flex items-start justify-between gap-4 border-b border-rule px-6 py-5";
export const fieldLabelClassName = "block space-y-2";
export const fieldCaptionClassName =
  "font-mono text-xs uppercase tracking-[0.16em] text-muted";
export const inputClassName =
  "w-full min-w-0 rounded-sm border border-rule bg-dossier px-3 py-2 text-sm text-paper outline-none transition placeholder:text-muted focus:border-hazard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]";
export const textareaClassName = cx(inputClassName, "min-h-24");
export const selectClassName = inputClassName;
export const primaryButtonClassName =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-sm border border-[#5b1b25] bg-blood-deep px-4 py-2 text-sm font-semibold text-paper shadow-[2px_2px_0_var(--void)] transition hover:bg-blood-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308] disabled:cursor-not-allowed disabled:opacity-60";
export const secondaryButtonClassName =
  "inline-flex min-h-9 items-center justify-center gap-2 rounded-sm border border-rule bg-dossier px-3 py-2 text-xs font-semibold text-paper transition hover:border-hazard hover:bg-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]";
export const subtleButtonClassName =
  "font-mono text-xs font-semibold uppercase tracking-[0.16em] text-muted transition hover:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]";
export const dangerButtonClassName =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-sm border border-blood bg-ink px-4 py-2 text-sm font-semibold text-blood transition hover:bg-dossier focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]";

export function PageBackLink({
  href,
  children = "Voltar",
}: {
  href: string;
  children?: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-8 items-center gap-1 font-mono text-xs uppercase tracking-[0.16em] text-muted transition hover:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
    >
      <ArrowLeft className="h-3 w-3" aria-hidden="true" />
      {children}
    </Link>
  );
}

export function PageSection({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={surfaceClassName}>
      <header className={sectionHeaderClassName}>
        <div>
          <h2 className="font-display text-2xl font-semibold text-paper">
            {title}
          </h2>
          {description ? (
            <p className="mt-1 text-sm text-muted">{description}</p>
          ) : null}
        </div>
        {actions}
      </header>
      {children}
    </section>
  );
}

export function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cx(
        "min-h-9 rounded-sm border px-4 py-2 text-sm font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]",
        active
          ? "border-blood bg-dossier text-paper"
          : "border-rule bg-ink text-muted hover:border-paper hover:text-paper",
      )}
    >
      {children}
    </button>
  );
}

const STAMP_VARIANT_STYLES = {
  classified: "border-rule bg-dossier text-paper",
  danger: "border-blood bg-ink text-blood",
  hazard: "border-hazard bg-hazard-deep text-hazard",
  archive: "border-rule bg-ink text-muted",
} as const;

type StampBadgeProps = {
  variant?: keyof typeof STAMP_VARIANT_STYLES;
  tilted?: boolean;
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
};

export function StampBadge({
  variant = "classified",
  tilted = false,
  icon,
  className,
  children,
}: StampBadgeProps) {
  return (
    <span
      className={cx(
        "inline-flex select-none items-center gap-1.5 rounded-sm border-2 px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.14em]",
        STAMP_VARIANT_STYLES[variant],
        tilted ? "-rotate-3" : undefined,
        className,
      )}
    >
      {icon}
      {children}
    </span>
  );
}

const HAZARD_TONE_STYLES = {
  error: {
    container: "border-blood bg-ink text-paper",
    accent: "text-blood",
    defaultRole: "alert" as const,
    Icon: AlertOctagon,
  },
  warning: {
    container: "border-hazard bg-hazard-deep text-hazard",
    accent: "text-hazard",
    defaultRole: "status" as const,
    Icon: AlertTriangle,
  },
  info: {
    container: "border-rule bg-dossier text-paper",
    accent: "text-paper",
    defaultRole: "status" as const,
    Icon: Info,
  },
} as const;

type HazardBannerProps = {
  title?: string;
  tone?: keyof typeof HAZARD_TONE_STYLES;
  role?: "alert" | "status";
  className?: string;
  children: ReactNode;
};

export function HazardBanner({
  title,
  tone = "info",
  role,
  className,
  children,
}: HazardBannerProps) {
  const config = HAZARD_TONE_STYLES[tone];
  const resolvedRole = role ?? config.defaultRole;
  const IconComponent = config.Icon;

  return (
    <div
      role={resolvedRole}
      className={cx(
        "flex w-full items-start gap-3 rounded-sm border-l-4 border px-4 py-3 text-left text-sm leading-relaxed shadow-[2px_2px_0_var(--void)]",
        config.container,
        className,
      )}
    >
      <IconComponent
        aria-hidden="true"
        className={cx("mt-0.5 h-4 w-4 shrink-0", config.accent)}
      />
      <div className="min-w-0 flex-1 space-y-0.5">
        {title ? (
          <p className={cx("font-semibold", config.accent)}>{title}</p>
        ) : null}
        <div className="text-xs leading-relaxed">{children}</div>
      </div>
    </div>
  );
}

type EditorialMastheadProps = {
  title: ReactNode;
  subtitle?: string;
  edition?: string;
  stamp?: ReactNode;
  align?: "left" | "center";
  headingLevel?: "h1" | "h2";
  className?: string;
};

export function EditorialMasthead({
  title,
  subtitle,
  edition,
  stamp,
  align = "left",
  headingLevel = "h1",
  className,
}: EditorialMastheadProps) {
  const Heading = headingLevel;
  const isCentered = align === "center";

  return (
    <header
      className={cx(
        "flex w-full flex-col gap-3 border-y-4 border-double border-rule py-5",
        isCentered ? "items-center text-center" : "items-start text-left",
        className,
      )}
    >
      {edition || stamp ? (
        <div
          className={cx(
            "flex w-full flex-wrap items-center gap-3",
            isCentered ? "justify-center" : "justify-between",
          )}
        >
          {edition ? (
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
              {edition}
            </p>
          ) : null}
          {stamp}
        </div>
      ) : null}
      <Heading
        className={cx(
          "font-display font-bold tracking-tight text-paper",
          headingLevel === "h1"
            ? "text-4xl sm:text-5xl"
            : "text-2xl sm:text-3xl",
        )}
      >
        {title}
      </Heading>
      {subtitle ? (
        <p className="max-w-md text-sm leading-relaxed text-muted">
          {subtitle}
        </p>
      ) : null}
    </header>
  );
}

type LicenseDisclaimerFooterProps = {
  unofficialNotice: string;
  licenseNotice: string;
  licenseLinkLabel: string;
  licenseUrl: string;
  rightsNotice: string;
  termsHref?: string;
  termsLabel?: string;
  className?: string;
};

export function LicenseDisclaimerFooter({
  unofficialNotice,
  licenseNotice,
  licenseLinkLabel,
  licenseUrl,
  rightsNotice,
  termsHref = "/termos",
  termsLabel = "Termos e Cookies",
  className,
}: LicenseDisclaimerFooterProps) {
  return (
    <footer
      className={cx(
        "border-t border-[#2c1d21] bg-[#050506] px-4 py-1.5 text-center text-[11px] leading-snug text-muted",
        className,
      )}
    >
      <p className="mx-auto max-w-7xl">
        <span className="font-semibold text-paper">{unofficialNotice}</span>{" "}
        {licenseNotice}{" "}
        <a
          href={licenseUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-paper underline decoration-rule underline-offset-2 transition hover:text-hazard hover:decoration-hazard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
        >
          {licenseLinkLabel}
        </a>
        . {rightsNotice}{" "}
        <NextLink
          href={termsHref}
          className="font-medium text-paper underline decoration-rule underline-offset-2 transition hover:text-hazard hover:decoration-hazard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
        >
          {termsLabel}
        </NextLink>
        .
      </p>
    </footer>
  );
}
