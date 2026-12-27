import type { JSONContent } from "@tiptap/core";
import type { BoardNodeRef, ClueBoardSnapshot } from "./play-workspace-types";

export const CLUE_CARD_WIDTH = 248;
export const NOTE_CARD_WIDTH = 220;
export const CARD_ESTIMATED_HEIGHT = 210;
export const MIN_BOARD_ZOOM = 0.35;
export const MAX_BOARD_ZOOM = 1.85;
export const DEFAULT_NOTE_PAPER_COLOR = "#f5e1a4";
export const DEFAULT_NOTE_TEXT_COLOR = "#1f1915";
export const DEFAULT_THREAD_COLOR = "#b91c1c";
export const DEFAULT_THREAD_LABEL_COLOR = "#f5efe2";
export const SVG_CANVAS_OFFSET = 5200;

export const NOTE_PAPER_SWATCHES = [
  { hex: "#f5e1a4", label: "Âmbar envelhecido" },
  { hex: "#d6c3a1", label: "Papel kraft" },
  { hex: "#e5a3a3", label: "Carmesim desbotado" },
  { hex: "#cbd5e1", label: "Ardósia de arquivo" },
  { hex: "#1c181d", label: "Giz no escuro" },
] as const;

export const NOTE_TEXT_SWATCHES = [
  { hex: "#1f1915", label: "Tinta escura" },
  { hex: "#7f1d1d", label: "Sangue seco" },
  { hex: "#1e293b", label: "Grafite" },
  { hex: "#f4eee2", label: "Giz claro" },
] as const;

export const THREAD_SWATCHES = [
  { hex: "#b91c1c", label: "Sangue" },
  { hex: "#eab308", label: "Conhecimento" },
  { hex: "#9333ea", label: "Energia" },
  { hex: "#64748b", label: "Morte" },
  { hex: "#f4eee2", label: "Giz branco" },
  { hex: "#10b981", label: "Esmeralda" },
] as const;

export const THREAD_LABEL_SWATCHES = [
  { hex: "#f5efe2", label: "Giz claro" },
  { hex: "#fde68a", label: "Ouro" },
  { hex: "#fecaca", label: "Rosa pálido" },
  { hex: "#1f1915", label: "Tinta escura" },
] as const;

export type BoardCamera = {
  panX: number;
  panY: number;
  zoom: number;
};

export type Point2D = {
  x: number;
  y: number;
};

function collectTextNodes(node: JSONContent | null | undefined): string[] {
  if (!node) {
    return [];
  }
  const parts: string[] = [];
  if (typeof node.text === "string" && node.text.trim()) {
    parts.push(node.text.trim());
  }
  if (Array.isArray(node.content)) {
    for (const child of node.content) {
      parts.push(...collectTextNodes(child));
    }
  }
  return parts;
}

export function extractClueExcerpt(
  content: JSONContent | null | undefined,
  maxChars = 180,
): string {
  const joined = collectTextNodes(content)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  if (joined.length <= maxChars) {
    return joined;
  }
  return `${joined.slice(0, maxChars - 1).trimEnd()}…`;
}

export function getNodeKey(ref: BoardNodeRef): string {
  return `${ref.kind}:${ref.id}`;
}

export function getNodePinAnchor(
  kind: "clue" | "note",
  positionX: number,
  positionY: number,
): Point2D {
  const width = kind === "clue" ? CLUE_CARD_WIDTH : NOTE_CARD_WIDTH;
  return {
    x: positionX + width / 2,
    y: positionY + 2,
  };
}

