"use client";

import { useEffect, useState } from "react";
import {
  Compass,
  FolderOpen,
  Home as HomeIcon,
  LogOut,
  Package,
  Skull,
  User,
  Users,
} from "lucide-react";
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

function isActiveNavigationPath(pathname: string, href: string): boolean {
  return (
    pathname === href || (href !== "/home" && pathname.startsWith(`${href}/`))
  );
}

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
  const navigationItems = [
    { href: "/home", label: t("home"), Icon: HomeIcon },
    { href: "/campaigns", label: t("campaigns"), Icon: FolderOpen },
    { href: "/characters", label: t("characters"), Icon: Users },
    { href: "/monsters", label: t("monsters"), Icon: Skull },
    { href: "/items", label: t("items"), Icon: Package },
  ];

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
        className={`evidence-nav-rail sticky top-0 z-50 px-4 py-3 sm:px-6${
          isEvidenceBoardHome ? " evidence-home-header" : ""
        }`}
      >
        <div className="mx-auto flex w-full max-w-7xl min-w-0 flex-nowrap items-center gap-2 sm:gap-4">
          {!isEvidenceBoardHome ? (
            <>
              <Link
                href="/home"
                className="evidence-nav-brand flex min-h-10 shrink-0 items-center gap-2 rounded-sm px-2 transition-opacity hover:opacity-95"
              >
                <Compass
                  className="h-5 w-5 shrink-0 text-[#e7b9bd]"
                  aria-hidden="true"
                />
                <span className="font-display text-xl font-bold tracking-tight text-[#f2e9e8]">
                  Lore<span className="text-[#e7b9bd]">Forge</span>
                </span>
              </Link>

              <nav
                aria-label={t("primaryNav")}
                className="evidence-nav-tabs flex min-w-0 flex-1 flex-nowrap items-center gap-1 overflow-x-auto whitespace-nowrap border-0 p-0 font-mono text-xs uppercase tracking-wider"
              >
                {navigationItems.map(({ href, label, Icon }) => {
                  const isActive = isActiveNavigationPath(pathname, href);
                  return (
                    <Link
                      key={href}
                      href={href}
                      aria-current={isActive ? "page" : undefined}
                      className={`evidence-nav-tab inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-t-sm border-b-2 px-3 py-2 transition-colors ${
                        isActive
                          ? "evidence-nav-tab--active border-[#9d1d2b] text-white"
                          : "border-transparent text-[#c7bcb5] hover:bg-[#9d1d2b]/15 hover:text-white"
                      }`}
                    >
                      <Icon
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{label}</span>
                    </Link>
                  );
                })}
              </nav>
            </>
          ) : null}

          <div
            className={`evidence-nav-account flex shrink-0 items-center gap-2 sm:gap-3 ${
              isEvidenceBoardHome ? "ml-auto" : ""
            }`}
          >
            {user ? (
              <Link
                href="/profile?edit=1"
                className="evidence-nav-badge flex min-h-10 items-center gap-2 rounded-sm border border-transparent px-2 py-1 transition hover:border-[#5b1b25] hover:bg-[#14100e]"
              >
                {user.picture ? (
                  // External OAuth avatar URLs come from arbitrary provider hosts.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.picture}
                    alt={user.name}
                    className="h-8 w-8 rounded-sm border border-[#5b1b25] object-cover"
                  />
                ) : (
                  <div
                    className="flex h-8 w-8 items-center justify-center rounded-sm border border-[#5b1b25] bg-[#14100e] text-[#c7bcb5]"
                    aria-hidden="true"
                  >
                    <User className="h-4 w-4" />
                  </div>
                )}
                <div className="hidden flex-col border-l border-[#5b1b25] pl-2 text-left md:flex">
                  <span className="text-sm font-semibold text-[#f2e9e8]">
                    {user.name}
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#c7bcb5]">
                    {t("investigator")}
                  </span>
                </div>
              </Link>
            ) : null}

            <button
              type="button"
              onClick={handleLogout}
              aria-label={t("logout")}
              className="evidence-stamp-button inline-flex min-h-10 items-center gap-1.5 rounded-sm border border-[#5b1b25] bg-[#9d1d2b] px-3 text-xs font-semibold text-white transition hover:bg-[#7f1522]"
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
