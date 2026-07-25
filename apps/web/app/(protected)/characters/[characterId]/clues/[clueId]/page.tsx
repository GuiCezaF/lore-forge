import { GrantedClueReader } from "@/app/components/clues/granted-clue-reader";

export default async function CharacterCluePage({
  params,
}: {
  params: Promise<{ characterId: string; clueId: string }>;
}) {
  const { characterId, clueId } = await params;
  return (
    <main className="mx-auto w-full max-w-4xl p-4 sm:p-8">
      <GrantedClueReader characterId={characterId} clueId={clueId} />
    </main>
  );
}
