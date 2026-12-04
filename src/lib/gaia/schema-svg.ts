/**
 * Gaia - standalone SVG serialization of a schema, for PNG export.
 *
 * Mirrors the React renderer (gaia-schema-diagram.tsx) as a plain string
 * so the browser can rasterize it on a canvas without any server call.
 * Pure module: geometry and colors come from schema.ts, text is XML
 * escaped, and the background image rides on the caller-provided src
 * (already checked by isSafeImageSrc at write time).
 */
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
} from "./schema";

const EXPORT_TEXT_COLOR = "#f8fafc";
const EXPORT_BACKGROUND = "#111827";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function rotationOf(element: GaiaSchemaElement): number {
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

function elementSvg(element: GaiaSchemaElement, width: number, height: number): string {
  const fontSize = Math.max(11, width * 0.024);
  const halo = `paint-order="stroke" stroke="rgba(0,0,0,0.55)" stroke-width="${Math.max(2, width * 0.003)}" stroke-linejoin="round"`;
  const rotation = rotationOf(element);
  const center = gaiaSchemaElementCenter(element);
  const transform =
    rotation !== 0
      ? ` transform="rotate(${rotation} ${center.x * width} ${center.y * height})"`
      : "";
  switch (element.kind) {
    case "candle": {
      const color = element.bullish ? GAIA_SCHEMA_CANDLE_BULL : GAIA_SCHEMA_CANDLE_BEAR;
      const cx = element.x * width;
      const w = Math.max(3, element.w * width);
      const top = Math.min(element.bodyTop, element.bodyBottom) * height;
      const bodyH = Math.max(2, Math.abs(element.bodyBottom - element.bodyTop) * height);
      return (
        `<g>` +
        `<line x1="${cx}" y1="${element.wickTop * height}" x2="${cx}" y2="${element.wickBottom * height}" stroke="${color}" stroke-width="1.6"/>` +
        `<rect x="${cx - w / 2}" y="${top}" width="${w}" height="${bodyH}" rx="1" fill="${color}"/>` +
        `</g>`
      );
    }
    case "zone": {
      const color = GAIA_SCHEMA_ZONE_COLORS[element.zoneType];
      const x = element.x * width;
      const y = element.y * height;
      const label = element.label
        ? `<text x="${x + 5}" y="${y + fontSize + 2}" font-size="${fontSize * 0.85}" font-weight="700" fill="${color}" ${halo}>${escapeXml(element.label)}</text>`
        : "";
      return (
        `<g>` +
        `<rect x="${x}" y="${y}" width="${element.w * width}" height="${element.h * height}" rx="2" fill="${color}" fill-opacity="0.16" stroke="${color}" stroke-width="1.2" stroke-dasharray="5 3"/>` +
        label +
        `</g>`
      );
    }
    case "line": {
      const x1 = element.x1 * width;
      const y1 = element.y1 * height;
      const x2 = element.x2 * width;
      const y2 = element.y2 * height;
      const label = element.label
        ? `<text x="${Math.min(x1, x2) + 5}" y="${y1 - 5}" font-size="${fontSize * 0.85}" font-weight="700" fill="${GAIA_SCHEMA_LINE_COLOR}" ${halo}>${escapeXml(element.label)}</text>`
        : "";
      return (
        `<g${transform}>` +
        `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${GAIA_SCHEMA_LINE_COLOR}" stroke-width="1.6"${element.dashed ? ` stroke-dasharray="7 5"` : ""}/>` +
        label +
        `</g>`
      );
    }
    case "arrow": {
      const x1 = element.x1 * width;
      const y1 = element.y1 * height;
      const x2 = element.x2 * width;
      const y2 = element.y2 * height;
      const markerId = `schema-arrow-${element.id}`;
      return (
        `<g${transform}>` +
        `<defs><marker id="${escapeXml(markerId)}" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L0,6 L7,3 z" fill="${GAIA_SCHEMA_ARROW_COLOR}"/></marker></defs>` +
        `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${GAIA_SCHEMA_ARROW_COLOR}" stroke-width="2" marker-end="url(#${escapeXml(markerId)})"/>` +
        `</g>`
      );
    }
    case "label":
      return `<text x="${element.x * width}" y="${element.y * height}" font-size="${fontSize}" font-weight="800" fill="${EXPORT_TEXT_COLOR}" ${halo}${transform}>${escapeXml(element.text)}</text>`;
    case "text":
      return `<text x="${element.x * width}" y="${element.y * height}" font-size="${fontSize * 0.9}" font-weight="600" fill="${EXPORT_TEXT_COLOR}" ${halo}${transform}>${escapeXml(element.text)}</text>`;
  }
}

/**
 * Full standalone SVG document for a schema. The viewBox is the visible
 * (cropped) canvas; an image background is drawn at its source size and
 * offset so only the crop shows.
 */
export function buildGaiaSchemaSvg(schema: GaiaSchema, src?: string): string {
  const { width, height } = gaiaSchemaCanvasSize(schema);
  const isImage = schema.background.kind === "image";
  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" font-family="sans-serif">`,
    `<rect x="0" y="0" width="${width}" height="${height}" fill="${EXPORT_BACKGROUND}"/>`,
  ];
  if (isImage && src) {
    const source = gaiaSchemaSourceSize(schema);
    const crop = gaiaSchemaCropOf(schema);
    parts.push(
      `<image href="${escapeXml(src)}" x="${-crop.x * source.width}" y="${-crop.y * source.height}" width="${source.width}" height="${source.height}" preserveAspectRatio="none"/>`,
    );
  } else if (!isImage) {
    parts.push(
      `<defs><pattern id="schema-export-grid" width="${width / 20}" height="${height / 12}" patternUnits="userSpaceOnUse"><path d="M ${width / 20} 0 L 0 0 0 ${height / 12}" fill="none" stroke="${EXPORT_TEXT_COLOR}" stroke-opacity="0.12" stroke-width="1"/></pattern></defs>`,
      `<rect x="0" y="0" width="${width}" height="${height}" fill="url(#schema-export-grid)"/>`,
    );
  }
  for (const element of schema.elements) {
    parts.push(elementSvg(element, width, height));
  }
  parts.push(`</svg>`);
  return parts.join("");
}
