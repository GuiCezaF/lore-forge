"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import {
  Compass,
  Eye,
  Fingerprint,
  MapPin,
  Package,
  Skull,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";

type EvidencePaperId = "campaigns" | "characters" | "monsters" | "items";

type EvidencePaper = {
  id: EvidencePaperId;
  sectionLabel: string;
  title: string;
  note: string;
  mark: string;
  stamp: string;
  href: string;
  icon: LucideIcon;
  paperClass: string;
  placementClass: string;
  hasTape?: boolean;
};

const TEAR_NAVIGATION_DELAY_MS = 480;

const EVIDENCE_PAPERS: EvidencePaper[] = [
  {
    id: "campaigns",
    sectionLabel: "Campanhas",
    title: "O sino tocou sem ninguém por perto",
    note: "Moradores deixaram as casas antes do amanhecer. Acompanhe os casos e sessões em aberto.",
    mark: "Recorte · 14/06",
    stamp: "Em aberto",
    href: "/campaigns",
    icon: Eye,
    paperClass:
      "border border-[#6f3e44] border-t-4 border-t-[#9d1d2b] bg-[#c7bcb5] text-[#1f1719]",
    placementClass: "lg:mt-0",
    hasTape: true,
  },
  {
    id: "characters",
    sectionLabel: "Fichas",
    title: "Testemunha 04",
    note: "Identidade, NEX e depoimento sob sigilo. Investigue e atualize seu personagem.",
    mark: "Ficha de campo · cópia",
    stamp: "Sigilo",
    href: "/characters",
    icon: Fingerprint,
    paperClass: "border border-[#6d686b] bg-[#c2c0bf] text-[#1a191c]",
    placementClass: "sm:mt-10 lg:mt-4",
  },
  {
    id: "monsters",
    sectionLabel: "Ameaças",
    title: "Não responda quando ouvir seu nome.",
    note: "A anotação apareceu na porta por dentro. Consulte o arquivo restrito de criaturas.",
    mark: "Nota sem assinatura",
    stamp: "Perigo",
    href: "/monsters",
    icon: Skull,
    paperClass:
      "border border-[#7e3842] border-l-4 border-l-[#a51c2d] bg-[#bda9ab] text-[#241417]",
    placementClass: "lg:mt-0",
  },
  {
    id: "items",
    sectionLabel: "Equipamentos",
    title: "Prédio interditado",
    note: "Última movimentação às 03:17 no setor norte. Artefatos e objetos recolhidos na cena.",
    mark: "Inventário · setor norte",
    stamp: "Lacrado",
    href: "/items",
    icon: Package,
    paperClass: "border border-[#5c6367] bg-[#aeb3b5] text-[#15191b]",
    placementClass: "sm:mt-6 lg:mt-3",
    hasTape: true,
  },
];

const THREAD_CONNECTIONS: Array<{
  id: string;
  from: EvidencePaperId;
  to: EvidencePaperId;
  path: string;
}> = [
  {
    id: "campaigns-characters",
    from: "campaigns",
    to: "characters",
    path: "M 26 24 Q 50 30 74 28",
  },
  {
    id: "campaigns-monsters",
    from: "campaigns",
    to: "monsters",
    path: "M 26 24 Q 23 48 26 70",
  },
  {
    id: "characters-items",
    from: "characters",
    to: "items",
    path: "M 74 28 Q 77 50 74 72",
  },
  {
    id: "campaigns-items",
    from: "campaigns",
    to: "items",
    path: "M 26 24 Q 51 54 74 72",
  },
  {
    id: "monsters-items",
    from: "monsters",
    to: "items",
    path: "M 26 70 Q 50 76 74 72",
  },
];

function LicenseLine({ compact = false }: { compact?: boolean }) {
  const t = useTranslations("license");
  return (
    <p
      className={`evidence-desk-license border-t border-rule/40 text-center text-[11px] leading-snug text-muted ${
        compact ? "mt-4 pt-2" : "mt-8 pt-3"
      }`}
    >
      <span className="font-semibold text-paper">{t("unofficial")}</span>{" "}
      {t("community")}{" "}
      <a
        className="font-medium text-paper underline underline-offset-2"
        href={t("url")}
        target="_blank"
        rel="noopener noreferrer"
      >
        {t("linkLabel")}
      </a>
      . {t("rights")}
    </p>
  );
}

