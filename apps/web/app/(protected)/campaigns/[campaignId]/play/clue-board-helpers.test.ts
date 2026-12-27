import { describe, expect, it } from "vitest";
import {
  computeBezierThreadPath,
  computeFitAllCamera,
  extractClueExcerpt,
  getNodePinAnchor,
  normalizeHexInput,
} from "./clue-board-helpers";
import { EMPTY_CLUE_BOARD_SNAPSHOT } from "./play-workspace-types";

describe("clue-board-helpers", () => {
  it("extracts concise plain-text excerpts from TipTap JSON", () => {
    const excerpt = extractClueExcerpt(
      {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [{ type: "text", text: "Primeira linha." }],
          },
          {
            type: "paragraph",
            content: [{ type: "text", text: "Segunda linha importante." }],
          },
        ],
      },
      28,
    );
    expect(excerpt).toBe("Primeira linha. Segunda lin…");
  });

  it("computes pushpin anchors and quadratic bezier midpoints", () => {
    const a = getNodePinAnchor("clue", 0, 0);
    const b = getNodePinAnchor("note", 300, 100);
    expect(a.x).toBe(124);
    expect(b.x).toBe(410);
    const curve = computeBezierThreadPath(a, b);
    expect(curve.d).toContain("M ");
    expect(curve.d).toContain(" Q ");
    expect(curve.midX).toBeCloseTo((a.x + b.x) / 2);
    expect(curve.midY).toBeGreaterThan((a.y + b.y) / 2);
  });

  it("fits all board items inside the viewport camera", () => {
    const emptyCam = computeFitAllCamera(EMPTY_CLUE_BOARD_SNAPSHOT, 1200, 800);
    expect(emptyCam.zoom).toBe(1);

    const cam = computeFitAllCamera(
      {
        clues: [
          {
            clueId: "c1",
            kind: "text",
            title: "A",
            style: "plain-document",
            content: null,
            altText: null,
            transcription: null,
            image: null,
            publishedByUserId: "u1",
            publishedByRole: "gm",
            positionX: -600,
            positionY: -400,
            publishedAt: "2026-01-01T00:00:00Z",
            updatedAt: "2026-01-01T00:00:00Z",
          },
        ],
        notes: [
          {
            id: "n1",
            authorUserId: "u1",
            authorName: "Ana",
            authorRole: "player",
            text: "Nota",
            paperColor: "#f5e1a4",
            textColor: "#1f1915",
            positionX: 800,
            positionY: 500,
            createdAt: "2026-01-01T00:00:00Z",
            updatedAt: "2026-01-01T00:00:00Z",
          },
        ],
        connections: [],
      },
      1000,
      700,
    );
    expect(cam.zoom).toBeGreaterThanOrEqual(0.35);
    expect(cam.zoom).toBeLessThanOrEqual(1);
  });

  it("normalizes valid hex color strings and rejects unsafe values", () => {
    expect(normalizeHexInput("#ABCDEF")).toBe("#abcdef");
    expect(normalizeHexInput("red")).toBeNull();
    expect(normalizeHexInput("#123")).toBeNull();
  });
});
