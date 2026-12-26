"use client";

import { FormEvent, useEffect, useState } from "react";
import { ArrowLeft, Pencil, Trash2, User, UserRound } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useRouter } from "@/i18n/navigation";
import { Link } from "@/i18n/navigation";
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

export default function ProfilePage() {
  const apiUrl = getBrowserApiUrl();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [name, setName] = useState("");
  const [picture, setPicture] = useState("");
  const [editing, setEditing] = useState(searchParams.get("edit") === "1");

  useEffect(() => {
    void (async () => {
      const response = await fetch(`${apiUrl}/users/me`, {
        credentials: "include",
      });
      if (!response.ok) {
        return;
      }
      const data = await response.json();
      setProfile(data);
      setName(data.name ?? "");
      setPicture(data.picture ?? "");
    })();
  }, [apiUrl]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const response = await fetch(`${apiUrl}/users/me`, {
      method: "PATCH",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name,
        picture: picture || null,
      }),
    });
    if (response.ok) {
      const data = await response.json();
      setProfile(data);
      setName(data.name ?? "");
      setPicture(data.picture ?? "");
      setEditing(false);
    }
  }

  async function deleteAccount() {
    await fetch(`${apiUrl}/users/me`, {
      method: "DELETE",
      credentials: "include",
    });
    router.push("/");
  }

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
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="flex w-full items-center gap-4 rounded-sm border border-rule bg-ink p-4 text-left transition hover:border-hazard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
          >
            {profile?.picture ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profile.picture}
                alt={profile.name}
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
            <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.16em] text-muted">
              <Pencil className="h-3.5 w-3.5" />
              Editar
            </div>
          </button>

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
          {editing ? (
            <>
              <h2 className="text-xl font-medium text-paper">Editar perfil</h2>
              <form className="mt-6 space-y-4" onSubmit={saveProfile}>
                <label className={fieldLabelClassName}>
                  <span className={fieldCaptionClassName}>Nome</span>
                  <input
                    className={inputClassName}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                  />
                </label>
                <label className={fieldLabelClassName}>
                  <span className={fieldCaptionClassName}>Foto</span>
                  <input
                    className={inputClassName}
                    value={picture}
                    onChange={(event) => setPicture(event.target.value)}
                    placeholder="URL da imagem"
                  />
                </label>
                <div className="flex items-center justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => {
                      setName(profile?.name ?? "");
                      setPicture(profile?.picture ?? "");
                      setEditing(false);
                    }}
                    className="font-mono text-xs uppercase tracking-[0.16em] text-muted transition hover:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
                  >
                    Cancelar
                  </button>
                  <button className={primaryButtonClassName}>
                    Salvar alterações
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="flex h-full min-h-64 flex-col items-center justify-center rounded-sm border border-dashed border-rule bg-ink/60 p-6 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full border border-rule bg-dossier text-muted">
                <User className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-xl font-medium text-paper">
                Clique no nome ou na foto
              </h2>
              <p className="mt-2 max-w-sm text-sm leading-6 text-muted">
                O perfil abre em modo de edição quando você usa o bloco superior
                ou o atalho no cabeçalho.
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
