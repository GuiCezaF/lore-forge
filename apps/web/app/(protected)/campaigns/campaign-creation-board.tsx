"use client";

import { FolderPlus, Package, Play, Skull, Users } from "lucide-react";
import { type FormEvent, useState } from "react";
import { cx } from "@/app/components/app-ui";

type CampaignCreationBoardProps = {
  name: string;
  description: string;
  isCreating: boolean;
  isStartingPlay: boolean;
  linkedCounts: {
    characters: number;
    monsters: number;
    items: number;
  };
  labels: {
    creating: string;
    newCampaign: string;
    name: string;
    descriptionLabel: string;
    cancel: string;
    createOnly: string;
    createAndPlay: string;
  };
  onNameChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onCancel: () => void;
  onSubmit: (shouldStartPlay: boolean) => Promise<void>;
};

export function CampaignCreationBoard({
  name,
  description,
  isCreating,
  isStartingPlay,
  linkedCounts,
  labels,
  onNameChange,
  onDescriptionChange,
  onCancel,
  onSubmit,
}: CampaignCreationBoardProps) {
  const [activeNode, setActiveNode] = useState<
    "case" | "links" | "launch" | null
  >(null);

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void onSubmit(false);
  }

  return (
    <form
      onSubmit={handleFormSubmit}
      aria-label={labels.newCampaign}
      className="campaign-board relative overflow-hidden p-4 sm:p-6"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block"
      >
        <path
          d="M 33 44 Q 50 28 67 28"
          className={cx(
            "campaign-board__thread",
            (activeNode === "case" || activeNode === "links") &&
              "campaign-board__thread--active",
          )}
        />
        <path
          d="M 33 56 Q 50 72 67 74"
          className={cx(
            "campaign-board__thread",
            (activeNode === "case" || activeNode === "launch") &&
              "campaign-board__thread--active",
          )}
        />
        <path
          d="M 78 44 Q 82 58 78 68"
          className={cx(
            "campaign-board__thread",
            (activeNode === "links" || activeNode === "launch") &&
              "campaign-board__thread--active",
          )}
        />
      </svg>

      <div className="relative z-10 grid gap-5 lg:grid-cols-12 lg:items-stretch">
        <section
          onMouseEnter={() => setActiveNode("case")}
          onMouseLeave={() => setActiveNode(null)}
          onFocus={() => setActiveNode("case")}
          className="campaign-board__node p-5 lg:col-span-6 lg:row-span-2"
        >
          <span aria-hidden="true" className="evidence-pin-accent" />
          <div className="pl-5">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#7a1622]">
              Nó 01 · {labels.creating}
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-[#1f1719]">
              {labels.newCampaign}
            </h2>
          </div>

          <div className="mt-4 space-y-4">
            <label htmlFor="campaign-board-name" className="block space-y-1.5">
              <span className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#4f4144]">
                {labels.name} *
              </span>
              <input
                id="campaign-board-name"
                type="text"
                required
                value={name}
                onChange={(event) => onNameChange(event.target.value)}
                placeholder="Ex.: O Eco da Estação Vazia"
                className="min-h-11 w-full rounded-sm border px-3 py-2 text-sm"
              />
            </label>

            <label
              htmlFor="campaign-board-description"
              className="block space-y-1.5"
            >
              <span className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#4f4144]">
                {labels.descriptionLabel}
              </span>
              <textarea
                id="campaign-board-description"
                rows={4}
                value={description}
                onChange={(event) => onDescriptionChange(event.target.value)}
                placeholder="Premissa inicial, local e gancho de investigação…"
                className="min-h-28 w-full rounded-sm border px-3 py-2 text-sm"
              />
            </label>
          </div>
        </section>

        <section
          onMouseEnter={() => setActiveNode("links")}
          onMouseLeave={() => setActiveNode(null)}
          onFocus={() => setActiveNode("links")}
          className="campaign-board__node campaign-board__node--secondary p-5 lg:col-span-6"
        >
          <span aria-hidden="true" className="evidence-pin-accent" />
          <p className="pl-5 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#7a1622]">
            Nó 02 · Vínculos da Mesa
          </p>
          <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-sm border border-[#766758] bg-[#f2e9e8] p-2.5">
              <Users
                className="mx-auto h-4 w-4 text-[#7a1622]"
                aria-hidden="true"
              />
              <dd className="mt-1 font-display text-xl font-bold text-[#1f1719]">
                {linkedCounts.characters}
              </dd>
              <dt className="font-mono text-[10px] uppercase text-[#4f4144]">
                Fichas
              </dt>
            </div>
            <div className="rounded-sm border border-[#766758] bg-[#f2e9e8] p-2.5">
              <Skull
                className="mx-auto h-4 w-4 text-[#7a1622]"
                aria-hidden="true"
              />
              <dd className="mt-1 font-display text-xl font-bold text-[#1f1719]">
                {linkedCounts.monsters}
              </dd>
              <dt className="font-mono text-[10px] uppercase text-[#4f4144]">
                Ameaças
              </dt>
            </div>
            <div className="rounded-sm border border-[#766758] bg-[#f2e9e8] p-2.5">
              <Package
                className="mx-auto h-4 w-4 text-[#7a1622]"
                aria-hidden="true"
              />
              <dd className="mt-1 font-display text-xl font-bold text-[#1f1719]">
                {linkedCounts.items}
              </dd>
              <dt className="font-mono text-[10px] uppercase text-[#4f4144]">
                Equipamentos
              </dt>
            </div>
          </dl>
          <p className="mt-3 text-xs text-[#3b2f32]">
            Convide agentes pelo hub da campanha após abrir o dossiê do caso.
          </p>
        </section>

        <section
          onMouseEnter={() => setActiveNode("launch")}
          onMouseLeave={() => setActiveNode(null)}
          onFocus={() => setActiveNode("launch")}
          className="campaign-board__node p-5 lg:col-span-6"
        >
          <span aria-hidden="true" className="evidence-pin-accent" />
          <p className="pl-5 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#7a1622]">
            Nó 03 · Abertura da Investigação
          </p>
          <p className="mt-2 text-xs text-[#4f4144]">
            Escolha entre abrir o hub para preparar pistas ou iniciar a sessão
            ao vivo imediatamente.
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={isCreating || isStartingPlay}
              onClick={() => void onSubmit(true)}
              className="evidence-stamp-button min-h-11 px-4 py-2 text-xs uppercase tracking-[0.08em]"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>
                {isStartingPlay ? "Iniciando…" : labels.createAndPlay}
              </span>
            </button>
            <button
              type="submit"
              disabled={isCreating || isStartingPlay}
              className="dossier-paper__nav-btn min-h-11 px-4 py-2 text-xs uppercase tracking-[0.08em]"
            >
              <FolderPlus className="h-4 w-4" aria-hidden="true" />
              <span>{isCreating ? "Criando…" : labels.createOnly}</span>
            </button>
            <button
              type="button"
              disabled={isCreating || isStartingPlay}
              onClick={onCancel}
              className="dossier-paper__nav-btn min-h-11 px-3 py-2 text-xs"
            >
              {labels.cancel}
            </button>
          </div>
        </section>
      </div>
    </form>
  );
}
