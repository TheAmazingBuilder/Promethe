import { describe, expect, it } from "vitest";
import {
  gaiaBlockInputSchema,
  normalizeBlocks,
  parseStoredBlocks,
  searchTextOfBlocks,
  textOfBlocks,
} from "@/lib/gaia/content";
import {
  describeGaiaSchema,
  emptyGaiaSchema,
  type GaiaSchema,
} from "@/lib/gaia/schema";

const blankSchema = (): GaiaSchema => ({
  background: { kind: "blank" },
  elements: [
    { id: "e1", kind: "candle", x: 0.2, w: 0.02, bodyTop: 0.4, bodyBottom: 0.6, wickTop: 0.35, wickBottom: 0.65, bullish: true },
    { id: "e2", kind: "zone", zoneType: "fvg", x: 0.3, y: 0.3, w: 0.25, h: 0.15, label: "FVG" },
    { id: "e3", kind: "line", x1: 0.05, y1: 0.25, x2: 0.9, y2: 0.25, dashed: true, label: "BSL" },
    { id: "e4", kind: "arrow", x1: 0.5, y1: 0.8, x2: 0.7, y2: 0.5 },
    { id: "e5", kind: "label", x: 0.72, y: 0.45, text: "BOS" },
    { id: "e6", kind: "text", x: 0.1, y: 0.9, text: "London sweep then displacement" },
  ],
});

const imageSchema = (): GaiaSchema => ({
  background: { kind: "image", width: 1600, height: 900 },
  elements: [{ id: "e1", kind: "label", x: 0.5, y: 0.5, text: "CHoCH" }],
});

