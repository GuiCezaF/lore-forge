"use client";

export type DiceSides = 4 | 6 | 8 | 10 | 12 | 20 | 100;

export const DICE_SIDES_OPTIONS: readonly DiceSides[] = [
  4, 6, 8, 10, 12, 20, 100,
];

export function resolveDiceSides(sides: number | null | undefined): DiceSides {
  if (
    sides === 4 ||
    sides === 6 ||
    sides === 8 ||
    sides === 10 ||
    sides === 12 ||
    sides === 20 ||
    sides === 100
  ) {
    return sides;
  }
  return 20;
}

function renderPolyhedron(sides: DiceSides) {
  switch (sides) {
    case 4:
      return (
        <>
          <polygon points="32,6 58,54 6,54" className="dice-icon__outer" />
          <path
            d="M32 6 L32 39 M6 54 L32 39 L58 54"
            className="dice-icon__facet"
          />
        </>
      );
    case 6:
      return (
        <>
          <rect
            x="10"
            y="10"
            width="44"
            height="44"
            rx="6"
            className="dice-icon__outer"
          />
          <rect
            x="16"
            y="16"
            width="32"
            height="32"
            rx="3"
            className="dice-icon__facet"
          />
        </>
      );
    case 8:
      return (
        <>
          <polygon
            points="32,5 57,32 32,59 7,32"
            className="dice-icon__outer"
          />
          <path d="M32 5 L32 59 M7 32 L57 32" className="dice-icon__facet" />
        </>
      );
    case 10:
      return (
        <>
          <polygon
            points="32,5 57,26 48,47 32,59 16,47 7,26"
            className="dice-icon__outer"
          />
          <path
            d="M32 5 L18 33 L32 59 L46 33 Z M7 26 L18 33 L46 33 L57 26"
            className="dice-icon__facet"
          />
        </>
      );
    case 12:
      return (
        <>
          <polygon
            points="32,5 52,14 58,36 44,57 20,57 6,36 12,14"
            className="dice-icon__outer"
          />
          <polygon
            points="32,16 46,27 41,44 23,44 18,27"
            className="dice-icon__facet"
          />
        </>
      );
    case 100:
      return (
        <>
          <polygon
            points="32,5 58,24 49,50 32,59 15,50 6,24"
            className="dice-icon__outer"
          />
          <polygon
            points="32,12 49,25 43,46 32,52 21,46 15,25"
            className="dice-icon__facet"
          />
        </>
      );
    case 20:
    default:
      return (
        <>
          <polygon
            points="32,4 56,18 56,46 32,60 8,46 8,18"
            className="dice-icon__outer"
          />
          <polygon points="32,14 49,42 15,42" className="dice-icon__facet" />
          <path
            d="M32 4 L32 14 M8 18 L32 14 L56 18 M8 46 L15 42 L32 60 L49 42 L56 46"
            className="dice-icon__facet"
          />
        </>
      );
  }
}

export function DiceIcon({
  sides,
  value,
  size = "md",
  className = "",
}: {
  sides: DiceSides;
  value?: string | number;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const displayValue = value === undefined ? undefined : String(value);
  const valueClass =
    displayValue && displayValue.length >= 3
      ? "dice-icon__value dice-icon__value--small"
      : "dice-icon__value";

  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      className={`dice-icon dice-icon--${size} ${className}`.trim()}
    >
      {renderPolyhedron(sides)}
      {displayValue !== undefined ? (
        <text x="32" y={sides === 4 ? "39" : "33"} className={valueClass}>
          {displayValue}
        </text>
      ) : null}
    </svg>
  );
}