function PaperContent({ item }: { item: EvidencePaper }) {
  const Icon = item.icon;
  return (
    <>
      {item.hasTape ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-2 right-4 h-4 w-12 rotate-[6deg] bg-[#d8cbb8]/65 shadow-sm"
        />
      ) : null}

      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center border border-[#7a1622]/35 bg-[#7a1622]/10 text-[#7a1622]">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.16em] opacity-65">
              {item.mark}
            </p>
            <h2 className="font-display text-2xl font-bold leading-none tracking-tight sm:text-[1.75rem]">
              {item.sectionLabel}
            </h2>
          </div>
        </div>
        <span className="shrink-0 border border-[#7a1622]/55 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-widest text-[#7a1622]">
          {item.stamp}
        </span>
      </div>

      <div className="mt-4 border-t border-current/15 pt-3">
        <p className="font-display text-base font-semibold leading-snug opacity-90">
          {item.title}
        </p>
        <p className="mt-1.5 text-xs leading-relaxed opacity-80">{item.note}</p>
      </div>

      <div
        aria-hidden="true"
        className="mt-4 flex items-center justify-between border-t border-dashed border-current/25 pt-2 font-mono text-[9px] uppercase tracking-[0.16em] opacity-55 transition-opacity duration-200 group-hover:opacity-85"
      >
        <span>Dossiê confidencial</span>
        <span>Ref. 007</span>
      </div>
    </>
  );
}

/**
 * Interactive investigation board home workspace where pinned case papers act as navigation controls.
 */
export function EvidenceDesk() {
  const router = useRouter();
  const [activePaperId, setActivePaperId] = useState<EvidencePaperId | null>(
    null,
  );
  const [tearingId, setTearingId] = useState<EvidencePaperId | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  function handlePaperClick(
    event: MouseEvent<HTMLAnchorElement>,
    item: EvidencePaper,
  ) {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return;
    }

    event.preventDefault();

    if (tearingId !== null) {
      return;
    }

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
      router.push(item.href);
      return;
    }

    setTearingId(item.id);
    timerRef.current = window.setTimeout(() => {
      router.push(item.href);
    }, TEAR_NAVIGATION_DELAY_MS);
  }

  return (
    <div className="prototype-board-shell evidence-desk-shell relative flex min-h-[calc(100svh-4.5rem)] w-full flex-1 flex-col overflow-hidden bg-[#040405] px-3 pb-14 pt-3 sm:px-6 sm:pb-12 sm:pt-4 lg:px-8">
      <div className="evidence-board-surface evidence-desk-board relative flex min-h-0 flex-1 flex-col justify-between overflow-hidden border-[10px] border-[#1d1718] p-4 sm:p-6 lg:p-8">
        {/* Corner metal frame brackets */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-1.5 top-1.5 z-20 h-4 w-4 border-l-2 border-t-2 border-[#4d4244]/70"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-1.5 top-1.5 z-20 h-4 w-4 border-r-2 border-t-2 border-[#4d4244]/70"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1.5 left-1.5 z-20 h-4 w-4 border-b-2 border-l-2 border-[#4d4244]/70"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1.5 right-1.5 z-20 h-4 w-4 border-b-2 border-r-2 border-[#4d4244]/70"
        />

        {/* Swinging dim overhead lamp */}
        <div
          aria-hidden="true"
          className="evidence-board-lamp pointer-events-none absolute -inset-12 z-0"
        />

        {/* Subtle occult ritual sigil etched into the dark board */}
        <svg
          aria-hidden="true"
          viewBox="0 0 200 200"
          className="pointer-events-none absolute left-1/2 top-1/2 z-0 h-[28rem] w-[28rem] -translate-x-1/2 -translate-y-1/2 text-[#b92434] opacity-[0.045]"
        >
          <circle
            cx="100"
            cy="100"
            r="84"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
          />
          <circle
            cx="100"
            cy="100"
            r="62"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.9"
            strokeDasharray="4 4"
          />
          <polygon
            points="100,20 172,145 28,145"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
          />
          <polygon
            points="100,180 172,55 28,55"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.8"
          />
        </svg>

        {/* Horror bloodstains & drips */}
        <div
          aria-hidden="true"
          className="horror-blood-pulse pointer-events-none absolute -right-10 -top-4 z-0 h-60 w-72 rotate-[-14deg] opacity-75 blur-[1px]"
          style={{
            backgroundImage:
              "radial-gradient(ellipse at center, rgba(145, 15, 31, .5), rgba(91, 8, 20, .28) 28%, rgba(47, 5, 12, .12) 52%, transparent 72%)",
          }}
        />
        <div
          aria-hidden="true"
          className="horror-blood-drip pointer-events-none absolute right-[16%] top-0 z-0 h-20 w-2.5 rounded-b-full bg-gradient-to-b from-[#9c1627] to-transparent"
        />
        <div
          aria-hidden="true"
          className="horror-blood-drip horror-blood-drip--late pointer-events-none absolute right-[21%] top-0 z-0 h-12 w-1.5 rounded-b-full bg-gradient-to-b from-[#7b121e] to-transparent"
        />
        <div
          aria-hidden="true"
          className="evidence-blood-mark evidence-blood-mark--lower-left"
        />
        <div
          aria-hidden="true"
          className="evidence-blood-mark evidence-blood-mark--right"
        />

        {/* Red investigation yarn connecting the pinned papers */}
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 z-[1] hidden h-full w-full sm:block"
        >
          {THREAD_CONNECTIONS.map((thread) => {
            const isActive =
              activePaperId === thread.from || activePaperId === thread.to;
            return (
              <path
                key={thread.id}
                d={thread.path}
                vectorEffect="non-scaling-stroke"
                className={`evidence-board-thread ${
                  isActive ? "evidence-board-thread--active" : ""
                }`}
              />
            );
          })}
        </svg>

        {/* Pinned case header strip */}
        <header className="evidence-desk-header relative z-10 mb-6 flex flex-wrap items-start justify-between gap-4">
          <div className="relative max-w-xl rotate-[-0.8deg] border border-[#3d2b2e] bg-[#161113]/92 px-4 py-3 shadow-[0_10px_24px_rgba(0,0,0,0.75)]">
            <span
              aria-hidden="true"
              className="absolute -top-2 left-4 h-3.5 w-10 rotate-[-4deg] bg-[#9c8c78]/45"
            />
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#e14250]">
              Caso aberto
            </p>
            <h1
              aria-label="LoreForge"
              className="mt-1 flex items-center gap-2.5 font-display text-2xl font-bold tracking-tight text-[#f2e9e8] sm:text-3xl lg:text-4xl"
            >
              <Compass
                className="h-6 w-6 shrink-0 text-[#e14250] sm:h-7 sm:w-7"
                aria-hidden="true"
              />
              <span>
                Lore<span className="text-[#e14250]">Forge</span>
              </span>
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-[#b2a4a6] sm:text-sm">
              As luzes se apagaram. Há marcas de sangue no corredor. Escolha uma
              pista abaixo para abrir o arquivo correspondente.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex rotate-[1.2deg] items-center gap-1.5 border border-[#542228] bg-[#1a0d10]/90 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-widest text-[#e65361] shadow-md">
              <MapPin className="h-3 w-3" aria-hidden="true" />
              Caso nº 007 / aberto
            </span>
            <span className="inline-flex rotate-[-1.1deg] items-center gap-1.5 border border-[#383336] bg-[#131113]/90 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-widest text-[#bfb2b4] shadow-md">
              <Users className="h-3 w-3" aria-hidden="true" />4 investigadores
            </span>
            <span className="rotate-[0.7deg] border border-[#9f2531] bg-[#250c10] px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#ef5260] shadow-md">
              Acesso restrito
            </span>
          </div>
        </header>

        {/* Pinned papers (the navigation buttons) */}
        <section
          aria-label="Arquivos do quadro de investigação"
          className={`evidence-desk-grid relative z-10 mx-auto grid w-full max-w-5xl flex-1 content-center gap-6 py-2 transition-opacity duration-300 sm:grid-cols-2 sm:gap-x-12 sm:gap-y-8 lg:gap-x-16 ${
            tearingId !== null ? "opacity-75" : "opacity-100"
          }`}
        >
          {EVIDENCE_PAPERS.map((item, index) => {
            const isTearing = tearingId === item.id;
            return (
              <div
                key={item.id}
                className={`evidence-hanger evidence-hanger--${index + 1} ${
                  item.placementClass
                } ${isTearing ? "evidence-hanger--tearing" : ""}`}
              >
                <a
                  href={item.href}
                  aria-busy={isTearing}
                  onMouseEnter={() => setActivePaperId(item.id)}
                  onMouseLeave={() =>
                    setActivePaperId((current) =>
                      current === item.id ? null : current,
                    )
                  }
                  onFocus={() => setActivePaperId(item.id)}
                  onBlur={() =>
                    setActivePaperId((current) =>
                      current === item.id ? null : current,
                    )
                  }
                  onClick={(event) => handlePaperClick(event, item)}
                  className={`prototype-evidence prototype-evidence--reveal evidence-desk-card group relative z-10 flex min-h-48 flex-col justify-between p-4 shadow-2xl shadow-black/80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ef5c69] ${
                    item.paperClass
                  } ${isTearing ? "pointer-events-none invisible" : ""}`}
                >
                  <PaperContent item={item} />
                </a>

                {isTearing ? (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-30"
                  >
                    <div
                      className={`prototype-evidence paper-tear-half paper-tear-half--top flex min-h-48 flex-col justify-between p-4 shadow-2xl shadow-black/80 ${item.paperClass}`}
                    >
                      <PaperContent item={item} />
                    </div>
                    <div
                      className={`prototype-evidence paper-tear-half paper-tear-half--bottom flex min-h-48 flex-col justify-between p-4 shadow-2xl shadow-black/80 ${item.paperClass}`}
                    >
                      <PaperContent item={item} />
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </section>

        <div className="relative z-10">
          <LicenseLine compact />
        </div>
      </div>
    </div>
  );
}
