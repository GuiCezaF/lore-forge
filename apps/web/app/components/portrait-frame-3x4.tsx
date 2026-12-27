"use client";

import { useId, useRef } from "react";
import Image from "next/image";

type PortraitFrame3x4Props = {
  src: string | null;
  alt: string;
  size?: "sm" | "md";
  editable?: boolean;
  uploadLabel?: string;
  changeLabel?: string;
  removeLabel?: string;
  emptyLabel?: string;
  onUpload?: (file: File) => void | Promise<void>;
  onRemove?: () => void | Promise<void>;
};

export function PortraitFrame3x4({
  src,
  alt,
  size = "md",
  editable = false,
  uploadLabel = "Enviar foto 3×4",
  changeLabel = "Trocar foto",
  removeLabel = "Remover foto",
  emptyLabel = "Foto 3×4",
  onUpload,
  onRemove,
}: PortraitFrame3x4Props) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const widthClass = size === "sm" ? "w-24 sm:w-28" : "w-36 sm:w-44";
  const canUpload = editable && Boolean(onUpload);

  const openPicker = () => {
    inputRef.current?.click();
  };

  const viewportContent = (
    <div className="dossier-photo-3x4__viewport">
      {src ? (
        <Image
          src={src}
          alt={alt}
          fill
          unoptimized
          sizes={size === "sm" ? "112px" : "176px"}
          className="object-cover object-top"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-2 text-center text-[#5c4f4c]">
          <svg
            viewBox="0 0 64 80"
            className="h-14 w-12 opacity-65"
            aria-hidden="true"
            fill="none"
          >
            <circle cx="32" cy="27" r="13" fill="currentColor" />
            <path
              d="M11 72c1.5-14 10.5-23 21-23s19.5 9 21 23"
              fill="currentColor"
            />
          </svg>
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em]">
            {emptyLabel}
          </span>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex flex-col items-center gap-2.5">
      <div className={`dossier-photo-3x4 ${widthClass}`}>
        {canUpload ? (
          <button
            type="button"
            onClick={openPicker}
            aria-label={src ? changeLabel : uploadLabel}
            className="dossier-photo-3x4__trigger"
          >
            {viewportContent}
          </button>
        ) : (
          viewportContent
        )}
        <span className="dossier-photo-3x4__caption">3×4</span>
      </div>

      {canUpload ? (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept="image/*"
            className="sr-only"
            aria-label={src ? changeLabel : uploadLabel}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) {
                void onUpload?.(file);
              }
              event.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={openPicker}
            className="dossier-paper__nav-btn min-h-9 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.08em]"
          >
            {src ? changeLabel : uploadLabel}
          </button>
          {src && onRemove ? (
            <button
              type="button"
              onClick={() => void onRemove()}
              className="min-h-9 rounded-sm px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#7a1622] underline-offset-2 transition hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f1719]"
            >
              {removeLabel}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