describe("Gaia schema blocks", () => {
  it("accepts a blank schema with typed elements", () => {
    expect(
      gaiaBlockInputSchema.safeParse({ id: "s1", type: "schema", text: "", schema: blankSchema() }).success,
    ).toBe(true);
  });

  it("accepts an image background with a safe source", () => {
    expect(
      gaiaBlockInputSchema.safeParse({
        id: "s1",
        type: "schema",
        text: "",
        schema: imageSchema(),
        src: "data:image/png;base64,AAAA",
      }).success,
    ).toBe(true);
    expect(
      gaiaBlockInputSchema.safeParse({
        id: "s1",
        type: "schema",
        text: "",
        schema: imageSchema(),
        src: "https://example.com/chart.png",
      }).success,
    ).toBe(true);
  });

  it("rejects a schema block without a schema", () => {
    expect(gaiaBlockInputSchema.safeParse({ id: "s1", type: "schema", text: "" }).success).toBe(false);
  });

  it("rejects an image background without a safe source", () => {
    expect(
      gaiaBlockInputSchema.safeParse({ id: "s1", type: "schema", text: "", schema: imageSchema() }).success,
    ).toBe(false);
    expect(
      gaiaBlockInputSchema.safeParse({
        id: "s1",
        type: "schema",
        text: "",
        schema: imageSchema(),
        src: "javascript:alert(1)",
      }).success,
    ).toBe(false);
  });

  it("rejects out of bounds coordinates", () => {
    const schema = blankSchema();
    schema.elements[0] = { ...schema.elements[0], x: 1.2 } as GaiaSchema["elements"][number];
    expect(gaiaBlockInputSchema.safeParse({ id: "s1", type: "schema", text: "", schema }).success).toBe(false);
    const negative = blankSchema();
    negative.elements[1] = { ...negative.elements[1], y: -0.1 } as GaiaSchema["elements"][number];
    expect(gaiaBlockInputSchema.safeParse({ id: "s1", type: "schema", text: "", schema: negative }).success).toBe(false);
  });

  it("rejects more than 200 elements", () => {
    const schema: GaiaSchema = {
      background: { kind: "blank" },
      elements: Array.from({ length: 201 }, (_, i) => ({
        id: `e${i}`,
        kind: "label" as const,
        x: 0.5,
        y: 0.5,
        text: "BOS",
      })),
    };
    expect(gaiaBlockInputSchema.safeParse({ id: "s1", type: "schema", text: "", schema }).success).toBe(false);
    schema.elements = schema.elements.slice(0, 200);
    expect(gaiaBlockInputSchema.safeParse({ id: "s1", type: "schema", text: "", schema }).success).toBe(true);
  });

  it("rejects unknown element kinds and zone types", () => {
    const badKind = {
      background: { kind: "blank" },
      elements: [{ id: "e1", kind: "scribble", x: 0.5, y: 0.5 }],
    };
    expect(gaiaBlockInputSchema.safeParse({ id: "s1", type: "schema", text: "", schema: badKind }).success).toBe(false);
    const badZone = {
      background: { kind: "blank" },
      elements: [{ id: "e1", kind: "zone", zoneType: "magic", x: 0.1, y: 0.1, w: 0.2, h: 0.2 }],
    };
    expect(gaiaBlockInputSchema.safeParse({ id: "s1", type: "schema", text: "", schema: badZone }).success).toBe(false);
  });

  it("round-trips a schema through normalize and parse", () => {
    const blocks = normalizeBlocks([{ id: "s1", type: "schema", text: "", schema: blankSchema(), caption: "Study" }]);
    const parsed = parseStoredBlocks(blocks);
    expect(parsed[0]?.schema).toEqual(blankSchema());
    expect(parsed[0]?.caption).toBe("Study");
    expect(parsed[0]).not.toHaveProperty("src");
  });

  it("drops a src smuggled onto a blank background", () => {
    const normalized = normalizeBlocks([
      { id: "s1", type: "schema", text: "", schema: blankSchema(), src: "https://example.com/evil.png" },
    ]);
    expect(normalized[0]).not.toHaveProperty("src");
    const parsed = parseStoredBlocks([
      { id: "s1", type: "schema", text: "", schema: blankSchema(), src: "data:image/png;base64,AAAA" },
    ]);
    expect(parsed[0]).not.toHaveProperty("src");
    expect(parsed[0]?.schema?.elements).toHaveLength(6);
  });

  it("keeps the background source on an image schema", () => {
    const blocks = normalizeBlocks([
      { id: "s1", type: "schema", text: "", schema: imageSchema(), src: "data:image/png;base64,AAAA" },
    ]);
    expect(blocks[0]?.src).toBe("data:image/png;base64,AAAA");
    expect(parseStoredBlocks(blocks)[0]?.src).toBe("data:image/png;base64,AAAA");
  });

  it("drops corrupted stored schemas", () => {
    expect(parseStoredBlocks([{ id: "s1", type: "schema", text: "", schema: { background: { kind: "blank" }, elements: "nope" } }])).toEqual([]);
    expect(parseStoredBlocks([{ id: "s1", type: "schema", text: "" }])).toEqual([]);
    expect(
      parseStoredBlocks([{ id: "s1", type: "schema", text: "", schema: imageSchema(), src: "javascript:alert(1)" }]),
    ).toEqual([]);
  });

  it("accepts an empty schema as a starting point", () => {
    expect(
      gaiaBlockInputSchema.safeParse({ id: "s1", type: "schema", text: "", schema: emptyGaiaSchema() }).success,
    ).toBe(true);
  });
});

describe("Gaia schema search indexing", () => {
  it("indexes labels, texts and zone types without changing visible text", () => {
    const blocks = [{ id: "s1", type: "schema" as const, text: "", schema: blankSchema(), caption: "FVG study" }];
    const indexed = searchTextOfBlocks(blocks);
    expect(indexed).toContain("BOS");
    expect(indexed).toContain("BSL");
    expect(indexed).toContain("London sweep then displacement");
    expect(indexed).toContain("fvg");
    expect(textOfBlocks(blocks)).toBe("FVG study");
  });

  it("describes a schema for the markdown export", () => {
    const description = describeGaiaSchema(blankSchema());
    expect(description).toContain("blank background");
    expect(description).toContain("1 candle");
    expect(description).toContain("1 zone fvg");
    expect(description).toContain("BOS");
    expect(describeGaiaSchema(imageSchema())).toContain("chart screenshot background");
    expect(describeGaiaSchema(emptyGaiaSchema())).toContain("no elements yet");
  });
});
