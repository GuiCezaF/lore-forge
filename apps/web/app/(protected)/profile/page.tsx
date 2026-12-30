"use client";

import { FormEvent, useEffect, useState } from "react";
import Image from "next/image";
import { ArrowLeft, Trash2, UserRound } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import {
  dangerButtonClassName,
  fieldCaptionClassName,
  fieldLabelClassName,
  inputClassName,
  pageClassName,
  primaryButtonClassName,
  surfaceClassName,
} from "@/app/components/app-ui";
import { getBrowserApiUrl } from "@/lib/api-url";

type Profile = {
  id: string;
  email: string;
  shortCode: string;
  name: string;
  picture?: string | null;
  provider: string;
  role: string;
  plan: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
  lastLoginAt?: string | null;
};

type SaveFeedback = "idle" | "saved" | "error";

export default function ProfilePage() {
  const apiUrl = getBrowserApiUrl();
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [name, setName] = useState("");
  const [saveFeedback, setSaveFeedback] = useState<SaveFeedback>("idle");

  useEffect(() => {
    void (async () => {
      const response = await fetch(`${apiUrl}/users/me`, {
        credentials: "include",
      });
      if (!response.ok) {
        return;
      }
      const data = (await response.json()) as Profile;
      setProfile(data);
      setName(data.name ?? "");
    })();
  }, [apiUrl]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaveFeedback("idle");
    try {
      const response = await fetch(`${apiUrl}/users/me`, {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name: name.trim() }),
      });
      if (!response.ok) {
        setSaveFeedback("error");
        return;
      }
      const data = (await response.json()) as Profile;
      setProfile(data);
      setName(data.name ?? "");
      setSaveFeedback("saved");
    } catch {
      setSaveFeedback("error");
    }
  }

  async function deleteAccount() {
    await fetch(`${apiUrl}/users/me`, {
      method: "DELETE",
      credentials: "include",
    });
    router.push("/");
  }

  const savedName = profile?.name ?? "";
  const isNameUnchanged = name === savedName;

  return (
    <div className={pageClassName}>
      <Link
        href="/home"
        className="inline-flex min-h-8 items-center gap-1 font-mono text-xs uppercase tracking-[0.16em] text-muted transition hover:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
      >
        <ArrowLeft className="h-3 w-3" />
        Voltar
      </Link>

      <section className="grid gap-6 lg:grid-cols-[0.85fr_1.15fr]">
        <div className={`${surfaceClassName} p-6`}>
          <div className="flex w-full items-center gap-4 rounded-sm border border-rule bg-ink p-4">
            {profile?.picture ? (
              <Image
                src={profile.picture}
                alt={profile.name || "Avatar do agente"}
                width={56}
                height={56}
                unoptimized
                className="h-14 w-14 rounded-sm border border-rule object-cover"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-sm border border-rule bg-dossier text-muted">
                <UserRound className="h-7 w-7" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="text-lg font-semibold text-paper">
                {profile?.name ?? "Carregando..."}
              </div>
              <div className="truncate text-sm text-muted">
                {profile?.email}
              </div>
            </div>
          </div>

          <dl className="mt-6 space-y-4 text-sm">
            <div className="flex items-center justify-between border-b border-rule/70 pb-3">
              <dt className="text-muted">Short code</dt>
              <dd className="font-medium text-paper">{profile?.shortCode}</dd>
            </div>
            <div className="flex items-center justify-between border-b border-rule/70 pb-3">
              <dt className="text-muted">Login</dt>
              <dd className="font-medium text-paper">{profile?.provider}</dd>
            </div>
          </dl>

          <button
            type="button"
            onClick={() => void deleteAccount()}
            className={`mt-6 ${dangerButtonClassName}`}
          >
            <Trash2 className="h-4 w-4" />
            Excluir conta
          </button>
        </div>

        <div className={`${surfaceClassName} p-6`}>
          <h2 className="text-xl font-medium text-paper">Editar perfil</h2>
          <form className="mt-6 space-y-4" onSubmit={saveProfile}>
            <label className={fieldLabelClassName}>
              <span className={fieldCaptionClassName}>Nome</span>
              <input
                className={inputClassName}
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
                maxLength={120}
              />
            </label>
            {saveFeedback === "saved" ? (
              <p role="status" className="text-sm font-semibold text-hazard">
                Perfil salvo.
              </p>
            ) : null}
            {saveFeedback === "error" ? (
              <p role="alert" className="text-sm font-semibold text-blood">
                Não foi possível salvar o perfil.
              </p>
            ) : null}
            <div className="flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => {
                  setName(profile?.name ?? "");
                  setSaveFeedback("idle");
                }}
                disabled={isNameUnchanged}
                className="font-mono text-xs uppercase tracking-[0.16em] text-muted transition hover:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:text-muted"
              >
                Cancelar
              </button>
              <button className={primaryButtonClassName}>
                Salvar alterações
              </button>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}
