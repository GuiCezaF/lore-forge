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
    <article className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
      {title ? (
        <h1 className="border-b border-zinc-800 px-5 py-4 font-serif text-xl text-zinc-100">
          {title}
        </h1>
      ) : null}
      {imageUrl ? (
        // The API strips metadata and constrains dimensions before this preview.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt={altText}
          className="max-h-[70vh] w-full object-contain"
        />
      ) : (
        <div className="grid min-h-80 place-items-center p-6 text-center text-sm text-zinc-500">
          Selecione uma imagem para visualizar a pista.
        </div>
      )}
      {transcription ? (
        <div className="border-t border-zinc-800 px-5 py-4">
          <h2 className="text-xs uppercase tracking-[0.16em] text-zinc-500">
            Transcrição
          </h2>
          <p className="mt-2 whitespace-pre-wrap text-sm text-zinc-300">
            {transcription}
          </p>
        </div>
      ) : null}
    </article>
  );
}
