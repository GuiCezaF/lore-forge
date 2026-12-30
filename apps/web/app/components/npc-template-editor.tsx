"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  EditorialMasthead,
  HazardBanner,
  PageBackLink,
  StampBadge,
  dangerButtonClassName,
  fieldCaptionClassName,
  fieldLabelClassName,
  inputClassName,
  pageClassName,
  secondaryButtonClassName,
  selectClassName,
  textareaClassName,
} from "@/app/components/app-ui";
import { DossierBookShell } from "@/app/components/dossier-book-shell";
import { PatentSummaryCard } from "@/app/components/patent-summary-card";
import { useRouter } from "@/i18n/navigation";
import { apiFetch } from "@/lib/api-client";
import { getBrowserApiUrl } from "@/lib/api-url";
import { NpcEditorThreatSection } from "./npc-editor-threat-section";
import {
  NPC_DRAFT_STORAGE_KEY,
  NPC_NARRATIVE_FIELDS,
  type NpcEditorValues,
  type RawNpcCharacterResponse,
  normalizeNpcValues,
  validateNpcValues,
} from "./npc-editor-types";

type DraftStatus = "local" | "saving" | "saved" | "offline";

export function NpcSheetEditor({
  templateId,
  npcId,
  initialValues,
}: {
  templateId?: string;
  npcId?: string;
  initialValues?: RawNpcCharacterResponse;
}) {
  const t = useTranslations("npc");
  const router = useRouter();
  const apiUrl = getBrowserApiUrl();
  const [values, setValues] = useState<NpcEditorValues>(() =>
    normalizeNpcValues(initialValues),
  );
  const [id, setId] = useState(templateId ?? npcId ?? "");
  const [status, setStatus] = useState<DraftStatus>("local");
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [saveError, setSaveError] = useState(false);
  const [isConfirmingArchive, setIsConfirmingArchive] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [activePageIndex, setActivePageIndex] = useState(0);
  const hasHydratedLocal = useRef(false);
  const hasUserEdited = useRef(false);
  const sequence = useRef(0);

  useEffect(() => {
    if (templateId || npcId || hasHydratedLocal.current) return;
    hasHydratedLocal.current = true;
    const saved = sessionStorage.getItem(NPC_DRAFT_STORAGE_KEY);
    if (!saved) return;
    try {
      const local = JSON.parse(saved) as {
        id?: string;
        values: RawNpcCharacterResponse;
      };
      const timer = window.setTimeout(() => {
        if (local.id) setId(local.id);
        if (local.values) setValues(normalizeNpcValues(local.values));
      }, 0);
      return () => window.clearTimeout(timer);
    } catch {
      sessionStorage.removeItem(NPC_DRAFT_STORAGE_KEY);
    }
  }, [templateId, npcId]);

  useEffect(() => {
    if (templateId || npcId || !hasUserEdited.current) return;
    const timer = window.setTimeout(() => {
      const request = ++sequence.current;
      sessionStorage.setItem(
        NPC_DRAFT_STORAGE_KEY,
        JSON.stringify({ id, values }),
      );
      setStatus("saving");
      const save = id
        ? apiFetch(`${apiUrl}/characters/${id}/draft`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...values,
              imageAssetId: values.imageAssetId || null,
            }),
          })
        : apiFetch(`${apiUrl}/characters/npcs/drafts`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...values,
              imageAssetId: values.imageAssetId || null,
            }),
          });
      void save
        .then(async (response) => {
          if (request !== sequence.current) return;
          if (!response.ok) {
            setStatus("offline");
            return;
          }
          const saved = (await response.json()) as { id: string };
          setId(saved.id);
          sessionStorage.setItem(
            NPC_DRAFT_STORAGE_KEY,
            JSON.stringify({ id: saved.id, values }),
          );
          setStatus("saved");
        })
        .catch(() => {
          if (request === sequence.current) setStatus("offline");
        });
    }, 600);
    return () => clearTimeout(timer);
  }, [apiUrl, id, templateId, npcId, values]);

  function updateField<K extends keyof NpcEditorValues>(
    field: K,
    value: NpcEditorValues[K],
  ) {
    hasUserEdited.current = true;
    setValues((current) => ({ ...current, [field]: value }));
  }

  function formatValidationMessages(): string[] {
    return validateNpcValues(values).map((issue) => {
      if (issue.key === "statNonNegativeInt") {
        return t("validation.statNonNegativeInt", {
          field: t(`field.${issue.field}`),
        });
      }
      return t(`validation.${issue.key}`);
    });
  }

  async function uploadPortrait(file: File) {
    setSaveError(false);
    const form = new FormData();
    form.append("file", file);
    try {
      const response = await apiFetch(`${apiUrl}/media`, {
        method: "POST",
        body: form,
      });
      if (!response.ok) {
        setSaveError(true);
        return;
      }
      const asset = (await response.json()) as { id: string };
      updateField("imageAssetId", asset.id);
    } catch {
      setSaveError(true);
    }
  }

  async function saveActive() {
    setSaveError(false);
    const errors = formatValidationMessages();
    if (errors.length > 0) {
      setValidationErrors(errors);
      return;
    }
    setValidationErrors([]);
    setIsSaving(true);
    const endpoint = id || templateId || npcId;
    try {
      const response = endpoint
        ? await apiFetch(`${apiUrl}/characters/${endpoint}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...values,
              imageAssetId: values.imageAssetId || null,
              status: "active",
            }),
          })
        : await apiFetch(`${apiUrl}/characters/npcs`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...values,
              imageAssetId: values.imageAssetId || null,
            }),
          });
      if (!response.ok) {
        setSaveError(true);
        return;
      }
      sessionStorage.removeItem(NPC_DRAFT_STORAGE_KEY);
      router.push(npcId ? `/characters/${npcId}` : "/mestre/npcs");
    } catch {
      setSaveError(true);
    } finally {
      setIsSaving(false);
    }
  }

  async function confirmArchive() {
    if (!npcId) return;
    setSaveError(false);
    try {
      const response = await apiFetch(`${apiUrl}/characters/${npcId}/archive`, {
        method: "POST",
      });
      if (response.ok) {
        router.push(`/characters/${npcId}`);
        return;
      }
      setSaveError(true);
    } catch {
      setSaveError(true);
    } finally {
      setIsConfirmingArchive(false);
    }
  }

  const isEditing = Boolean(npcId || templateId);
  const npcPages = [
    {
      id: "npc-identity",
      number: "01",
      label: "Identificação & Papel",
      errorCount: validationErrors.length > 0 && !values.name.trim() ? 1 : 0,
    },
    {
      id: "npc-narrative",
      number: "02",
      label: "Narrativa & Relacionamentos",
    },
    {
      id: "npc-threat",
      number: "03",
      label: "Ficha de Ameaça & Revisão",
    },
  ] as const;

  return (
    <main className={`${pageClassName} mx-auto w-full max-w-6xl`}>
      <PageBackLink href={npcId ? `/characters/${npcId}` : "/mestre/npcs"}>
        {npcId ? t("backToCampaign") : t("backToLibrary")}
      </PageBackLink>

      <EditorialMasthead
        edition={t("libraryEdition")}
        title={isEditing ? t("editNpcTitle") : t("title")}
        subtitle={!isEditing ? t("draft", { status: t(status) }) : undefined}
        stamp={<StampBadge variant="classified">{t("badge")}</StampBadge>}
      />

      {validationErrors.length > 0 ? (
        <HazardBanner tone="error" role="alert" title={t("validationTitle")}>
          <ul className="list-disc pl-4 space-y-1">
            {validationErrors.map((message, index) => (
              <li key={`${index}-${message}`}>{message}</li>
            ))}
          </ul>
        </HazardBanner>
      ) : null}

      {saveError ? (
        <HazardBanner tone="error" role="alert">
          {t("saveFailed")}
        </HazardBanner>
      ) : null}

      <DossierBookShell
        code={isEditing ? "Dossiê · NPC" : "Dossiê · Novo NPC"}
        title={
          values.name.trim() || (isEditing ? t("editNpcTitle") : t("title"))
        }
        subtitle={
          values.npcMode === "threat"
            ? "Ficha configurada como ameaça"
            : "Ficha narrativa de apoio"
        }
        pages={npcPages}
        activePageIndex={activePageIndex}
        onPageChange={setActivePageIndex}
        navigationLabels={{
          previous: "Página anterior",
          next: "Próxima página",
          pageListLabel: "Páginas do dossiê de NPC",
        }}
        secondaryActions={
          npcId ? (
            <button
              type="button"
              onClick={() => setIsConfirmingArchive(true)}
              className={dangerButtonClassName}
            >
              {t("archive")}
            </button>
          ) : null
        }
        primaryAction={
          <button
            type="button"
            disabled={isSaving}
            onClick={() => void saveActive()}
            className="evidence-stamp-button min-h-11 px-5 py-2 text-sm uppercase tracking-[0.08em]"
          >
            {isSaving
              ? t("savingSave")
              : isEditing
                ? t("saveChanges")
                : t("finalize")}
          </button>
        }
      >
        <div
          hidden={activePageIndex !== 0}
          className="grid gap-4 sm:grid-cols-2"
        >
          <label className={`${fieldLabelClassName} sm:col-span-2`}>
            <span className={fieldCaptionClassName}>{t("name")}</span>
            <input
              type="text"
              required
              aria-invalid={
                validationErrors.length > 0 && !values.name.trim()
                  ? "true"
                  : "false"
              }
              value={values.name}
              onChange={(event) => updateField("name", event.target.value)}
              className={inputClassName}
            />
          </label>

          <label className={fieldLabelClassName}>
            <span className={fieldCaptionClassName}>{t("mode")}</span>
            <select
              value={values.npcMode}
              onChange={(event) =>
                updateField(
                  "npcMode",
                  event.target.value === "threat" ? "threat" : "narrative",
                )
              }
              className={selectClassName}
            >
              <option value="narrative">{t("narrative")}</option>
              <option value="threat">{t("threat")}</option>
            </select>
          </label>

          <label className={fieldLabelClassName}>
            <span className={fieldCaptionClassName}>{t("portrait")}</span>
            <input
              type="file"
              accept="image/*"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void uploadPortrait(file);
              }}
              className={inputClassName}
            />
            {values.imageAssetId ? (
              <button
                type="button"
                onClick={() => updateField("imageAssetId", "")}
                className={dangerButtonClassName}
              >
                {t("removePortrait")}
              </button>
            ) : null}
          </label>
          <div className="sm:col-span-2">
            <PatentSummaryCard
              prestigePoints={values.prestigePoints}
              editable
              onChange={(value) => updateField("prestigePoints", value)}
            />
          </div>
        </div>

        <div
          hidden={activePageIndex !== 1}
          className="grid gap-4 sm:grid-cols-2"
        >
          {NPC_NARRATIVE_FIELDS.map((field) => (
            <label
              key={field}
              className={`${fieldLabelClassName} sm:col-span-2`}
            >
              <span className={fieldCaptionClassName}>{t(field)}</span>
              <textarea
                value={values[field]}
                onChange={(event) => updateField(field, event.target.value)}
                className={textareaClassName}
              />
            </label>
          ))}
        </div>

        <div hidden={activePageIndex !== 2} className="space-y-4">
          {values.npcMode === "threat" ? (
            <NpcEditorThreatSection
              values={values}
              onUpdateAttribute={(key, value) => updateField(key, value)}
              onUpdateStatBlock={(updater) => {
                hasUserEdited.current = true;
                setValues((current) => ({
                  ...current,
                  npcStatBlock: updater(current.npcStatBlock),
                }));
              }}
            />
          ) : (
            <section className="rounded-sm border border-[#766758] bg-[#e6dcd8] p-4 text-sm text-[#1f1719]">
              <p className="font-bold">NPC Narrativo</p>
              <p className="mt-1 text-[#4f4144]">
                Este NPC não utiliza bloco de combate. Altere o modo para
                “Ameaça” na página 01 se quiser configurar PV, defesa e ataques.
              </p>
            </section>
          )}
        </div>
      </DossierBookShell>

      {npcId && isConfirmingArchive ? (
        <HazardBanner
          tone="warning"
          role="status"
          title={t("archiveConfirmTitle")}
        >
          <p>{t("archiveConfirm")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void confirmArchive()}
              className={dangerButtonClassName}
            >
              {t("confirmArchive")}
            </button>
            <button
              type="button"
              onClick={() => setIsConfirmingArchive(false)}
              className={secondaryButtonClassName}
            >
              {t("cancel")}
            </button>
          </div>
        </HazardBanner>
      ) : null}
    </main>
  );
}
