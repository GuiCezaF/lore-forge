"use client";

import {
  type ChangeEvent,
  type FormEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ArrowLeft, Eye, FilePlus2, Pencil, Save } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { apiFetch } from "@/lib/api-client";
import { getBrowserApiUrl } from "@/lib/api-url";
import { ClueDocument } from "./clue-document";
import { ClueEditor } from "./clue-editor";
import { ClueImagePreview } from "./clue-image-preview";
import {
  clueStyles,
  emptyClueContent,
  emptyTextClueDraft,
  type CampaignClue,
  type CampaignClueSummary,
  type ClueDraft,
  type ClueStyle,
  type ImageClueDraft,
  type TextClueDraft,
} from "./clue-types";

type ClueWorkspaceProps = { campaignId: string };
type MobilePanel = "edit" | "preview";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const supportedImageTypes = ["image/jpeg", "image/png", "image/webp"];

const styleLabels: Record<ClueStyle, string> = {
  "plain-document": "Documento simples",
  "handwritten-letter": "Carta manuscrita",
  "typewritten-report": "Relatório datilografado",
  "newspaper-clipping": "Recorte de jornal",
  "confidential-dossier": "Dossiê confidencial",
};

function toDraft(clue: CampaignClue): ClueDraft {
  const common = {
    gmLabel: clue.gmLabel,
    title: clue.title ?? "",
    privateNotes: clue.privateNotes ?? "",
  };
  if (clue.kind === "image") {
    return {
      ...common,
      kind: "image",
      altText: clue.altText,
      transcription: clue.transcription ?? "",
      file: null,
    };
  }
  return {
    ...common,
    kind: "text",
    style: clue.style,
    content: clue.content,
  };
}

function createImageDraft(draft: ClueDraft): ImageClueDraft {
  return {
    kind: "image",
    gmLabel: draft.gmLabel,
    title: draft.title,
    privateNotes: draft.privateNotes,
    altText: "",
    transcription: "",
    file: null,
  };
}

function createTextDraft(draft: ClueDraft): TextClueDraft {
  return {
    kind: "text",
    gmLabel: draft.gmLabel,
    title: draft.title,
    privateNotes: draft.privateNotes,
    style: "plain-document",
    content: emptyClueContent,
  };
}

function serializeDraft(draft: ClueDraft): string {
  if (draft.kind === "text") return JSON.stringify(draft);
  return JSON.stringify({
    ...draft,
    file: draft.file
      ? {
          name: draft.file.name,
          size: draft.file.size,
          type: draft.file.type,
          lastModified: draft.file.lastModified,
        }
      : null,
  });
}

function createTextPayload(draft: TextClueDraft) {
  return {
    kind: "text" as const,
    gmLabel: draft.gmLabel,
    title: draft.title.trim() || null,
    privateNotes: draft.privateNotes.trim() || null,
    style: draft.style,
    content: draft.content,
  };
}

function createImagePayload(draft: ImageClueDraft): FormData {
  const payload = new FormData();
  payload.set("kind", "image");
  payload.set("gmLabel", draft.gmLabel);
  payload.set("title", draft.title.trim());
  payload.set("privateNotes", draft.privateNotes.trim());
  payload.set("altText", draft.altText);
  payload.set("transcription", draft.transcription.trim());
  if (draft.file) payload.set("file", draft.file);
  return payload;
}

