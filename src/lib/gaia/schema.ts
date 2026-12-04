/**
 * Gaia - ICT / SMC schema blocks (tranche 4).
 *
 * A schema is a small, code-owned drawing stored as JSON inside a note
 * block: a background (blank grid, or an imported chart screenshot served
 * through the same image mechanism as image blocks) plus a list of typed
 * elements with normalized 0..1 coordinates. No HTML, no arbitrary URLs:
 * the background image rides on the block `src` field and is checked by
 * the same isSafeImageSrc rule as image blocks.
 *
 * Pure module (no node imports) so client components can import the types
 * and helpers; content.ts adds the block-level wiring and validation.
 */
import { z } from "zod";

export const GAIA_SCHEMA_ZONE_TYPES = [
  "fvg",
  "order-block",
  "supply",
  "demand",
  "premium",
  "discount",
  "generic",
] as const;

export type GaiaSchemaZoneType = (typeof GAIA_SCHEMA_ZONE_TYPES)[number];

/** Zone colors, derived from the zone type (never stored per element). */
export const GAIA_SCHEMA_ZONE_COLORS: Record<GaiaSchemaZoneType, string> = {
  fvg: "#f59e0b",
  "order-block": "#0ea5e9",
  supply: "#e11d48",
  demand: "#059669",
  premium: "#fb7185",
  discount: "#34d399",
  generic: "#94a3b8",
};

export const GAIA_SCHEMA_CANDLE_BULL = "#10b981";
export const GAIA_SCHEMA_CANDLE_BEAR = "#f43f5e";
export const GAIA_SCHEMA_LINE_COLOR = "#0ea5e9";
export const GAIA_SCHEMA_ARROW_COLOR = "#94a3b8";

/** Blank canvas aspect (16:9) used when the background is not an image. */
export const GAIA_SCHEMA_BLANK_WIDTH = 1000;
export const GAIA_SCHEMA_BLANK_HEIGHT = 562;

export const GAIA_MAX_SCHEMA_ELEMENTS = 200;
export const GAIA_MAX_SCHEMA_LABEL = 24;
export const GAIA_MAX_SCHEMA_TEXT = 200;

const coord = z.number().min(0).max(1);
const elementId = z.string().min(1).max(64);

export const gaiaSchemaCandleSchema = z.object({
  id: elementId,
  kind: z.literal("candle"),
  x: coord,
  w: z.number().min(0.004).max(0.25),
  bodyTop: coord,
  bodyBottom: coord,
  wickTop: coord,
  wickBottom: coord,
  bullish: z.boolean(),
});

export const gaiaSchemaZoneSchema = z.object({
  id: elementId,
  kind: z.literal("zone"),
  zoneType: z.enum(GAIA_SCHEMA_ZONE_TYPES),
  x: coord,
  y: coord,
  w: z.number().min(0.004).max(1),
  h: z.number().min(0.004).max(1),
  label: z.string().max(GAIA_MAX_SCHEMA_LABEL).optional(),
});

export const gaiaSchemaLineSchema = z.object({
  id: elementId,
  kind: z.literal("line"),
  x1: coord,
  y1: coord,
  x2: coord,
  y2: coord,
  dashed: z.boolean().optional(),
  label: z.string().max(GAIA_MAX_SCHEMA_LABEL).optional(),
});

export const gaiaSchemaArrowSchema = z.object({
  id: elementId,
  kind: z.literal("arrow"),
  x1: coord,
  y1: coord,
  x2: coord,
  y2: coord,
});

export const gaiaSchemaLabelSchema = z.object({
  id: elementId,
  kind: z.literal("label"),
  x: coord,
  y: coord,
  text: z.string().min(1).max(GAIA_MAX_SCHEMA_LABEL),
});

export const gaiaSchemaTextSchema = z.object({
  id: elementId,
  kind: z.literal("text"),
  x: coord,
  y: coord,
  text: z.string().min(1).max(GAIA_MAX_SCHEMA_TEXT),
});

