"use client";

import { useEffect, useState } from "react";
import { Compass, Home as HomeIcon, LogOut, User } from "lucide-react";
import { useTranslations } from "next-intl";
import { Toaster } from "sonner";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { apiFetch } from "@/lib/api-client";
import { getBrowserApiUrl } from "@/lib/api-url";
import { LicenseDisclaimerFooter } from "@/app/components/app-ui";
import { EvidenceBoardShell } from "@/app/components/evidence-board-shell";

type AuthUser = {
  id: string;
  email: string;
  name: string;
  picture: string | null;
  role: string;
  plan: string;
};

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const t = useTranslations("layout");
  const tLicense = useTranslations("license");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const apiUrl = getBrowserApiUrl();
  const isEvidenceBoardHome = pathname === "/home";
  const isPlayWorkspace = /^\/campaigns\/[^/]+\/play\/?$/.test(pathname);
  const isFullBleedRoute = isEvidenceBoardHome || isPlayWorkspace;

  useEffect(() => {
    async function fetchUser() {
      try {
        const response = await apiFetch(`${apiUrl}/auth/me`, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
        });

        if (!response.ok) {
          setUser(null);
          router.push("/?auth=session");
          return;
        }

        const data = (await response.json()) as AuthUser;
        setUser(data);
      } catch {
        setUser(null);
        router.push("/?auth=session");
      } finally {
        setLoading(false);
      }
    }

    fetchUser();
  }, [apiUrl, router]);

  async function handleLogout() {
    try {
      await apiFetch(`${apiUrl}/auth/logout`, {
        method: "POST",
        credentials: "include",
      });
    } catch {
      // Logout failure still redirects back to the public entry page.
    }
    router.push("/");
  }

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-screen flex-col items-center justify-center gap-4 bg-void font-mono text-xs uppercase tracking-widest text-muted"
      >
        <div className="lf-spinner h-6 w-6" aria-hidden="true" />
        <span>{t("loading")}</span>
      </div>
    );
  }

  return (
    <div
      className={`flex min-h-screen flex-col font-sans text-paper ${
        isFullBleedRoute ? "bg-[#050506]" : "bg-void"
      }${isEvidenceBoardHome ? " evidence-home-viewport" : ""}`}
    >
      <a
        href="#main-content"
        className="visually-hidden fixed left-3 top-3 z-[60] rounded-sm border-2 border-hazard bg-ink px-4 py-2 text-sm font-semibold text-paper"
      >
        {t("skipToContent")}
      </a>

      <header
        className={`sticky top-0 z-50 border-b-2 border-double border-[#5b1b25] bg-[#050506]/95 px-4 py-3 backdrop-blur-sm sm:px-6${
          isEvidenceBoardHome ? " evidence-home-header" : ""
        }`}
      >
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-2">
          {!isEvidenceBoardHome ? (
            <>
              <div className="flex items-center gap-4 sm:gap-6">
                <Link
                  href="/home"
                  className="flex min-h-10 items-center gap-2 transition-opacity hover:opacity-90"
                >
                  <Compass
                    className="h-5 w-5 shrink-0 text-blood"
                    aria-hidden="true"
                  />
                  <span className="font-display text-xl font-bold tracking-tight text-paper">
                    Lore<span className="text-blood">Forge</span>
                  </span>
                </Link>
              </div>

              <nav
                aria-label={t("primaryNav")}
                className="order-3 flex w-full items-center gap-2 overflow-x-auto border-t border-rule/60 pt-1 font-mono text-xs uppercase tracking-wider text-muted sm:order-none sm:mr-auto sm:ml-4 sm:w-auto sm:border-t-0 sm:pt-0"
              >
                <Link
                  href="/home"
                  className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-sm border border-transparent px-3 text-muted transition hover:border-rule hover:bg-dossier hover:text-paper"
                >
                  <HomeIcon
                    className="h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{t("home")}</span>
                </Link>
              </nav>
            </>
          ) : null}

          <div
            className={`flex items-center gap-3 ${
              isEvidenceBoardHome ? "ml-auto" : ""
            }`}
          >
            {user ? (
              <Link
                href="/profile?edit=1"
                className="flex min-h-10 items-center gap-3 rounded-sm border border-transparent px-2 py-1 transition hover:border-rule hover:bg-dossier"
              >
                {user.picture ? (
                  // External OAuth avatar URLs come from arbitrary provider hosts.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.picture}
                    alt={user.name}
                    className="h-8 w-8 rounded-sm border border-rule object-cover"
                  />
                ) : (
                  <div className="flex h-8 w-8 items-center justify-center rounded-sm border border-rule bg-dossier text-muted">
                    <User className="h-4 w-4" aria-hidden="true" />
                  </div>
                )}
                <div className="hidden flex-col border-l border-rule/60 pl-3 text-left md:flex">
                  <span className="text-sm font-semibold text-paper">
                    {user.name}
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
                    {t("investigator")}
                  </span>
                </div>
              </Link>
            ) : null}

            <button
              type="button"
              onClick={handleLogout}
              aria-label={t("logout")}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-sm border border-rule bg-dossier px-3 text-xs font-semibold text-paper transition hover:border-blood hover:bg-ink hover:text-blood"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{t("logout")}</span>
            </button>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className={`flex w-full flex-1 flex-col ${
          isEvidenceBoardHome
            ? "evidence-home-main max-w-none bg-[#080708] p-0"
            : "max-w-none bg-[#050506] p-0"
        }`}
      >
        {isFullBleedRoute ? (
          children
        ) : (
          <EvidenceBoardShell className="flex-1">
            <div className="mx-auto flex w-full max-w-7xl min-w-0 flex-1 flex-col p-4 sm:p-8">
              {children}
            </div>
          </EvidenceBoardShell>
        )}
      </main>

      {isEvidenceBoardHome ? null : (
        <LicenseDisclaimerFooter
          unofficialNotice={tLicense("unofficial")}
          licenseNotice={tLicense("community")}
          licenseLinkLabel={tLicense("linkLabel")}
          licenseUrl={tLicense("url")}
          rightsNotice={tLicense("rights")}
        />
      )}

      <Toaster
        position="top-right"
        theme="dark"
        toastOptions={{
          classNames: {
            toast:
              "rounded-sm! border! border-rule! bg-dossier! text-paper! shadow-[3px_3px_0_var(--void)]! font-sans!",
            title: "text-sm! font-semibold! text-paper!",
            description: "text-xs! text-muted!",
            error: "border-blood! bg-ink! text-paper!",
            warning: "border-hazard! bg-hazard-deep! text-hazard!",
            success: "border-rule! bg-dossier! text-paper!",
            info: "border-rule! bg-dossier! text-paper!",
            actionButton:
              "rounded-sm! bg-blood-deep! px-3! py-1! text-xs! font-semibold! text-paper! hover:bg-blood-hover!",
            cancelButton:
              "rounded-sm! border! border-rule! bg-ink! px-3! py-1! text-xs! font-semibold! text-muted! hover:text-paper!",
          },
        }}
      />
    </div>
  );
}