export function computeBezierThreadPath(
  source: Point2D,
  target: Point2D,
): { d: string; midX: number; midY: number; ctrlX: number; ctrlY: number } {
  const dx = target.x - source.x;
  const dy = target.y - source.y;
  const distance = Math.hypot(dx, dy);
  const sag = Math.min(96, Math.max(24, distance * 0.18));
  const ctrlX = (source.x + target.x) / 2;
  const ctrlY = (source.y + target.y) / 2 + sag;
  const sx = source.x + SVG_CANVAS_OFFSET;
  const sy = source.y + SVG_CANVAS_OFFSET;
  const cx = ctrlX + SVG_CANVAS_OFFSET;
  const cy = ctrlY + SVG_CANVAS_OFFSET;
  const tx = target.x + SVG_CANVAS_OFFSET;
  const ty = target.y + SVG_CANVAS_OFFSET;
  // Exact quadratic Bezier midpoint at t = 0.5
  const midX = 0.25 * source.x + 0.5 * ctrlX + 0.25 * target.x;
  const midY = 0.25 * source.y + 0.5 * ctrlY + 0.25 * target.y;
  return {
    d: `M ${sx} ${sy} Q ${cx} ${cy} ${tx} ${ty}`,
    midX,
    midY,
    ctrlX,
    ctrlY,
  };
}

export function clampBoardZoom(zoom: number): number {
  return Math.max(MIN_BOARD_ZOOM, Math.min(MAX_BOARD_ZOOM, zoom));
}

export function clampBoardCoord(value: number): number {
  return Math.max(-5000, Math.min(5000, Math.round(value)));
}

export function computeFitAllCamera(
  snapshot: ClueBoardSnapshot,
  viewportWidth: number,
  viewportHeight: number,
): BoardCamera {
  const items = [
    ...snapshot.clues.map((clue) => ({
      x: clue.positionX,
      y: clue.positionY,
      w: CLUE_CARD_WIDTH,
      h: CARD_ESTIMATED_HEIGHT,
    })),
    ...snapshot.notes.map((note) => ({
      x: note.positionX,
      y: note.positionY,
      w: NOTE_CARD_WIDTH,
      h: CARD_ESTIMATED_HEIGHT,
    })),
  ];

  const safeW = Math.max(320, viewportWidth);
  const safeH = Math.max(240, viewportHeight);

  if (items.length === 0) {
    return { panX: safeW / 2 - 124, panY: safeH / 2 - 90, zoom: 1 };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const item of items) {
    minX = Math.min(minX, item.x);
    minY = Math.min(minY, item.y);
    maxX = Math.max(maxX, item.x + item.w);
    maxY = Math.max(maxY, item.y + item.h);
  }

  const padding = 88;
  const contentW = Math.max(200, maxX - minX + padding * 2);
  const contentH = Math.max(180, maxY - minY + padding * 2);
  const rawZoom = Math.min(safeW / contentW, safeH / contentH);
  const zoom = clampBoardZoom(Math.min(1, rawZoom));
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  return {
    panX: Math.round(safeW / 2 - centerX * zoom),
    panY: Math.round(safeH / 2 - centerY * zoom),
    zoom,
  };
}

export function getViewportCenterWorldCoords(
  camera: BoardCamera,
  viewportWidth: number,
  viewportHeight: number,
  cardWidth: number,
  existingPoints: Point2D[] = [],
): Point2D {
  const baseX = clampBoardCoord(
    (viewportWidth / 2 - camera.panX) / camera.zoom - cardWidth / 2,
  );
  const baseY = clampBoardCoord(
    (viewportHeight / 2 - camera.panY) / camera.zoom - 90,
  );
  if (existingPoints.length === 0) {
    return { x: baseX, y: baseY };
  }
  const spacingX = 280;
  const spacingY = 230;
  const candidates: Point2D[] = [
    { x: baseX, y: baseY },
    { x: baseX + spacingX, y: baseY },
    { x: baseX - spacingX, y: baseY },
    { x: baseX, y: baseY + spacingY },
    { x: baseX + spacingX, y: baseY + spacingY },
    { x: baseX - spacingX, y: baseY + spacingY },
    { x: baseX, y: baseY - spacingY },
  ];
  for (const candidate of candidates) {
    const x = clampBoardCoord(candidate.x);
    const y = clampBoardCoord(candidate.y);
    const hasCollision = existingPoints.some(
      (point) => Math.abs(point.x - x) < 120 && Math.abs(point.y - y) < 100,
    );
    if (!hasCollision) {
      return { x, y };
    }
  }
  const offset = existingPoints.length % 8;
  return {
    x: clampBoardCoord(baseX + offset * 48),
    y: clampBoardCoord(baseY + offset * 48),
  };
}

export function normalizeHexInput(value: string): string | null {
  const trimmed = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  return null;
}
