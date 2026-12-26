"use client";

import { Play } from "lucide-react";
import { useState } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { apiFetch } from "@/lib/api-client";
import { getBrowserApiUrl } from "@/lib/api-url";
import { cx } from "./app-ui";

type PlayCampaignButtonProps = {
  campaignId: string;
  isGm: boolean;
  isSessionActive: boolean;
  label?: string;
  activeLabel?: string;
  errorLabel?: string;
  variant?: "primary" | "compact";
  className?: string;
};

export function PlayCampaignButton({
  campaignId,
  isGm,
  isSessionActive,
  label = "Jogar",
  activeLabel = "Entrar na sessão",
  errorLabel = "Não foi possível iniciar a sessão.",
  variant = "primary",
  className,
}: PlayCampaignButtonProps) {
  const router = useRouter();
  const apiUrl = getBrowserApiUrl();
  const [isStarting, setIsStarting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const playHref = `/campaigns/${campaignId}/play`;
  const buttonClassName = cx(
    "evidence-stamp-button whitespace-nowrap rounded-sm",
    variant === "compact"
      ? "min-h-10 px-3.5 py-1.5 text-xs uppercase tracking-[0.12em]"
      : "min-h-11 px-5 py-2 text-sm uppercase tracking-[0.1em]",
  );

  if (!isGm || isSessionActive) {
    return (
      <div className={cx("flex flex-col gap-1", className)}>
        <Link href={playHref} className={buttonClassName}>
          <Play className="h-4 w-4 fill-current" aria-hidden="true" />
          <span>{isSessionActive ? activeLabel : label}</span>
        </Link>
      </div>
    );
  }

  async function handlePlay() {
    setErrorMessage(null);
    setIsStarting(true);
    try {
      const response = await apiFetch(
        `${apiUrl}/campaigns/${campaignId}/play-sessions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        },
      );
      if (response.ok || response.status === 409) {
        router.push(playHref);
        return;
      }
      setErrorMessage(errorLabel);
    } catch {
      setErrorMessage(errorLabel);
    } finally {
      setIsStarting(false);
    }
  }

  return (
    <div className={cx("flex flex-col gap-1", className)}>
      <button
        type="button"
        disabled={isStarting}
        onClick={() => void handlePlay()}
        className={buttonClassName}
      >
        <Play className="h-4 w-4 fill-current" aria-hidden="true" />
        <span>{isStarting ? "Abrindo…" : label}</span>
      </button>
      {errorMessage ? (
        <p role="alert" className="text-xs font-semibold text-blood">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
