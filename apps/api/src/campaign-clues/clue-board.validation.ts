import { BadRequestException } from '@nestjs/common';
import type { ClueBoardNodeKind } from '../database/schema';
import { isRecord, isUuid } from '../play-sessions/play-sessions.validation';

export const CLUE_BOARD_MIN_COORD = -5000;
export const CLUE_BOARD_MAX_COORD = 5000;
export const CLUE_BOARD_MAX_NOTE_TEXT = 300;
export const CLUE_BOARD_MAX_LABEL = 60;
export const CLUE_BOARD_MAX_NOTES = 150;
export const CLUE_BOARD_MAX_CONNECTIONS = 300;

export const DEFAULT_NOTE_PAPER_COLOR = '#f5e1a4';
export const DEFAULT_NOTE_TEXT_COLOR = '#1f1915';
export const DEFAULT_THREAD_COLOR = '#b91c1c';
export const DEFAULT_THREAD_LABEL_COLOR = '#f5efe2';

const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;
const SLOT_SPACING_X = 280;
const SLOT_SPACING_Y = 210;
const SLOT_CLEARANCE = 60;
const SLOT_GRID_COLUMNS = 5;
const MAX_SLOT_ATTEMPTS = 250;

const PUBLISH_KEYS = new Set(['clueId', 'positionX', 'positionY']);
const POSITION_KEYS = new Set(['positionX', 'positionY']);
const CREATE_NOTE_KEYS = new Set([
  'text',
  'paperColor',
  'textColor',
  'positionX',
  'positionY',
]);
const UPDATE_NOTE_KEYS = new Set([
  'text',
  'paperColor',
  'textColor',
  'positionX',
  'positionY',
]);
const CREATE_CONNECTION_KEYS = new Set([
  'source',
  'target',
  'label',
  'threadColor',
  'labelTextColor',
]);
const UPDATE_CONNECTION_KEYS = new Set([
  'label',
  'threadColor',
  'labelTextColor',
]);
const CLEAR_KEYS = new Set(['scope']);
const NODE_REF_KEYS = new Set(['kind', 'id']);

export interface BoardPoint {
  x: number;
  y: number;
}

export interface ParsedNodeRef {
  kind: ClueBoardNodeKind;
  id: string;
}

export interface ParsedPublishInput {
  clueId: string;
  positionX: number | undefined;
  positionY: number | undefined;
}

export interface ParsedCreateNoteInput {
  text: string;
  paperColor: string;
  textColor: string;
  positionX: number | undefined;
  positionY: number | undefined;
}

export interface ParsedUpdateNoteInput {
  text: string | undefined;
  paperColor: string | undefined;
  textColor: string | undefined;
  positionX: number | undefined;
  positionY: number | undefined;
  hasContentUpdate: boolean;
  hasPositionUpdate: boolean;
}

export interface ParsedCreateConnectionInput {
  source: ParsedNodeRef;
  target: ParsedNodeRef;
  label: string | null;
  threadColor: string;
  labelTextColor: string;
}

export interface ParsedUpdateConnectionInput {
  label: string | null | undefined;
  threadColor: string | undefined;
  labelTextColor: string | undefined;
}

export type ClearBoardScope = 'notes-and-connections' | 'connections-only';

function assertAllowedKeys(
  value: Record<string, unknown>,
  allowed: Set<string>,
): void {
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) {
      throw new BadRequestException('Campo não permitido');
    }
  }
}

export function parseHexColor(value: unknown, fieldName: string): string {
  if (typeof value !== 'string' || !HEX_COLOR_PATTERN.test(value)) {
    throw new BadRequestException(
      `${fieldName} deve estar no formato hexadecimal #RRGGBB`,
    );
  }
  return value.toLowerCase();
}

export function parseCoordinate(value: unknown, fieldName: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new BadRequestException(`${fieldName} deve ser um número válido`);
  }
  const rounded = Math.round(value);
  if (rounded < CLUE_BOARD_MIN_COORD || rounded > CLUE_BOARD_MAX_COORD) {
    throw new BadRequestException(
      `${fieldName} deve estar entre ${CLUE_BOARD_MIN_COORD} e ${CLUE_BOARD_MAX_COORD}`,
    );
  }
  return rounded;
}

