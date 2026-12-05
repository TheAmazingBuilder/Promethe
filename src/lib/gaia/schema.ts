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

/** Snap grid divisions, matching the blank grid pattern (20 by 12). */
export const GAIA_SCHEMA_GRID_COLS = 20;
export const GAIA_SCHEMA_GRID_ROWS = 12;

export const GAIA_MAX_SCHEMA_ELEMENTS = 200;
export const GAIA_MAX_SCHEMA_LABEL = 24;
export const GAIA_MAX_SCHEMA_TEXT = 200;

const coord = z.number().min(0).max(1);
const elementId = z.string().min(1).max(64);
/**
 * Optional rotation in degrees (V2), applied around the element center at
 * render time. Absent on V1 schemas, which keep rendering unrotated.
 */
const rotation = z.number().min(-180).max(180).optional();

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
  rotation,
});

export const gaiaSchemaArrowSchema = z.object({
  id: elementId,
  kind: z.literal("arrow"),
  x1: coord,
  y1: coord,
  x2: coord,
  y2: coord,
  rotation,
});

export const gaiaSchemaLabelSchema = z.object({
  id: elementId,
  kind: z.literal("label"),
  x: coord,
  y: coord,
  text: z.string().min(1).max(GAIA_MAX_SCHEMA_LABEL),
  rotation,
});

export const gaiaSchemaTextSchema = z.object({
  id: elementId,
  kind: z.literal("text"),
  x: coord,
  y: coord,
  text: z.string().min(1).max(GAIA_MAX_SCHEMA_TEXT),
  rotation,
});

export const gaiaSchemaElementSchema = z.discriminatedUnion("kind", [
  gaiaSchemaCandleSchema,
  gaiaSchemaZoneSchema,
  gaiaSchemaLineSchema,
  gaiaSchemaArrowSchema,
  gaiaSchemaLabelSchema,
  gaiaSchemaTextSchema,
]);

/**
 * Optional crop of the background image (V2), in normalized source-image
 * coordinates. Absent means the whole image is shown. Element coordinates
 * always refer to the visible (cropped) canvas.
 */
export const gaiaSchemaCropSchema = z
  .object({
    x: coord,
    y: coord,
    w: z.number().min(0.01).max(1),
    h: z.number().min(0.01).max(1),
  })
  .refine((crop) => crop.x + crop.w <= 1 && crop.y + crop.h <= 1, {
    message: "Crop must stay inside the image",
  });

export const gaiaSchemaBackgroundSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("blank") }),
  z.object({
    kind: z.literal("image"),
    width: z.number().int().min(1).max(20_000),
    height: z.number().int().min(1).max(20_000),
    crop: gaiaSchemaCropSchema.optional(),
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
export type GaiaSchemaCrop = z.infer<typeof gaiaSchemaCropSchema>;
export type GaiaSchema = z.infer<typeof gaiaSchemaSchema>;

export function emptyGaiaSchema(): GaiaSchema {
  return { background: { kind: "blank" }, elements: [] };
}

/** Visible crop of an image background, or the whole image when unset. */
export function gaiaSchemaCropOf(schema: GaiaSchema): GaiaSchemaCrop {
  if (schema.background.kind === "image" && schema.background.crop) {
    return schema.background.crop;
  }
  return { x: 0, y: 0, w: 1, h: 1 };
}

/** Canvas size in viewBox units for a schema background (crop applied). */
export function gaiaSchemaCanvasSize(schema: GaiaSchema): { width: number; height: number } {
  if (schema.background.kind === "image") {
    const crop = gaiaSchemaCropOf(schema);
    return {
      width: Math.max(1, Math.round(schema.background.width * crop.w)),
      height: Math.max(1, Math.round(schema.background.height * crop.h)),
    };
  }
  return { width: GAIA_SCHEMA_BLANK_WIDTH, height: GAIA_SCHEMA_BLANK_HEIGHT };
}

/** Full source size of an image background, ignoring any crop. */
export function gaiaSchemaSourceSize(schema: GaiaSchema): { width: number; height: number } {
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
  const cropped =
    schema.background.kind === "image" && schema.background.crop ? ", cropped" : "";
  const background =
    schema.background.kind === "image"
      ? `chart screenshot background${cropped}`
      : "blank background";
  const summary = parts.length > 0 ? parts.join(", ") : "no elements yet";
  return labels.length > 0
    ? `${background}, ${summary}. Labels: ${labels.join(", ")}`
    : `${background}, ${summary}`;
}

// ── V2 geometry and layer helpers (pure, shared by editor and tests) ────────

/** Axis-aligned bounds of an element in normalized coordinates. */
export function gaiaSchemaElementBounds(element: GaiaSchemaElement): {
  x: number;
  y: number;
  w: number;
  h: number;
} {
  switch (element.kind) {
    case "candle": {
      const top = Math.min(element.wickTop, element.bodyTop, element.bodyBottom, element.wickBottom);
      const bottom = Math.max(element.wickTop, element.bodyTop, element.bodyBottom, element.wickBottom);
      return { x: element.x - element.w / 2, y: top, w: element.w, h: Math.max(0.001, bottom - top) };
    }
    case "zone":
      return { x: element.x, y: element.y, w: element.w, h: element.h };
    case "line":
    case "arrow": {
      const x = Math.min(element.x1, element.x2);
      const y = Math.min(element.y1, element.y2);
      return {
        x,
        y,
        w: Math.max(0.001, Math.abs(element.x2 - element.x1)),
        h: Math.max(0.001, Math.abs(element.y2 - element.y1)),
      };
    }
    case "label":
    case "text":
      return { x: element.x, y: element.y, w: 0.02, h: 0.02 };
  }
}

/** Center of an element, used as the rotation pivot. */
export function gaiaSchemaElementCenter(element: GaiaSchemaElement): { x: number; y: number } {
  if (element.kind === "line" || element.kind === "arrow") {
    return { x: (element.x1 + element.x2) / 2, y: (element.y1 + element.y2) / 2 };
  }
  if (element.kind === "label" || element.kind === "text") {
    return { x: element.x, y: element.y };
  }
  const bounds = gaiaSchemaElementBounds(element);
  return { x: bounds.x + bounds.w / 2, y: bounds.y + bounds.h / 2 };
}

/** Rotate a point around a center by an angle in degrees. */
export function rotateGaiaSchemaPoint(
  px: number,
  py: number,
  cx: number,
  cy: number,
  degrees: number,
): { x: number; y: number } {
  const rad = (degrees * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = px - cx;
  const dy = py - cy;
  return { x: cx + dx * cos - dy * sin, y: cy + dx * sin + dy * cos };
}

/** Snap a normalized value to a grid with the given number of divisions. */
export function snapGaiaSchemaValue(value: number, divisions: number): number {
  if (divisions <= 0) return value;
  return Math.round(value * divisions) / divisions;
}

export type GaiaSchemaLayerDirection = "front" | "back" | "up" | "down";

/**
 * Move one element in the stacking order. The array order is the render
 * order, so no extra field is stored. Returns a new array (unchanged when
 * the move is impossible).
 */
export function reorderGaiaSchemaElement(
  elements: GaiaSchemaElement[],
  id: string,
  direction: GaiaSchemaLayerDirection,
): GaiaSchemaElement[] {
  const index = elements.findIndex((e) => e.id === id);
  if (index < 0) return elements;
  const next = [...elements];
  const [element] = next.splice(index, 1);
  if (direction === "front") next.push(element);
  else if (direction === "back") next.unshift(element);
  else if (direction === "up") next.splice(Math.min(index + 1, next.length), 0, element);
  else next.splice(Math.max(index - 1, 0), 0, element);
  return next;
}

/** Move a set of elements to the front or the back, keeping their order. */
export function reorderGaiaSchemaElements(
  elements: GaiaSchemaElement[],
  ids: ReadonlySet<string>,
  direction: "front" | "back",
): GaiaSchemaElement[] {
  const picked = elements.filter((e) => ids.has(e.id));
  const rest = elements.filter((e) => !ids.has(e.id));
  return direction === "front" ? [...rest, ...picked] : [...picked, ...rest];
}
