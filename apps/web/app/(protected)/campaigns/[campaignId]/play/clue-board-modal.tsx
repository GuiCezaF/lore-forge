"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from "react";
import { useTranslations } from "next-intl";
import { ClueBoardClueCard } from "./clue-board-clue-card";
import { ClueBoardNoteCard } from "./clue-board-note-card";
import {
  clampBoardCoord,
  clampBoardZoom,
  computeFitAllCamera,
  DEFAULT_NOTE_PAPER_COLOR,
  DEFAULT_NOTE_TEXT_COLOR,
  getNodeKey,
  getNodePinAnchor,
  getViewportCenterWorldCoords,
  NOTE_CARD_WIDTH,
  normalizeHexInput,
  THREAD_LABEL_SWATCHES,
  THREAD_SWATCHES,
  type BoardCamera,
  type Point2D,
} from "./clue-board-helpers";
import {
  ClueBoardThreadsSvg,
  type RenderedThread,
} from "./clue-board-threads-svg";
import type {
  BoardNodeRef,
  ClearBoardScope,
  ClueBoardConnection,
  ClueBoardEntry,
  ClueBoardSnapshot,
  CreateBoardConnectionInput,
  CreateBoardNoteInput,
  PlayCampaign,
  UpdateBoardConnectionPatch,
  UpdateBoardNotePatch,
} from "./play-workspace-types";

type DragState =
  | {
      kind: "pan";
      startClientX: number;
      startClientY: number;
      originPanX: number;
      originPanY: number;
    }
  | {
      kind: "node";
      ref: BoardNodeRef;
      startClientX: number;
      startClientY: number;
      originX: number;
      originY: number;
      currentX: number;
      currentY: number;
    };