function parseNoteText(value: unknown): string {
  if (typeof value !== 'string') {
    throw new BadRequestException('O texto do Post-it é obrigatório');
  }
  const trimmed = value.trim();
  if (trimmed.length < 1 || trimmed.length > CLUE_BOARD_MAX_NOTE_TEXT) {
    throw new BadRequestException(
      `O texto do Post-it deve ter entre 1 e ${CLUE_BOARD_MAX_NOTE_TEXT} caracteres`,
    );
  }
  return trimmed;
}

function parseConnectionLabel(value: unknown): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value !== 'string') {
    throw new BadRequestException('O rótulo do fio deve ser texto');
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (trimmed.length > CLUE_BOARD_MAX_LABEL) {
    throw new BadRequestException(
      `O rótulo do fio deve ter no máximo ${CLUE_BOARD_MAX_LABEL} caracteres`,
    );
  }
  return trimmed;
}

function parseNodeRef(value: unknown, fieldName: string): ParsedNodeRef {
  if (!isRecord(value)) {
    throw new BadRequestException(`${fieldName} inválido`);
  }
  assertAllowedKeys(value, NODE_REF_KEYS);
  if (value.kind !== 'clue' && value.kind !== 'note') {
    throw new BadRequestException(`${fieldName}.kind deve ser clue ou note`);
  }
  if (!isUuid(value.id)) {
    throw new BadRequestException(`${fieldName}.id deve ser um UUID`);
  }
  return { kind: value.kind, id: value.id };
}

export function parsePublishBoardBody(body: unknown): ParsedPublishInput {
  if (!isRecord(body)) {
    throw new BadRequestException('Corpo da publicação inválido');
  }
  assertAllowedKeys(body, PUBLISH_KEYS);
  if (!isUuid(body.clueId)) {
    throw new BadRequestException('clueId must be a UUID');
  }
  const positionX =
    body.positionX === undefined
      ? undefined
      : parseCoordinate(body.positionX, 'positionX');
  const positionY =
    body.positionY === undefined
      ? undefined
      : parseCoordinate(body.positionY, 'positionY');
  return { clueId: body.clueId, positionX, positionY };
}

export function parsePositionBody(body: unknown): {
  positionX: number;
  positionY: number;
} {
  if (!isRecord(body)) {
    throw new BadRequestException('Corpo de posição inválido');
  }
  assertAllowedKeys(body, POSITION_KEYS);
  return {
    positionX: parseCoordinate(body.positionX, 'positionX'),
    positionY: parseCoordinate(body.positionY, 'positionY'),
  };
}

export function parseCreateNoteBody(body: unknown): ParsedCreateNoteInput {
  if (!isRecord(body)) {
    throw new BadRequestException('Corpo do Post-it inválido');
  }
  assertAllowedKeys(body, CREATE_NOTE_KEYS);
  return {
    text: parseNoteText(body.text),
    paperColor:
      body.paperColor === undefined
        ? DEFAULT_NOTE_PAPER_COLOR
        : parseHexColor(body.paperColor, 'paperColor'),
    textColor:
      body.textColor === undefined
        ? DEFAULT_NOTE_TEXT_COLOR
        : parseHexColor(body.textColor, 'textColor'),
    positionX:
      body.positionX === undefined
        ? undefined
        : parseCoordinate(body.positionX, 'positionX'),
    positionY:
      body.positionY === undefined
        ? undefined
        : parseCoordinate(body.positionY, 'positionY'),
  };
}

export function parseUpdateNoteBody(body: unknown): ParsedUpdateNoteInput {
  if (!isRecord(body)) {
    throw new BadRequestException('Corpo de atualização inválido');
  }
  assertAllowedKeys(body, UPDATE_NOTE_KEYS);
  const text = body.text === undefined ? undefined : parseNoteText(body.text);
  const paperColor =
    body.paperColor === undefined
      ? undefined
      : parseHexColor(body.paperColor, 'paperColor');
  const textColor =
    body.textColor === undefined
      ? undefined
      : parseHexColor(body.textColor, 'textColor');
  const positionX =
    body.positionX === undefined
      ? undefined
      : parseCoordinate(body.positionX, 'positionX');
  const positionY =
    body.positionY === undefined
      ? undefined
      : parseCoordinate(body.positionY, 'positionY');
  const hasContentUpdate =
    text !== undefined || paperColor !== undefined || textColor !== undefined;
  const hasPositionUpdate = positionX !== undefined || positionY !== undefined;
  if (!hasContentUpdate && !hasPositionUpdate) {
    throw new BadRequestException('Informe ao menos um campo para atualizar');
  }
  return {
    text,
    paperColor,
    textColor,
    positionX,
    positionY,
    hasContentUpdate,
    hasPositionUpdate,
  };
}

