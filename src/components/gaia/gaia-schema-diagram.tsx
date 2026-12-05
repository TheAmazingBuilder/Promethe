/**
 * Gaia - static ICT / SMC schema renderer.
 *
 * Draws a stored schema (blank grid or chart screenshot background plus
 * typed elements in normalized coordinates) as SVG. Used by the note
 * block renderer, the print sheet and the schema editor, so a schema
 * always draws the same way everywhere. Colors come from the element
 * type, never from stored values.
 */
import * as React from "react";
import {
  GAIA_SCHEMA_ARROW_COLOR,
  GAIA_SCHEMA_CANDLE_BEAR,
  GAIA_SCHEMA_CANDLE_BULL,
  GAIA_SCHEMA_LINE_COLOR,
  GAIA_SCHEMA_ZONE_COLORS,
  gaiaSchemaCanvasSize,
  gaiaSchemaCropOf,
  gaiaSchemaElementCenter,
  gaiaSchemaSourceSize,
  type GaiaSchema,
  type GaiaSchemaElement,
} from "@/lib/gaia/schema";

/** Rotation in degrees for the element kinds that support it (V2). */
export function schemaElementRotation(element: GaiaSchemaElement): number {
  if (
    element.kind === "line" ||
    element.kind === "arrow" ||
    element.kind === "label" ||
    element.kind === "text"
  ) {
    return element.rotation ?? 0;
  }
  return 0;
}

/** SVG transform rotating an element around its center, when rotated. */
export function schemaElementTransform(
  element: GaiaSchemaElement,
  width: number,
  height: number,
): string | undefined {
  const rotation = schemaElementRotation(element);
  if (rotation === 0) return undefined;
  const center = gaiaSchemaElementCenter(element);
  return `rotate(${rotation} ${center.x * width} ${center.y * height})`;
}

