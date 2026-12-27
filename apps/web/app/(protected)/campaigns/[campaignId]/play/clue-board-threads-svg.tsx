"use client";

import { useTranslations } from "next-intl";
import { computeBezierThreadPath, type Point2D } from "./clue-board-helpers";
import type { ClueBoardConnection } from "./play-workspace-types";

export type RenderedThread = {
  connection: ClueBoardConnection;
  source: Point2D;
  target: Point2D;
};

export function ClueBoardThreadsSvg({
  threads,
  previewLine,
  onSelectThread,
}: {
  threads: RenderedThread[];
  previewLine: { source: Point2D; target: Point2D } | null;
  onSelectThread: (connection: ClueBoardConnection) => void;
}) {
  const t = useTranslations("playSession");

  return (
    <>
      <svg className="clue-board-threads-svg" aria-hidden="true">
        <defs>
          <filter
            id="clue-board-yarn-shadow"
            x="-20%"
            y="-20%"
            width="140%"
            height="140%"
          >
            <feDropShadow
              dx="0"
              dy="3"
              stdDeviation="2.5"
              floodColor="#000000"
              floodOpacity="0.65"
            />
          </filter>
        </defs>

        {threads.map(({ connection, source, target }) => {
          const { d } = computeBezierThreadPath(source, target);
          return (
            <g key={connection.id}>
              <path
                d={d}
                fill="none"
                stroke={connection.threadColor}
                strokeWidth="3"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                filter="url(#clue-board-yarn-shadow)"
              />
              <path
                d={d}
                fill="none"
                stroke="transparent"
                strokeWidth="18"
                vectorEffect="non-scaling-stroke"
                className="clue-board-thread-hit"
                onClick={(event) => {
                  event.stopPropagation();
                  onSelectThread(connection);
                }}
              />
            </g>
          );
        })}

        {previewLine ? (
          <path
            d={
              computeBezierThreadPath(previewLine.source, previewLine.target).d
            }
            fill="none"
            stroke="#eab308"
            strokeWidth="2.5"
            strokeDasharray="6 6"
            vectorEffect="non-scaling-stroke"
          />
        ) : null}
      </svg>

      {threads.map(({ connection, source, target }) => {
        const { midX, midY } = computeBezierThreadPath(source, target);
        if (connection.label) {
          return (
            <button
              key={`pill-${connection.id}`}
              type="button"
              className="clue-board-thread-pill"
              style={{
                left: `${midX}px`,
                top: `${midY}px`,
                borderColor: connection.threadColor,
                color: connection.labelTextColor,
              }}
              aria-label={t("boardEditThreadLabel", {
                label: connection.label,
              })}
              data-thread-id={connection.id}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                onSelectThread(connection);
              }}
            >
              {connection.label}
            </button>
          );
        }
        return (
          <button
            key={`knot-${connection.id}`}
            type="button"
            className="clue-board-thread-knot"
            style={{
              left: `${midX}px`,
              top: `${midY}px`,
              backgroundColor: connection.threadColor,
            }}
            aria-label={t("boardEditUnlabeledThread")}
            data-thread-id={connection.id}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              onSelectThread(connection);
            }}
          />
        );
      })}
    </>
  );
}