export function ClueBoardModal({
  isOpen,
  isInspectorOpen,
  campaign,
  apiUrl,
  currentUserId,
  snapshot,
  publishableClues,
  ownedClueIds,
  error,
  onClose,
  onInspectClue,
  onPublishClue,
  onMoveClue,
  onRemoveClue,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onCreateConnection,
  onUpdateConnection,
  onDeleteConnection,
  onClearBoard,
}: {
  isOpen: boolean;
  isInspectorOpen: boolean;
  campaign: PlayCampaign;
  apiUrl: string;
  currentUserId: string | null;
  snapshot: ClueBoardSnapshot;
  publishableClues: Array<{ id: string; title: string }>;
  ownedClueIds: string[];
  error: string | null;
  onClose: () => void;
  onInspectClue: (entry: ClueBoardEntry) => void;
  onPublishClue: (
    clueId: string,
    coords?: { positionX: number; positionY: number },
  ) => Promise<void>;
  onMoveClue: (
    clueId: string,
    positionX: number,
    positionY: number,
  ) => Promise<void>;
  onRemoveClue: (clueId: string) => Promise<void>;
  onCreateNote: (input: CreateBoardNoteInput) => Promise<string | null>;
  onUpdateNote: (noteId: string, patch: UpdateBoardNotePatch) => Promise<void>;
  onDeleteNote: (noteId: string) => Promise<void>;
  onCreateConnection: (input: CreateBoardConnectionInput) => Promise<void>;
  onUpdateConnection: (
    connectionId: string,
    patch: UpdateBoardConnectionPatch,
  ) => Promise<void>;
  onDeleteConnection: (connectionId: string) => Promise<void>;
  onClearBoard: (scope: ClearBoardScope) => Promise<void>;
}) {
  const t = useTranslations("playSession");
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const snapshotRef = useRef<ClueBoardSnapshot>(snapshot);
  const justHandledPinPressRef = useRef<string | null>(null);
  const isGm = campaign.viewerRole === "gm";

  useEffect(() => {
    snapshotRef.current = snapshot;
  }, [snapshot]);

  const [camera, setCamera] = useState<BoardCamera>({
    panX: 360,
    panY: 180,
    zoom: 1,
  });
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [linkingFrom, setLinkingFrom] = useState<BoardNodeRef | null>(null);
  const [pointerWorld, setPointerWorld] = useState<Point2D | null>(null);
  const [selectedPublishId, setSelectedPublishId] = useState("");
  const [autoEditNoteId, setAutoEditNoteId] = useState<string | null>(null);
  const [selectedThread, setSelectedThread] =
    useState<ClueBoardConnection | null>(null);
  const [threadLabelDraft, setThreadLabelDraft] = useState("");
  const [threadColorDraft, setThreadColorDraft] = useState("#b91c1c");
  const [threadLabelColorDraft, setThreadLabelColorDraft] = useState("#f5efe2");
  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState(false);

  const availableToPublish = publishableClues.filter(
    (clue) => !snapshot.clues.some((entry) => entry.clueId === clue.id),
  );
  const effectivePublishId = availableToPublish.some(
    (clue) => clue.id === selectedPublishId,
  )
    ? selectedPublishId
    : (availableToPublish[0]?.id ?? "");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    if (isOpen) {
      if (!dialog.open && typeof dialog.showModal === "function") {
        dialog.showModal();
      }
      const rect = viewportRef.current?.getBoundingClientRect();
      if (rect && rect.width > 0 && rect.height > 0) {
        setCamera(
          computeFitAllCamera(snapshotRef.current, rect.width, rect.height),
        );
      }
    } else if (dialog.open && typeof dialog.close === "function") {
      dialog.close();
    }
  }, [isOpen]);

  function clientToWorld(clientX: number, clientY: number): Point2D {
    const rect = viewportRef.current?.getBoundingClientRect();
    const offsetX = clientX - (rect?.left ?? 0);
    const offsetY = clientY - (rect?.top ?? 0);
    return {
      x: (offsetX - camera.panX) / camera.zoom,
      y: (offsetY - camera.panY) / camera.zoom,
    };
  }

  function getRenderedCoords(
    ref: BoardNodeRef,
    baseX: number,
    baseY: number,
  ): Point2D {
    if (
      dragState?.kind === "node" &&
      dragState.ref.kind === ref.kind &&
      dragState.ref.id === ref.id
    ) {
      return { x: dragState.currentX, y: dragState.currentY };
    }
    return { x: baseX, y: baseY };
  }

  function handleFitAll(): void {
    const rect = viewportRef.current?.getBoundingClientRect();
    setCamera(
      computeFitAllCamera(snapshot, rect?.width ?? 1024, rect?.height ?? 640),
    );
  }

  function handleZoomBy(delta: number): void {
    setCamera((current) => ({
      ...current,
      zoom: clampBoardZoom(Number((current.zoom + delta).toFixed(2))),
    }));
  }

  function handleWheel(event: ReactWheelEvent<HTMLDivElement>): void {
    event.preventDefault();
    const factor = event.deltaY < 0 ? 0.1 : -0.1;
    handleZoomBy(factor);
  }

  function handleViewportPointerDown(
    event: ReactPointerEvent<HTMLDivElement>,
  ): void {
    if (event.button !== 0) {
      return;
    }
    if (linkingFrom) {
      setLinkingFrom(null);
      setPointerWorld(null);
      return;
    }
    setSelectedThread(null);
    event.currentTarget.setPointerCapture?.(event.pointerId);
    setDragState({
      kind: "pan",
      startClientX: event.clientX,
      startClientY: event.clientY,
      originPanX: camera.panX,
      originPanY: camera.panY,
    });
  }

  function handleViewportPointerMove(
    event: ReactPointerEvent<HTMLDivElement>,
  ): void {
    if (linkingFrom) {
      setPointerWorld(clientToWorld(event.clientX, event.clientY));
    }
    if (!dragState) {
      return;
    }
    if (dragState.kind === "pan") {
      const dx = event.clientX - dragState.startClientX;
      const dy = event.clientY - dragState.startClientY;
      setCamera((current) => ({
        ...current,
        panX: Math.round(dragState.originPanX + dx),
        panY: Math.round(dragState.originPanY + dy),
      }));
      return;
    }
    const dx = (event.clientX - dragState.startClientX) / camera.zoom;
    const dy = (event.clientY - dragState.startClientY) / camera.zoom;
    setDragState({
      ...dragState,
      currentX: clampBoardCoord(dragState.originX + dx),
      currentY: clampBoardCoord(dragState.originY + dy),
    });
  }

  function handleViewportPointerUp(
    event: ReactPointerEvent<HTMLDivElement>,
  ): void {
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture?.(event.pointerId);
    }
    if (!dragState) {
      return;
    }
    const finished = dragState;
    setDragState(null);
    if (
      finished.kind === "node" &&
      (finished.currentX !== finished.originX ||
        finished.currentY !== finished.originY)
    ) {
      if (finished.ref.kind === "clue") {
        void onMoveClue(finished.ref.id, finished.currentX, finished.currentY);
      } else {
        void onUpdateNote(finished.ref.id, {
          positionX: finished.currentX,
          positionY: finished.currentY,
        });
      }
    }
  }

  function handleCardPointerDown(
    event: ReactPointerEvent<HTMLElement>,
    ref: BoardNodeRef,
    currentX: number,
    currentY: number,
  ): void {
    if (event.button !== 0) {
      return;
    }
    event.stopPropagation();
    viewportRef.current?.setPointerCapture?.(event.pointerId);
    setDragState({
      kind: "node",
      ref,
      startClientX: event.clientX,
      startClientY: event.clientY,
      originX: currentX,
      originY: currentY,
      currentX,
      currentY,
    });
  }

  function completeLinkTo(target: BoardNodeRef): void {
    if (!linkingFrom) {
      return;
    }
    if (linkingFrom.kind === target.kind && linkingFrom.id === target.id) {
      setLinkingFrom(null);
      setPointerWorld(null);
      return;
    }
    const source = linkingFrom;
    setLinkingFrom(null);
    setPointerWorld(null);
    void onCreateConnection({ source, target });
  }

  function handlePinClick(ref: BoardNodeRef): void {
    const key = getNodeKey(ref);
    if (justHandledPinPressRef.current === key) {
      justHandledPinPressRef.current = null;
      return;
    }
    if (!linkingFrom) {
      setLinkingFrom(ref);
      setPointerWorld(null);
      return;
    }
    completeLinkTo(ref);
  }

  function handlePinPointerDown(
    event: ReactPointerEvent<HTMLButtonElement>,
    ref: BoardNodeRef,
  ): void {
    const key = getNodeKey(ref);
    justHandledPinPressRef.current = key;
    if (linkingFrom && getNodeKey(linkingFrom) !== key) {
      completeLinkTo(ref);
      return;
    }
    if (linkingFrom && getNodeKey(linkingFrom) === key) {
      setLinkingFrom(null);
      setPointerWorld(null);
      return;
    }
    setLinkingFrom(ref);
    setPointerWorld(clientToWorld(event.clientX, event.clientY));
  }

  function getExistingWorldPoints(): Point2D[] {
    return [
      ...snapshot.clues.map((clue) => ({
        x: clue.positionX,
        y: clue.positionY,
      })),
      ...snapshot.notes.map((note) => ({
        x: note.positionX,
        y: note.positionY,
      })),
    ];
  }

  async function handleCreateNote(): Promise<void> {
    const rect = viewportRef.current?.getBoundingClientRect();
    const center = getViewportCenterWorldCoords(
      camera,
      rect?.width ?? 1024,
      rect?.height ?? 640,
      NOTE_CARD_WIDTH,
      getExistingWorldPoints(),
    );
    const createdId = await onCreateNote({
      text: t("boardDefaultNoteText"),
      paperColor: DEFAULT_NOTE_PAPER_COLOR,
      textColor: DEFAULT_NOTE_TEXT_COLOR,
      positionX: center.x,
      positionY: center.y,
    });
    if (createdId) {
      setAutoEditNoteId(createdId);
    }
  }

  function handleOpenThreadPopover(connection: ClueBoardConnection): void {
    setSelectedThread(connection);
    setThreadLabelDraft(connection.label ?? "");
    setThreadColorDraft(connection.threadColor);
    setThreadLabelColorDraft(connection.labelTextColor);
  }

  async function handleSaveThread(): Promise<void> {
    if (!selectedThread) {
      return;
    }
    const trimmed = threadLabelDraft.trim();
    await onUpdateConnection(selectedThread.id, {
      label: trimmed.length > 0 ? trimmed.slice(0, 60) : null,
      threadColor:
        normalizeHexInput(threadColorDraft) ?? selectedThread.threadColor,
      labelTextColor:
        normalizeHexInput(threadLabelColorDraft) ??
        selectedThread.labelTextColor,
    });
    setSelectedThread(null);
  }

  async function handleCutThread(): Promise<void> {
    if (!selectedThread) {
      return;
    }
    await onDeleteConnection(selectedThread.id);
    setSelectedThread(null);
  }

  const nodeAnchorMap = new Map<string, Point2D>();
  for (const clue of snapshot.clues) {
    const pos = getRenderedCoords(
      { kind: "clue", id: clue.clueId },
      clue.positionX,
      clue.positionY,
    );
    nodeAnchorMap.set(
      getNodeKey({ kind: "clue", id: clue.clueId }),
      getNodePinAnchor("clue", pos.x, pos.y),
    );
  }
  for (const note of snapshot.notes) {
    const pos = getRenderedCoords(
      { kind: "note", id: note.id },
      note.positionX,
      note.positionY,
    );
    nodeAnchorMap.set(
      getNodeKey({ kind: "note", id: note.id }),
      getNodePinAnchor("note", pos.x, pos.y),
    );
  }

  const renderedThreads: RenderedThread[] = [];
  for (const connection of snapshot.connections) {
    const source = nodeAnchorMap.get(getNodeKey(connection.source));
    const target = nodeAnchorMap.get(getNodeKey(connection.target));
    if (source && target) {
      renderedThreads.push({ connection, source, target });
    }
  }

  const linkingPreview =
    linkingFrom && pointerWorld
      ? (() => {
          const source = nodeAnchorMap.get(getNodeKey(linkingFrom));
          return source ? { source, target: pointerWorld } : null;
        })()
      : null;

  if (!isOpen) {
    return null;
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="clue-board-modal"
      data-clue-board-modal="true"
      onCancel={(event) => {
        if (isInspectorOpen) {
          event.preventDefault();
          return;
        }
        event.preventDefault();
        if (linkingFrom) {
          setLinkingFrom(null);
          setPointerWorld(null);
          return;
        }
        if (selectedThread) {
          setSelectedThread(null);
          return;
        }
        onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !isInspectorOpen) {
          event.stopPropagation();
          event.preventDefault();
          if (linkingFrom) {
            setLinkingFrom(null);
            setPointerWorld(null);
          } else if (selectedThread) {
            setSelectedThread(null);
          } else {
            onClose();
          }
        }
      }}
    >
      <div className="clue-board-modal__shell">
        <span
          aria-hidden="true"
          className="clue-board-modal__bracket clue-board-modal__bracket--tl"
        />
        <span
          aria-hidden="true"
          className="clue-board-modal__bracket clue-board-modal__bracket--tr"
        />
        <span
          aria-hidden="true"
          className="clue-board-modal__bracket clue-board-modal__bracket--bl"
        />
        <span
          aria-hidden="true"
          className="clue-board-modal__bracket clue-board-modal__bracket--br"
        />

        <header className="clue-board-modal__toolbar">
          <div className="clue-board-modal__title-group">
            <h2 id={titleId} className="clue-board-modal__title">
              {t("boardModalTitle")}
            </h2>
            <span className="play-board-trigger__count">
              {t("boardCountsBadge", {
                clues: snapshot.clues.length,
                notes: snapshot.notes.length,
              })}
            </span>
          </div>

          <div className="clue-board-modal__actions">
            {availableToPublish.length > 0 ? (
              <div className="flex items-center gap-1.5">
                <select
                  aria-label={t("publishSelectLabel")}
                  className="clue-board-select"
                  value={effectivePublishId}
                  onChange={(event) => setSelectedPublishId(event.target.value)}
                >
                  {availableToPublish.map((clue) => (
                    <option key={clue.id} value={clue.id}>
                      {clue.title || t("clueNamedFallback")}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="clue-board-btn clue-board-btn--primary"
                  disabled={!effectivePublishId}
                  onClick={() => {
                    if (!effectivePublishId) return;
                    const rect = viewportRef.current?.getBoundingClientRect();
                    const center = getViewportCenterWorldCoords(
                      camera,
                      rect?.width ?? 1024,
                      rect?.height ?? 640,
                      248,
                      getExistingWorldPoints(),
                    );
                    void onPublishClue(effectivePublishId, {
                      positionX: center.x,
                      positionY: center.y,
                    });
                  }}
                >
                  {t("boardPinClueButton")}
                </button>
              </div>
            ) : null}

            <button
              type="button"
              className="clue-board-btn"
              onClick={() => {
                void handleCreateNote();
              }}
            >
              {t("boardAddNote")}
            </button>

            <div
              className="flex items-center gap-1"
              role="group"
              aria-label={t("boardZoomLabel")}
            >
              <button
                type="button"
                className="clue-board-btn"
                aria-label={t("boardZoomOut")}
                onClick={() => handleZoomBy(-0.15)}
              >
                −
              </button>
              <span className="min-w-12 text-center font-mono text-xs text-paper">
                {Math.round(camera.zoom * 100)}%
              </span>
              <button
                type="button"
                className="clue-board-btn"
                aria-label={t("boardZoomIn")}
                onClick={() => handleZoomBy(0.15)}
              >
                +
              </button>
            </div>

            <button
              type="button"
              className="clue-board-btn"
              onClick={handleFitAll}
            >
              {t("boardFitAll")}
            </button>

            {isGm ? (
              <button
                type="button"
                className="clue-board-btn clue-board-btn--danger"
                onClick={() => setIsClearConfirmOpen(true)}
              >
                {t("boardClearButton")}
              </button>
            ) : null}

            <button type="button" className="clue-board-btn" onClick={onClose}>
              {t("clueReaderClose")}
            </button>
          </div>
        </header>

        {error ? (
          <p
            role="alert"
            className="border-b border-blood bg-blood/20 px-4 py-2 text-xs text-paper"
          >
            {error}
          </p>
        ) : null}

        {isClearConfirmOpen && isGm ? (
          <div
            role="region"
            aria-label={t("boardClearConfirmTitle")}
            className="flex flex-wrap items-center justify-between gap-2 border-b border-blood/60 bg-[#201013] px-4 py-2.5 text-xs"
          >
            <p className="text-paper">{t("boardClearConfirmBody")}</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="clue-board-btn"
                onClick={() => {
                  void onClearBoard("connections-only");
                  setIsClearConfirmOpen(false);
                }}
              >
                {t("boardClearThreadsOnly")}
              </button>
              <button
                type="button"
                className="clue-board-btn clue-board-btn--primary"
                onClick={() => {
                  void onClearBoard("notes-and-connections");
                  setIsClearConfirmOpen(false);
                }}
              >
                {t("boardClearNotesAndThreads")}
              </button>
              <button
                type="button"
                className="clue-board-btn"
                onClick={() => setIsClearConfirmOpen(false)}
              >
                {t("cancel")}
              </button>
            </div>
          </div>
        ) : null}

        <div
          ref={viewportRef}
          className={[
            "clue-board-viewport",
            dragState?.kind === "pan" ? "clue-board-viewport--panning" : "",
            linkingFrom ? "clue-board-viewport--linking" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          data-board-viewport="true"
          onPointerDown={handleViewportPointerDown}
          onPointerMove={handleViewportPointerMove}
          onPointerUp={handleViewportPointerUp}
          onWheel={handleWheel}
        >
          {snapshot.clues.length === 0 && snapshot.notes.length === 0 ? (
            <div className="clue-board-empty">
              <p className="max-w-md text-sm text-muted">
                {t("boardEmptyCanvas")}
              </p>
            </div>
          ) : null}

          <div
            className="clue-board-world"
            style={{
              transform: `translate3d(${camera.panX}px, ${camera.panY}px, 0) scale(${camera.zoom})`,
            }}
          >
            <ClueBoardThreadsSvg
              threads={renderedThreads}
              previewLine={linkingPreview}
              onSelectThread={handleOpenThreadPopover}
            />

            {snapshot.clues.map((entry) => {
              const ref: BoardNodeRef = { kind: "clue", id: entry.clueId };
              const pos = getRenderedCoords(
                ref,
                entry.positionX,
                entry.positionY,
              );
              const isSource =
                linkingFrom !== null &&
                linkingFrom.kind === "clue" &&
                linkingFrom.id === entry.clueId;
              const isTarget = linkingFrom !== null && !isSource;
              const canRemove =
                isGm ||
                ownedClueIds.includes(entry.clueId) ||
                (currentUserId !== null &&
                  entry.publishedByUserId === currentUserId);

              return (
                <ClueBoardClueCard
                  key={entry.clueId}
                  campaignId={campaign.id}
                  apiUrl={apiUrl}
                  entry={entry}
                  positionX={pos.x}
                  positionY={pos.y}
                  canRemove={canRemove}
                  isLinkingSource={isSource}
                  isLinkTarget={isTarget}
                  isLinkingActive={linkingFrom !== null}
                  onPinPointerDown={handlePinPointerDown}
                  onPinClick={handlePinClick}
                  onCardPointerDown={handleCardPointerDown}
                  onCardClickForLink={completeLinkTo}
                  onInspect={onInspectClue}
                  onRemove={(clueId) => {
                    void onRemoveClue(clueId);
                  }}
                />
              );
            })}

            {snapshot.notes.map((note) => {
              const ref: BoardNodeRef = { kind: "note", id: note.id };
              const pos = getRenderedCoords(
                ref,
                note.positionX,
                note.positionY,
              );
              const isSource =
                linkingFrom !== null &&
                linkingFrom.kind === "note" &&
                linkingFrom.id === note.id;
              const isTarget = linkingFrom !== null && !isSource;
              const canEdit =
                isGm ||
                (currentUserId !== null && note.authorUserId === currentUserId);

              return (
                <ClueBoardNoteCard
                  key={note.id}
                  note={note}
                  positionX={pos.x}
                  positionY={pos.y}
                  canEdit={canEdit}
                  isLinkingSource={isSource}
                  isLinkTarget={isTarget}
                  isLinkingActive={linkingFrom !== null}
                  startEditing={autoEditNoteId === note.id}
                  onClearStartEditing={() => setAutoEditNoteId(null)}
                  onPinPointerDown={handlePinPointerDown}
                  onPinClick={handlePinClick}
                  onCardPointerDown={handleCardPointerDown}
                  onCardClickForLink={completeLinkTo}
                  onUpdate={onUpdateNote}
                  onDelete={onDeleteNote}
                />
              );
            })}
          </div>
        </div>

        {selectedThread ? (
          <aside
            aria-label={t("boardThreadPopoverTitle")}
            className="clue-board-popover space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-semibold text-paper">
                {t("boardThreadPopoverTitle")}
              </h3>
              <button
                type="button"
                className="clue-board-btn min-h-9 px-2 py-1"
                onClick={() => setSelectedThread(null)}
              >
                ×
              </button>
            </div>

            <label className="block space-y-1 text-xs text-muted">
              <span>{t("boardThreadLabelInput")}</span>
              <input
                type="text"
                maxLength={60}
                value={threadLabelDraft}
                onChange={(event) => setThreadLabelDraft(event.target.value)}
                placeholder={t("boardThreadLabelPlaceholder")}
                className="w-full rounded-sm border border-rule bg-ink px-2.5 py-1.5 text-sm text-paper"
              />
            </label>

            <fieldset className="space-y-2">
              <legend className="font-mono text-[0.65rem] font-bold uppercase tracking-[0.1em] text-muted">
                {t("boardThreadPaletteLegend")}
              </legend>
              <div className="space-y-1">
                <span className="block text-[0.68rem] text-muted">
                  {t("boardThreadColor")}
                </span>
                <div className="clue-board-swatches">
                  {THREAD_SWATCHES.map((swatch) => {
                    const selected =
                      threadColorDraft.toLowerCase() === swatch.hex;
                    return (
                      <button
                        key={swatch.hex}
                        type="button"
                        className={`clue-board-swatch ${selected ? "clue-board-swatch--selected" : ""}`.trim()}
                        style={{ backgroundColor: swatch.hex }}
                        aria-label={`${t("boardThreadColor")}: ${swatch.label}`}
                        aria-pressed={selected}
                        onClick={() => setThreadColorDraft(swatch.hex)}
                      />
                    );
                  })}
                  <input
                    type="color"
                    aria-label={`${t("boardThreadColor")} (HEX)`}
                    value={normalizeHexInput(threadColorDraft) ?? "#b91c1c"}
                    onChange={(event) =>
                      setThreadColorDraft(event.target.value)
                    }
                    className="h-6 w-8 cursor-pointer border-0 bg-transparent p-0"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <span className="block text-[0.68rem] text-muted">
                  {t("boardThreadLabelColor")}
                </span>
                <div className="clue-board-swatches">
                  {THREAD_LABEL_SWATCHES.map((swatch) => {
                    const selected =
                      threadLabelColorDraft.toLowerCase() === swatch.hex;
                    return (
                      <button
                        key={swatch.hex}
                        type="button"
                        className={`clue-board-swatch ${selected ? "clue-board-swatch--selected" : ""}`.trim()}
                        style={{ backgroundColor: swatch.hex }}
                        aria-label={`${t("boardThreadLabelColor")}: ${swatch.label}`}
                        aria-pressed={selected}
                        onClick={() => setThreadLabelColorDraft(swatch.hex)}
                      />
                    );
                  })}
                  <input
                    type="color"
                    aria-label={`${t("boardThreadLabelColor")} (HEX)`}
                    value={
                      normalizeHexInput(threadLabelColorDraft) ?? "#f5efe2"
                    }
                    onChange={(event) =>
                      setThreadLabelColorDraft(event.target.value)
                    }
                    className="h-6 w-8 cursor-pointer border-0 bg-transparent p-0"
                  />
                </div>
              </div>
            </fieldset>

            <div className="flex flex-wrap justify-between gap-2 pt-1">
              <button
                type="button"
                className="clue-board-btn clue-board-btn--danger"
                onClick={() => {
                  void handleCutThread();
                }}
              >
                {t("boardCutThread")}
              </button>
              <button
                type="button"
                className="clue-board-btn clue-board-btn--primary"
                onClick={() => {
                  void handleSaveThread();
                }}
              >
                {t("boardSave")}
              </button>
            </div>
          </aside>
        ) : null}

        <footer className="clue-board-status-bar">
          <span>
            {linkingFrom ? t("boardLinkingHint") : t("boardPanZoomHint")}
          </span>
          <span>
            {t("boardCountsFooter", {
              clues: snapshot.clues.length,
              notes: snapshot.notes.length,
              threads: snapshot.connections.length,
            })}
          </span>
        </footer>
      </div>
    </dialog>
  );
}