export function ClueWorkspace({ campaignId }: ClueWorkspaceProps) {
  const router = useRouter();
  const apiUrl = getBrowserApiUrl();
  const previewRequestId = useRef(0);
  const [clues, setClues] = useState<CampaignClueSummary[]>([]);
  const [selectedClue, setSelectedClue] = useState<CampaignClue | null>(null);
  const [draft, setDraft] = useState<ClueDraft>(emptyTextClueDraft);
  const [savedDraft, setSavedDraft] = useState<ClueDraft>(emptyTextClueDraft);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [isComposing, setIsComposing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [mobilePanel, setMobilePanel] = useState<MobilePanel>("edit");
  const isDirty = useMemo(
    () => serializeDraft(draft) !== serializeDraft(savedDraft),
    [draft, savedDraft],
  );

  useEffect(() => {
    async function loadClues() {
      setIsLoading(true);
      setError("");
      try {
        const response = await apiFetch(
          `${apiUrl}/campaigns/${campaignId}/clues`,
        );
        if (!response.ok) {
          throw new Error("Não foi possível carregar as pistas.");
        }
        setClues((await response.json()) as CampaignClueSummary[]);
      } catch (loadError) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Não foi possível carregar as pistas.",
        );
      } finally {
        setIsLoading(false);
      }
    }
    void loadClues();
  }, [apiUrl, campaignId]);

  useEffect(() => {
    return () => {
      if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    };
  }, [imagePreviewUrl]);

  useEffect(() => {
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!isDirty) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [isDirty]);

  useEffect(() => {
    const confirmInternalNavigation = (event: MouseEvent) => {
      if (!isDirty || event.defaultPrevented || event.button !== 0) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const link = target.closest("a[href]");
      if (
        !(link instanceof HTMLAnchorElement) ||
        link.target === "_blank" ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey
      ) {
        return;
      }
      if (!window.confirm("Há alterações não salvas. Deseja descartá-las?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    document.addEventListener("click", confirmInternalNavigation, true);
    return () =>
      document.removeEventListener("click", confirmInternalNavigation, true);
  }, [isDirty]);

  function shouldDiscardChanges(): boolean {
    return (
      !isDirty ||
      window.confirm("Há alterações não salvas. Deseja descartá-las?")
    );
  }

  async function loadSavedImagePreview(clueId: string): Promise<void> {
    const requestId = ++previewRequestId.current;
    const response = await apiFetch(
      `${apiUrl}/campaigns/${campaignId}/clues/${clueId}/image`,
    );
    if (!response.ok) {
      throw new Error("Não foi possível carregar a imagem desta pista.");
    }
    const previewUrl = URL.createObjectURL(await response.blob());
    if (requestId !== previewRequestId.current) {
      URL.revokeObjectURL(previewUrl);
      return;
    }
    setImagePreviewUrl(previewUrl);
  }

  async function selectClue(clueId: string) {
    if (!shouldDiscardChanges()) return;
    previewRequestId.current += 1;
    setImagePreviewUrl(null);
    setError("");
    const response = await apiFetch(
      `${apiUrl}/campaigns/${campaignId}/clues/${clueId}`,
    );
    if (!response.ok) {
      setError("Não foi possível carregar esta pista.");
      return;
    }
    const clue = (await response.json()) as CampaignClue;
    const nextDraft = toDraft(clue);
    setSelectedClue(clue);
    setDraft(nextDraft);
    setSavedDraft(nextDraft);
    setIsComposing(true);
    setMobilePanel("edit");
    if (clue.kind === "image") {
      try {
        await loadSavedImagePreview(clue.id);
      } catch (previewError) {
        setError(
          previewError instanceof Error
            ? previewError.message
            : "Não foi possível carregar a imagem desta pista.",
        );
      }
    }
  }

  function createClue() {
    if (!shouldDiscardChanges()) return;
    previewRequestId.current += 1;
    setImagePreviewUrl(null);
    setSelectedClue(null);
    setDraft(emptyTextClueDraft);
    setSavedDraft(emptyTextClueDraft);
    setIsComposing(true);
    setMobilePanel("edit");
    setError("");
  }

  function cancelComposition() {
    if (!shouldDiscardChanges()) return;
    previewRequestId.current += 1;
    setImagePreviewUrl(null);
    setSelectedClue(null);
    setDraft(emptyTextClueDraft);
    setSavedDraft(emptyTextClueDraft);
    setIsComposing(false);
    setError("");
  }

  function changeKind(kind: ClueDraft["kind"]) {
    if (kind === draft.kind) return;
    previewRequestId.current += 1;
    setImagePreviewUrl(null);
    if (kind === "text") {
      const nextDraft =
        selectedClue?.kind === "text"
          ? toDraft(selectedClue)
          : createTextDraft(draft);
      setDraft(nextDraft);
      return;
    }
    const nextDraft =
      selectedClue?.kind === "image"
        ? toDraft(selectedClue)
        : createImageDraft(draft);
    setDraft(nextDraft);
    if (selectedClue?.kind === "image") {
      void loadSavedImagePreview(selectedClue.id).catch(() => {
        setError("Não foi possível carregar a imagem desta pista.");
      });
    }
  }

  function selectImage(event: ChangeEvent<HTMLInputElement>) {
    if (draft.kind !== "image") return;
    const file = event.target.files?.[0] ?? null;
    if (!file) return;
    if (
      file.size > MAX_IMAGE_BYTES ||
      !supportedImageTypes.includes(file.type)
    ) {
      event.target.value = "";
      setError("Selecione uma imagem JPEG, PNG ou WebP de até 10 MiB.");
      return;
    }
    previewRequestId.current += 1;
    setError("");
    setDraft({ ...draft, file });
    setImagePreviewUrl(URL.createObjectURL(file));
  }

  async function saveClue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      draft.kind === "image" &&
      !draft.file &&
      selectedClue?.kind !== "image"
    ) {
      setError("Selecione uma imagem para esta pista.");
      return;
    }
    setIsSaving(true);
    setError("");
    const isUpdating = selectedClue !== null;
    const url = isUpdating
      ? `${apiUrl}/campaigns/${campaignId}/clues/${selectedClue.id}`
      : `${apiUrl}/campaigns/${campaignId}/clues`;
    const request =
      draft.kind === "text"
        ? {
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(createTextPayload(draft)),
          }
        : { body: createImagePayload(draft) };
    try {
      const response = await apiFetch(url, {
        method: isUpdating ? "PUT" : "POST",
        ...request,
      });
      if (!response.ok) {
        throw new Error(
          "Não foi possível salvar a pista. Verifique os campos e tente novamente.",
        );
      }
      const clue = (await response.json()) as CampaignClue;
      setClues((current) =>
        [clue, ...current.filter((item) => item.id !== clue.id)].sort(
          (left, right) => right.updatedAt.localeCompare(left.updatedAt),
        ),
      );
      previewRequestId.current += 1;
      setImagePreviewUrl(null);
      setSelectedClue(null);
      setDraft(emptyTextClueDraft);
      setSavedDraft(emptyTextClueDraft);
      setIsComposing(false);
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Não foi possível salvar a pista.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  function leaveWorkspace() {
    if (!shouldDiscardChanges()) return;
    router.push("/campaigns");
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-6 py-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={leaveWorkspace}
            className="mb-3 inline-flex min-h-8 items-center gap-1 font-mono text-xs uppercase tracking-[0.16em] text-muted transition hover:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
          >
            <ArrowLeft className="h-3 w-3" />
            Campanhas
          </button>
          <h1 className="font-display text-3xl font-bold text-paper">
            Gerenciar pistas
          </h1>
          <p className="mt-1 text-sm text-muted">
            Crie textos e imagens privadas para revelar durante a campanha.
          </p>
        </div>
        <button
          type="button"
          onClick={createClue}
          className="inline-flex min-h-10 items-center gap-2 rounded-sm border border-[#5b1b25] bg-blood-deep px-4 py-2 text-sm font-semibold text-paper shadow-[2px_2px_0_var(--void)] transition hover:bg-blood-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
        >
          <FilePlus2 className="h-4 w-4" />
          Nova pista
        </button>
      </div>
      {error ? (
        <p
          role="alert"
          className="rounded-sm border border-blood bg-ink p-3 text-sm text-blood"
        >
          {error}
        </p>
      ) : null}
      {!isComposing ? (
        <section className="evidence-dossier-surface overflow-hidden rounded-sm">
          <div className="evidence-dossier-header border-b border-rule px-5 py-4">
            <h2 className="font-display text-xl font-semibold text-paper">
              Coleção
            </h2>
          </div>
          <div className="p-5">
            {isLoading ? (
              <p className="text-sm text-muted">Carregando pistas…</p>
            ) : clues.length === 0 ? (
              <p className="text-sm text-muted">Nenhuma pista criada ainda.</p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {clues.map((clue) => (
                  <li key={clue.id}>
                    <button
                      type="button"
                      onClick={() => void selectClue(clue.id)}
                      className="w-full rounded-sm border border-rule bg-ink p-4 text-left transition hover:border-blood focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-mono text-xs uppercase tracking-[0.16em] text-blood">
                          {clue.gmLabel}
                        </span>
                        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                          {clue.kind === "text"
                            ? styleLabels[clue.style]
                            : "Imagem"}
                        </span>
                      </div>
                      <h3 className="mt-3 font-display text-lg font-semibold text-paper">
                        {clue.title || "Sem título"}
                      </h3>
                      <p className="mt-2 text-xs text-muted">
                        Atualizada em{" "}
                        {new Date(clue.updatedAt).toLocaleDateString("pt-BR")}
                      </p>
                      {clue.kind === "text" && clue.custody && (
                        <p className="mt-2 text-xs text-hazard">
                          {clue.custody.characterName
                            ? `Com ${clue.custody.characterName}${clue.custody.isDormant ? " (dormente)" : ""}`
                            : "Sob custódia do Mestre"}
                        </p>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      ) : (
        <form onSubmit={saveClue} className="space-y-5">
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <section
              className={`space-y-4 ${mobilePanel === "preview" ? "hidden lg:block" : "block"}`}
            >
              <div className="evidence-dossier-surface space-y-4 rounded-sm p-5">
                <div className="flex items-center gap-2 text-sm font-medium text-paper">
                  <Pencil className="h-4 w-4 text-blood" />
                  Dados do mestre
                </div>
                <fieldset>
                  <legend className="mb-2 font-mono text-xs uppercase tracking-[0.16em] text-muted">
                    Modalidade
                  </legend>
                  <div className="grid grid-cols-2 gap-2">
                    {(["text", "image"] as const).map((kind) => (
                      <button
                        key={kind}
                        type="button"
                        aria-pressed={draft.kind === kind}
                        onClick={() => changeKind(kind)}
                        className="rounded-sm border border-rule bg-ink px-3 py-2 text-sm text-paper transition hover:border-hazard aria-pressed:border-blood aria-pressed:bg-dossier aria-pressed:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
                      >
                        {kind === "text" ? "Texto" : "Imagem"}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <label className="block space-y-1">
                  <span className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
                    Label privada
                  </span>
                  <input
                    required
                    minLength={1}
                    maxLength={120}
                    value={draft.gmLabel}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        gmLabel: event.target.value,
                      }))
                    }
                    className="w-full rounded-sm border border-rule bg-dossier px-3 py-2 text-sm text-paper outline-none transition placeholder:text-muted focus:border-hazard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
                    Título da pista
                  </span>
                  <input
                    maxLength={200}
                    value={draft.title}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        title: event.target.value,
                      }))
                    }
                    className="w-full rounded-sm border border-rule bg-dossier px-3 py-2 text-sm text-paper outline-none transition placeholder:text-muted focus:border-hazard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
                  />
                </label>
                {draft.kind === "text" ? (
                  <label className="block space-y-1">
                    <span className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
                      Estilo
                    </span>
                    <select
                      value={draft.style}
                      onChange={(event) =>
                        setDraft({
                          ...draft,
                          style: event.target.value as ClueStyle,
                        })
                      }
                      className="w-full rounded-sm border border-rule bg-dossier px-3 py-2 text-sm text-paper outline-none transition focus:border-hazard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
                    >
                      {clueStyles.map((style) => (
                        <option value={style} key={style}>
                          {styleLabels[style]}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <>
                    <label className="block space-y-1">
                      <span className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
                        Imagem (JPEG, PNG ou WebP; até 10 MiB)
                      </span>
                      <input
                        key={`${selectedClue?.id ?? "new"}-${draft.kind}`}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        required={selectedClue?.kind !== "image"}
                        onChange={selectImage}
                        className="block w-full text-sm text-muted file:mr-3 file:rounded-sm file:border file:border-rule file:bg-dossier file:px-3 file:py-2 file:font-mono file:text-xs file:font-semibold file:uppercase file:text-paper"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
                        Descrição alternativa
                      </span>
                      <textarea
                        required
                        minLength={1}
                        maxLength={2000}
                        value={draft.altText}
                        onChange={(event) =>
                          setDraft({ ...draft, altText: event.target.value })
                        }
                        className="min-h-24 w-full rounded-sm border border-rule bg-dossier px-3 py-2 text-sm text-paper outline-none transition placeholder:text-muted focus:border-hazard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
                        Transcrição (opcional)
                      </span>
                      <textarea
                        maxLength={50000}
                        value={draft.transcription}
                        onChange={(event) =>
                          setDraft({
                            ...draft,
                            transcription: event.target.value,
                          })
                        }
                        className="min-h-28 w-full rounded-sm border border-rule bg-dossier px-3 py-2 text-sm text-paper outline-none transition placeholder:text-muted focus:border-hazard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
                      />
                    </label>
                  </>
                )}
                <label className="block space-y-1">
                  <span className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
                    Notas privadas
                  </span>
                  <textarea
                    maxLength={10000}
                    value={draft.privateNotes}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        privateNotes: event.target.value,
                      }))
                    }
                    className="min-h-28 w-full rounded-sm border border-rule bg-dossier px-3 py-2 text-sm text-paper outline-none transition placeholder:text-muted focus:border-hazard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
                  />
                </label>
              </div>
              {draft.kind === "text" ? (
                <ClueEditor
                  key={`${selectedClue?.id ?? "new"}-text`}
                  content={draft.content}
                  onChange={(content) => setDraft({ ...draft, content })}
                />
              ) : null}
            </section>
            <section
              className={`${mobilePanel === "edit" ? "hidden lg:block" : "block"}`}
            >
              <div className="mb-2 flex items-center gap-2 text-sm font-medium text-paper">
                <Eye className="h-4 w-4 text-blood" />
                Prévia da pista
              </div>
              {draft.kind === "text" ? (
                <ClueDocument
                  title={draft.title.trim() || null}
                  content={draft.content}
                  style={draft.style}
                />
              ) : (
                <ClueImagePreview
                  title={draft.title.trim() || null}
                  imageUrl={imagePreviewUrl}
                  altText={draft.altText}
                  transcription={draft.transcription.trim() || null}
                />
              )}
            </section>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-rule pt-4">
            <button
              type="button"
              onClick={cancelComposition}
              className="font-mono text-xs uppercase tracking-[0.16em] text-muted transition hover:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
            >
              Cancelar
            </button>
            <button
              disabled={isSaving}
              className="inline-flex min-h-10 items-center gap-2 rounded-sm border border-[#5b1b25] bg-blood-deep px-4 py-2 text-sm font-semibold text-paper shadow-[2px_2px_0_var(--void)] transition hover:bg-blood-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {isSaving ? "Salvando…" : "Salvar pista"}
            </button>
          </div>
          <div className="fixed inset-x-0 bottom-0 z-40 flex border-t border-rule bg-ink p-2 lg:hidden">
            <button
              type="button"
              aria-pressed={mobilePanel === "edit"}
              onClick={() => setMobilePanel("edit")}
              className="flex-1 rounded-sm px-3 py-2 text-sm text-muted transition hover:text-paper aria-pressed:bg-dossier aria-pressed:text-paper"
            >
              Editar
            </button>
            <button
              type="button"
              aria-pressed={mobilePanel === "preview"}
              onClick={() => setMobilePanel("preview")}
              className="flex-1 rounded-sm px-3 py-2 text-sm text-muted transition hover:text-paper aria-pressed:bg-dossier aria-pressed:text-paper"
            >
              Prévia
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