export const gaiaSchemaElementSchema = z.discriminatedUnion("kind", [
  gaiaSchemaCandleSchema,
  gaiaSchemaZoneSchema,
  gaiaSchemaLineSchema,
  gaiaSchemaArrowSchema,
  gaiaSchemaLabelSchema,
  gaiaSchemaTextSchema,
]);

export const gaiaSchemaBackgroundSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("blank") }),
  z.object({
    kind: z.literal("image"),
    width: z.number().int().min(1).max(20_000),
    height: z.number().int().min(1).max(20_000),
  }),
]);

export const gaiaSchemaSchema = z.object({
  background: gaiaSchemaBackgroundSchema,
  elements: z.array(gaiaSchemaElementSchema).max(GAIA_MAX_SCHEMA_ELEMENTS),
});

export type GaiaSchemaCandle = z.infer<typeof gaiaSchemaCandleSchema>;
export type GaiaSchemaZone = z.infer<typeof gaiaSchemaZoneSchema>;
export type GaiaSchemaLine = z.infer<typeof gaiaSchemaLineSchema>;
export type GaiaSchemaArrow = z.infer<typeof gaiaSchemaArrowSchema>;
export type GaiaSchemaLabel = z.infer<typeof gaiaSchemaLabelSchema>;
export type GaiaSchemaText = z.infer<typeof gaiaSchemaTextSchema>;
export type GaiaSchemaElement = z.infer<typeof gaiaSchemaElementSchema>;
export type GaiaSchemaBackground = z.infer<typeof gaiaSchemaBackgroundSchema>;
export type GaiaSchema = z.infer<typeof gaiaSchemaSchema>;

export function emptyGaiaSchema(): GaiaSchema {
  return { background: { kind: "blank" }, elements: [] };
}

/** Canvas size in viewBox units for a schema background. */
export function gaiaSchemaCanvasSize(schema: GaiaSchema): { width: number; height: number } {
  if (schema.background.kind === "image") {
    return { width: schema.background.width, height: schema.background.height };
  }
  return { width: GAIA_SCHEMA_BLANK_WIDTH, height: GAIA_SCHEMA_BLANK_HEIGHT };
}

/** Defensive re-read of a stored schema: null when invalid, never served raw. */
export function parseStoredGaiaSchema(value: unknown): GaiaSchema | null {
  const parsed = gaiaSchemaSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/**
 * Searchable text for a schema: element labels, free texts, zone types and
 * the caption. Indexed by searchTextOfBlocks without inflating word count.
 */
export function searchTextOfSchema(schema: GaiaSchema, caption?: string): string {
  const parts: string[] = ["ICT SMC schema"];
  if (caption) parts.push(caption);
  for (const element of schema.elements) {
    if (element.kind === "zone") {
      parts.push(element.zoneType.replace(/-/g, " "));
      if (element.label) parts.push(element.label);
    }
    if (element.kind === "line" && element.label) parts.push(element.label);
    if (element.kind === "label" || element.kind === "text") parts.push(element.text);
  }
  return parts.join("\n");
}

/** Short human summary used by the Markdown export. */
export function describeGaiaSchema(schema: GaiaSchema): string {
  const counts = new Map<string, number>();
  const labels: string[] = [];
  for (const element of schema.elements) {
    const name = element.kind === "zone" ? `zone ${element.zoneType}` : element.kind;
    counts.set(name, (counts.get(name) ?? 0) + 1);
    if (element.kind === "label" || element.kind === "text") labels.push(element.text);
    if (element.kind === "zone" && element.label) labels.push(element.label);
    if (element.kind === "line" && element.label) labels.push(element.label);
  }
  const parts = [...counts.entries()].map(([name, n]) => `${n} ${name}`);
  const background = schema.background.kind === "image" ? "chart screenshot background" : "blank background";
  const summary = parts.length > 0 ? parts.join(", ") : "no elements yet";
  return labels.length > 0
    ? `${background}, ${summary}. Labels: ${labels.join(", ")}`
    : `${background}, ${summary}`;
}
