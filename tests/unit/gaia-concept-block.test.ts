import { searchSnippet, searchTextOfBlocks, textOfBlocks } from "@/lib/gaia/content";
import { describe, expect, it } from "vitest";
import { gaiaBlockInputSchema, normalizeBlocks, parseStoredBlocks } from "@/lib/gaia/content";

describe("Gaia concept blocks", () => {
  it("accepts known concept ids", () => expect(gaiaBlockInputSchema.safeParse({ id: "c1", type: "concept", text: "", conceptId: "fair-value-gap" }).success).toBe(true));
  it("rejects missing or unknown ids with a single issue (no duplicate check)", () => { const missing = gaiaBlockInputSchema.safeParse({ id: "c1", type: "concept", text: "" }); expect(missing.success).toBe(false); if (!missing.success) expect(missing.error.issues).toHaveLength(1); expect(gaiaBlockInputSchema.safeParse({ id: "c1", type: "concept", text: "", conceptId: "../../x" }).success).toBe(false); });
  it("round-trips stable ids", () => { const blocks = normalizeBlocks([{ id: "c1", type: "concept", text: "", conceptId: "order-block" }]); expect(parseStoredBlocks(blocks)[0]?.conceptId).toBe("order-block"); });
  it("drops any image source smuggled into a concept block", () => {
    const normalized = normalizeBlocks([
      { id: "c1", type: "concept", text: "", conceptId: "fair-value-gap", src: "https://example.com/evil.png", alt: "x", caption: "y" },
    ]);
    expect(normalized[0]).not.toHaveProperty("src");
    expect(normalized[0]).not.toHaveProperty("alt");
    expect(normalized[0]).not.toHaveProperty("caption");
    expect(normalized[0]?.conceptId).toBe("fair-value-gap");
    const parsed = parseStoredBlocks([
      { id: "c1", type: "concept", text: "", conceptId: "fair-value-gap", src: "data:image/png;base64,AAAA" },
    ]);
    expect(parsed[0]).not.toHaveProperty("src");
    expect(parsed[0]?.conceptId).toBe("fair-value-gap");
    // Non-concept blocks keep their image source.
    expect(normalizeBlocks([{ id: "i1", type: "image", text: "", src: "https://example.com/a.png" }])[0]?.src).toBe("https://example.com/a.png");
  });
  it("drops corrupted stored concepts", () => expect(parseStoredBlocks([{ id: "c1", type: "concept", text: "", conceptId: "invalid" }])).toEqual([]));
  it("keeps pattern blocks working alongside concept blocks", () => {
    const blocks = normalizeBlocks([
      { id: "p1", type: "pattern", text: "", patternId: "doji" },
      { id: "c1", type: "concept", text: "", conceptId: "bos" },
    ]);
    const parsed = parseStoredBlocks(blocks);
    expect(parsed[0]?.patternId).toBe("doji");
    expect(parsed[1]?.conceptId).toBe("bos");
    expect(parsed[0]).not.toHaveProperty("conceptId");
    expect(parsed[1]).not.toHaveProperty("patternId");
  });
});

describe("Gaia concept search indexing", () => {
  it("indexes concept names and aliases without changing visible note text", () => {
    const blocks = [
      { id: "concept-1", type: "concept" as const, text: "", conceptId: "fair-value-gap" },
    ];
    expect(searchTextOfBlocks(blocks).toLowerCase()).toContain("fair value gap");
    expect(searchTextOfBlocks(blocks).toLowerCase()).toContain("fvg");
    expect(textOfBlocks(blocks)).toBe("");
  });

  it("indexes the concept guidance for descriptive searches", () => {
    const blocks = [
      { id: "concept-2", type: "concept" as const, text: "", conceptId: "liquidity-sweep" },
    ];
    const indexed = searchTextOfBlocks(blocks).toLowerCase();
    expect(indexed).toContain("liquidity sweep");
    expect(indexed).toContain("buy-side");
  });

  it("centers the snippet on a capitalized concept query", () => {
    const blocks = [
      { id: "concept-3", type: "concept" as const, text: "", conceptId: "order-block" },
    ];
    expect(searchSnippet(blocks, "Order Block")).toContain("Order Block");
  });
});
