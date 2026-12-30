"use client";

import Link from "next/link";
import { Eye, ShieldAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  EditorialMasthead,
  HazardBanner,
  StampBadge,
  cx,
  primaryButtonClassName,
} from "./app-ui";

type LandingHeroProps = {
  authUrl: string;
  bypassUrl: string;
  isDev: boolean;
  authError?: string;
};

type AuthErrorCode = "failed" | "missing" | "session" | "config" | "forbidden";

function isAuthErrorCode(value: string | undefined): value is AuthErrorCode {
  return (
    value === "failed" ||
    value === "missing" ||
    value === "session" ||
    value === "config" ||
    value === "forbidden"
  );
}

function GoogleLogo() {
  return (
    <svg
      aria-hidden="true"
      className="h-4 w-4"
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        fill="#4285F4"
        d="M43.611 20.083H42V20H24v8h11.303C33.655 32.057 29.326 35 24 35c-6.627 0-12-5.373-12-12s5.373-12 12-12c3.055 0 5.831 1.152 7.938 3.04l5.657-5.657C34.034 5.077 29.335 3 24 3 12.955 3 4 11.955 4 23s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917Z"
      />
      <path
        fill="#34A853"
        d="M6.306 14.691 12.88 19.5A11.99 11.99 0 0 1 24 11c3.054 0 5.83 1.152 7.938 3.04l5.657-5.657C34.034 5.077 29.335 3 24 3c-7.818 0-14.58 4.426-17.694 10.691Z"
      />
      <path
        fill="#FBBC05"
        d="M24 43c5.229 0 9.928-1.999 13.523-5.245l-6.24-5.271C29.226 34.217 26.8 35 24 35c-5.306 0-9.62-2.928-11.299-7.266l-6.53 5.02C9.259 38.645 16.038 43 24 43Z"
      />
      <path
        fill="#EA4335"
        d="M43.611 20.083H42V20H24v8h11.303a11.96 11.96 0 0 1-4.02 5.484l.003-.002 6.24 5.271C36.082 38.74 44 33 44 23c0-1.341-.138-2.65-.389-3.917Z"
      />
    </svg>
  );
}

export function LandingHero({
  authUrl,
  bypassUrl,
  isDev,
  authError,
}: LandingHeroProps) {
  const t = useTranslations("login");
  const authErrorMessage = isAuthErrorCode(authError)
    ? t(`authError.${authError}`)
    : null;

  return (
    <section className="evidence-dossier-surface relative mx-auto w-full max-w-lg rounded-sm border border-rule bg-ink p-8 text-paper shadow-2xl shadow-black/60 sm:p-10">
      <span aria-hidden="true" className="evidence-tape-accent" />
      <div className="flex flex-col items-center gap-7">
        <EditorialMasthead
          headingLevel="h1"
          align="center"
          edition={t("edition")}
          stamp={
            <StampBadge
              variant="danger"
              tilted
              icon={<Eye className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              {t("badge")}
            </StampBadge>
          }
          title={
            <>
              Lore<span className="text-blood">Forge</span>
            </>
          }
          subtitle={t("tagline")}
        />

        {authErrorMessage ? (
          <HazardBanner tone="error">{authErrorMessage}</HazardBanner>
        ) : null}

        <div className="flex w-full flex-col gap-3">
          <a
            href={authUrl}
            className={cx(primaryButtonClassName, "min-h-11 w-full")}
          >
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-sm bg-paper">
              <GoogleLogo />
            </span>
            <span>{t("signInGoogle")}</span>
          </a>

          {isDev ? (
            <a
              href={bypassUrl}
              className="flex min-h-10 w-full items-center justify-center gap-2 rounded-sm border border-hazard bg-hazard-deep px-4 py-2 text-xs font-semibold text-hazard transition hover:bg-dossier focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
            >
              <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t("devBypass")}</span>
            </a>
          ) : null}
        </div>

        <p className="text-center text-xs leading-relaxed text-muted">
          Ao acessar, você concorda com os{" "}
          <Link
            href="/termos"
            className="font-medium text-paper underline decoration-rule underline-offset-2 transition hover:text-hazard hover:decoration-hazard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
          >
            Termos de Uso e Política de Cookies
          </Link>
          .
        </p>
      </div>
    </section>
  );
}
