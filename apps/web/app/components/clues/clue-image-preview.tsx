type ClueImagePreviewProps = {
  altText: string;
  imageUrl: string | null;
  title: string | null;
  transcription: string | null;
};

export function ClueImagePreview({
  altText,
  imageUrl,
  title,
  transcription,
}: ClueImagePreviewProps) {
  return (
    <article className="evidence-dossier-surface overflow-hidden rounded-sm">
      {title ? (
        <h1 className="evidence-dossier-header border-b border-rule px-5 py-4 font-display text-xl font-semibold text-paper">
          {title}
        </h1>
      ) : null}
      {imageUrl ? (
        // The API strips metadata and constrains dimensions before this preview.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt={altText || "Imagem da pista"}
          className="max-h-[70vh] w-full object-contain"
        />
      ) : (
        <div className="grid min-h-80 place-items-center p-6 text-center text-sm text-muted">
          Selecione uma imagem para visualizar a pista.
        </div>
      )}
      {transcription ? (
        <div className="border-t border-rule px-5 py-4">
          <h2 className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
            Transcrição
          </h2>
          <p className="mt-2 whitespace-pre-wrap text-sm text-paper">
            {transcription}
          </p>
        </div>
      ) : null}
    </article>
  );
}