export function parseCreateConnectionBody(
  body: unknown,
): ParsedCreateConnectionInput {
  if (!isRecord(body)) {
    throw new BadRequestException('Corpo da conexão inválido');
  }
  assertAllowedKeys(body, CREATE_CONNECTION_KEYS);
  const source = parseNodeRef(body.source, 'source');
  const target = parseNodeRef(body.target, 'target');
  if (source.kind === target.kind && source.id === target.id) {
    throw new BadRequestException(
      'Não é possível conectar um item a ele mesmo',
    );
  }
  return {
    source,
    target,
    label: parseConnectionLabel(body.label),
    threadColor:
      body.threadColor === undefined
        ? DEFAULT_THREAD_COLOR
        : parseHexColor(body.threadColor, 'threadColor'),
    labelTextColor:
      body.labelTextColor === undefined
        ? DEFAULT_THREAD_LABEL_COLOR
        : parseHexColor(body.labelTextColor, 'labelTextColor'),
  };
}

export function parseUpdateConnectionBody(
  body: unknown,
): ParsedUpdateConnectionInput {
  if (!isRecord(body)) {
    throw new BadRequestException('Corpo de atualização inválido');
  }
  assertAllowedKeys(body, UPDATE_CONNECTION_KEYS);
  const label =
    body.label === undefined ? undefined : parseConnectionLabel(body.label);
  const threadColor =
    body.threadColor === undefined
      ? undefined
      : parseHexColor(body.threadColor, 'threadColor');
  const labelTextColor =
    body.labelTextColor === undefined
      ? undefined
      : parseHexColor(body.labelTextColor, 'labelTextColor');
  if (
    label === undefined &&
    threadColor === undefined &&
    labelTextColor === undefined
  ) {
    throw new BadRequestException('Informe ao menos um campo para atualizar');
  }
  return { label, threadColor, labelTextColor };
}

export function parseClearBoardBody(body: unknown): ClearBoardScope {
  if (!isRecord(body)) {
    throw new BadRequestException('Corpo da limpeza inválido');
  }
  assertAllowedKeys(body, CLEAR_KEYS);
  if (
    body.scope !== 'notes-and-connections' &&
    body.scope !== 'connections-only'
  ) {
    throw new BadRequestException('Escopo de limpeza inválido');
  }
  return body.scope;
}

export function buildConnectionPairKey(
  first: ParsedNodeRef,
  second: ParsedNodeRef,
): string {
  const leftKey = `${first.kind}:${first.id}`;
  const rightKey = `${second.kind}:${second.id}`;
  return leftKey < rightKey
    ? `${leftKey}|${rightKey}`
    : `${rightKey}|${leftKey}`;
}

export function clampBoardCoord(value: number): number {
  const rounded = Math.round(value);
  return Math.max(
    CLUE_BOARD_MIN_COORD,
    Math.min(CLUE_BOARD_MAX_COORD, rounded),
  );
}

export function computeNonOverlappingSlot(
  existing: readonly BoardPoint[],
  anchor: BoardPoint = { x: 0, y: 0 },
): BoardPoint {
  const baseX = clampBoardCoord(anchor.x);
  const baseY = clampBoardCoord(anchor.y);
  for (let index = 0; index < MAX_SLOT_ATTEMPTS; index += 1) {
    const col = index % SLOT_GRID_COLUMNS;
    const row = Math.floor(index / SLOT_GRID_COLUMNS);
    const offsetX =
      col === 0
        ? 0
        : Math.ceil(col / 2) * SLOT_SPACING_X * (col % 2 === 1 ? 1 : -1);
    const offsetY =
      row === 0
        ? 0
        : Math.ceil(row / 2) * SLOT_SPACING_Y * (row % 2 === 1 ? 1 : -1);
    const candidateX = clampBoardCoord(baseX + offsetX);
    const candidateY = clampBoardCoord(baseY + offsetY);
    const hasOverlap = existing.some(
      (point) =>
        Math.abs(point.x - candidateX) < SLOT_CLEARANCE &&
        Math.abs(point.y - candidateY) < SLOT_CLEARANCE,
    );
    if (!hasOverlap) {
      return { x: candidateX, y: candidateY };
    }
  }
  return {
    x: clampBoardCoord(baseX + SLOT_CLEARANCE),
    y: clampBoardCoord(baseY + SLOT_CLEARANCE),
  };
}