export function SchemaElementShape({
  element,
  width,
  height,
  selected = false,
  onPointerDown,
}: {
  element: GaiaSchemaElement;
  width: number;
  height: number;
  selected?: boolean;
  onPointerDown?: (event: React.PointerEvent<SVGElement>) => void;
}) {
  const fontSize = Math.max(11, width * 0.024);
  const selectionStroke = selected ? 2.5 : 0;
  const transform = schemaElementTransform(element, width, height);
  const interactive = onPointerDown
    ? { onPointerDown, style: { cursor: "move" } as React.CSSProperties }
    : {};

  switch (element.kind) {
    case "candle": {
      const color = element.bullish ? GAIA_SCHEMA_CANDLE_BULL : GAIA_SCHEMA_CANDLE_BEAR;
      const cx = element.x * width;
      const w = Math.max(3, element.w * width);
      const top = Math.min(element.bodyTop, element.bodyBottom) * height;
      const bodyH = Math.max(2, Math.abs(element.bodyBottom - element.bodyTop) * height);
      return (
        <g {...interactive}>
          <line
            x1={cx}
            y1={element.wickTop * height}
            x2={cx}
            y2={element.wickBottom * height}
            stroke={color}
            strokeWidth={1.6 + selectionStroke}
            vectorEffect="non-scaling-stroke"
          />
          <rect
            x={cx - w / 2}
            y={top}
            width={w}
            height={bodyH}
            rx={1}
            fill={color}
            stroke={selected ? "#0ea5e9" : color}
            strokeWidth={1 + selectionStroke}
            vectorEffect="non-scaling-stroke"
          />
        </g>
      );
    }
    case "zone": {
      const color = GAIA_SCHEMA_ZONE_COLORS[element.zoneType];
      const x = element.x * width;
      const y = element.y * height;
      return (
        <g {...interactive}>
          <rect
            x={x}
            y={y}
            width={element.w * width}
            height={element.h * height}
            rx={2}
            fill={color}
            fillOpacity={0.16}
            stroke={selected ? "#0ea5e9" : color}
            strokeWidth={1.2 + selectionStroke}
            strokeDasharray="5 3"
            vectorEffect="non-scaling-stroke"
          />
          {element.label ? (
            <text
              x={x + 5}
              y={y + fontSize + 2}
              fontSize={fontSize * 0.85}
              fontWeight={700}
              fill={color}
              paintOrder="stroke"
              stroke="rgba(0,0,0,0.55)"
              strokeWidth={Math.max(2, width * 0.003)}
              strokeLinejoin="round"
            >
              {element.label}
            </text>
          ) : null}
        </g>
      );
    }
    case "line": {
      const x1 = element.x1 * width;
      const y1 = element.y1 * height;
      const x2 = element.x2 * width;
      const y2 = element.y2 * height;
      return (
        <g {...interactive} transform={transform}>
          <line
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={selected ? "#0ea5e9" : GAIA_SCHEMA_LINE_COLOR}
            strokeWidth={1.6 + selectionStroke}
            strokeDasharray={element.dashed ? "7 5" : undefined}
            vectorEffect="non-scaling-stroke"
          />
          {element.label ? (
            <text
              x={Math.min(x1, x2) + 5}
              y={y1 - 5}
              fontSize={fontSize * 0.85}
              fontWeight={700}
              fill={GAIA_SCHEMA_LINE_COLOR}
              paintOrder="stroke"
              stroke="rgba(0,0,0,0.55)"
              strokeWidth={Math.max(2, width * 0.003)}
              strokeLinejoin="round"
            >
              {element.label}
            </text>
          ) : null}
        </g>
      );
    }
    case "arrow": {
      const x1 = element.x1 * width;
      const y1 = element.y1 * height;
      const x2 = element.x2 * width;
      const y2 = element.y2 * height;
      const markerId = `schema-arrow-${element.id}`;
      return (
        <g {...interactive} transform={transform}>
          <defs>
            <marker id={markerId} markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
              <path d="M0,0 L0,6 L7,3 z" fill={GAIA_SCHEMA_ARROW_COLOR} />
            </marker>
          </defs>
          <line
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={selected ? "#0ea5e9" : GAIA_SCHEMA_ARROW_COLOR}
            strokeWidth={2 + selectionStroke}
            markerEnd={`url(#${markerId})`}
            vectorEffect="non-scaling-stroke"
          />
        </g>
      );
    }
    case "label":
      return (
        <text
          {...interactive}
          transform={transform}
          x={element.x * width}
          y={element.y * height}
          fontSize={fontSize}
          fontWeight={800}
          fill={selected ? "#0ea5e9" : "currentColor"}
          paintOrder="stroke"
          stroke="rgba(0,0,0,0.55)"
          strokeWidth={Math.max(2, width * 0.003)}
          strokeLinejoin="round"
        >
          {element.text}
        </text>
      );
    case "text":
      return (
        <text
          {...interactive}
          transform={transform}
          x={element.x * width}
          y={element.y * height}
          fontSize={fontSize * 0.9}
          fontWeight={600}
          fill={selected ? "#0ea5e9" : "currentColor"}
          paintOrder="stroke"
          stroke="rgba(0,0,0,0.55)"
          strokeWidth={Math.max(2, width * 0.003)}
          strokeLinejoin="round"
        >
          {element.text}
        </text>
      );
  }
}

export function SchemaGlyph({
  schema,
  src,
  title,
}: {
  schema: GaiaSchema;
  src?: string;
  title?: string;
}) {
  const { width, height } = gaiaSchemaCanvasSize(schema);
  const gridId = React.useId().replace(/[^a-zA-Z0-9]/g, "");
  const isImage = schema.background.kind === "image";
  const source = gaiaSchemaSourceSize(schema);
  const crop = gaiaSchemaCropOf(schema);
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="block h-auto w-full"
      role="img"
      aria-label={title ?? "ICT / SMC schema"}
      preserveAspectRatio="xMidYMid meet"
    >
      {isImage && src ? (
        <image
          href={src}
          x={-crop.x * source.width}
          y={-crop.y * source.height}
          width={source.width}
          height={source.height}
          preserveAspectRatio="none"
        />
      ) : (
        <>
          <defs>
            <pattern id={`schema-grid-${gridId}`} width={width / 20} height={height / 12} patternUnits="userSpaceOnUse">
              <path
                d={`M ${width / 20} 0 L 0 0 0 ${height / 12}`}
                fill="none"
                stroke="currentColor"
                strokeOpacity={0.12}
                strokeWidth={1}
              />
            </pattern>
          </defs>
          <rect x={0} y={0} width={width} height={height} fill={`url(#schema-grid-${gridId})`} />
        </>
      )}
      {schema.elements.map((element) => (
        <SchemaElementShape key={element.id} element={element} width={width} height={height} />
      ))}
    </svg>
  );
}
