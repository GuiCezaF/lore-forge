"use client";

import { useEffect, useState } from "react";
import { ListPagination } from "@/app/components/list-pagination";
import { Link } from "@/i18n/navigation";
import { apiFetch } from "@/lib/api-client";
import { getBrowserApiUrl } from "@/lib/api-url";
import { useTranslations } from "next-intl";

type Character = {
  id: string;
  sourceCharacterId?: string | null;
  name: string;
  kind: "pc" | "npc";
  status: string;
  campaignId: string | null;
  campaignName?: string | null;
  campaignAttachedAt: string | null;
  nex: number;
};

const characterStatuses = new Set(["active", "draft", "archived", "inactive"]);
const CHARACTER_PAGE_SIZE = 12;

export default function CharactersPage() {
  const t = useTranslations("characters");
  const [characters, setCharacters] = useState<Character[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const apiUrl = getBrowserApiUrl();
  const loadErrorMessage = t("deleteFailed");
  const safePage = Math.min(
    page,
    Math.max(1, Math.ceil(characters.length / CHARACTER_PAGE_SIZE)),
  );
  const pageStart = (safePage - 1) * CHARACTER_PAGE_SIZE;
  const visibleCharacters = characters.slice(
    pageStart,
    pageStart + CHARACTER_PAGE_SIZE,
  );

  async function load() {
    setError("");
    try {
      const response = await apiFetch(`${apiUrl}/characters`);
      if (!response.ok) {
        setError(loadErrorMessage);
        return;
      }
      const responseCharacters = (await response.json()) as Character[];
      setCharacters(
        responseCharacters.filter((character) => character.kind === "pc"),
      );
    } catch {
      setError(loadErrorMessage);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let isCancelled = false;

    void (async () => {
      try {
        const response = await apiFetch(`${apiUrl}/characters`);
        if (isCancelled) return;
        if (!response.ok) {
          setError(loadErrorMessage);
          return;
        }
        const responseCharacters = (await response.json()) as Character[];
        if (isCancelled) return;
        setCharacters(
          responseCharacters.filter((character) => character.kind === "pc"),
        );
      } catch {
        if (!isCancelled) setError(loadErrorMessage);
      } finally {
        if (!isCancelled) setLoading(false);
      }
    })();

    return () => {
      isCancelled = true;
    };
  }, [apiUrl, loadErrorMessage]);

  function clearDraftIfMatching(characterId: string) {
    const raw = sessionStorage.getItem("lore-forge:pc-creator-draft:v1");
    if (!raw) return;
    try {
      if ((JSON.parse(raw) as { id?: string }).id === characterId)
        sessionStorage.removeItem("lore-forge:pc-creator-draft:v1");
    } catch {
      sessionStorage.removeItem("lore-forge:pc-creator-draft:v1");
    }
  }
  async function deleteCharacter(character: Character) {
    if (!window.confirm(t("deleteConfirm", { name: character.name }))) return;
    setDeletingId(character.id);
    const response = await apiFetch(`${apiUrl}/characters/${character.id}`, {
      method: "DELETE",
    });
    if (response.ok) {
      clearDraftIfMatching(character.id);
      setCharacters((current) =>
        current.filter((item) => item.id !== character.id),
      );
    } else {
      setError(
        response.status === 409 ? t("deleteAttached") : t("deleteFailed"),
      );
      await load();
    }
    setDeletingId(null);
  }

  const renderCharacter = (character: Character) => (
    <article
      key={character.id}
      className="evidence-dossier-surface dossier-card-folder p-5 transition hover:border-blood"
    >
      <Link href={`/characters/${character.id}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-sm border border-rule px-2 py-1 text-[10px] uppercase tracking-wider text-muted">
              {t("pc")}
            </span>
            {character.sourceCharacterId ? (
              <span className="rounded-sm border border-blood px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-blood">
                {t("copyBadgeShort")}
              </span>
            ) : null}
          </div>
          <span className="text-xs text-muted">
            {t("nexValue", { value: character.nex })}
          </span>
        </div>
        <h2 className="mt-4 font-serif text-xl text-paper">{character.name}</h2>
        <p className="mt-1 text-sm text-muted">
          {character.campaignId
            ? (character.campaignName ?? t("campaignSheet"))
            : t("unassigned")}
        </p>
        <p className="mt-4 text-xs uppercase tracking-widest text-muted">
          {characterStatuses.has(character.status)
            ? t(`status.${character.status}`)
            : character.status}
        </p>
      </Link>
      {!character.campaignId && !character.campaignAttachedAt ? (
        <button
          type="button"
          disabled={deletingId === character.id}
          onClick={() => void deleteCharacter(character)}
          className="mt-4 rounded-sm border border-blood bg-ink px-3 py-2 text-sm font-semibold text-blood transition hover:bg-dossier focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {deletingId === character.id ? t("deleting") : t("delete")}
        </button>
      ) : null}
    </article>
  );

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-6 py-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-blood">
            {t("badge")}
          </p>
          <h1 className="mt-1 font-serif text-3xl text-paper">{t("title")}</h1>
          <p className="mt-2 text-sm text-muted">{t("description")}</p>
        </div>
        <Link
          href="/characters/new"
          className="inline-flex min-h-10 items-center justify-center rounded-sm border border-[#5b1b25] bg-blood-deep px-4 py-2 text-sm font-semibold text-paper shadow-[2px_2px_0_var(--void)] transition hover:bg-blood-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
        >
          {t("createPc")}
        </Link>
      </div>
      {error ? (
        <p className="text-sm text-blood" role="alert">
          {error}
        </p>
      ) : null}
      {loading ? (
        <p className="text-sm text-muted">{t("loading")}</p>
      ) : (
        <section className="grid gap-4">
          <h2 className="font-mono text-sm font-semibold uppercase tracking-[0.16em] text-muted">
            {t("pc")}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleCharacters.map(renderCharacter)}
          </div>
          <ListPagination
            currentPage={safePage}
            totalItems={characters.length}
            pageSize={CHARACTER_PAGE_SIZE}
            onPageChange={setPage}
            itemLabel="fichas"
            variant="board"
          />
        </section>
      )}
    </div>
  );
}
