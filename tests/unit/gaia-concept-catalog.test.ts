import { describe, expect, it } from "vitest";
import {
  getGaiaConcept,
  isGaiaConceptCategory,
  isGaiaConceptId,
  listGaiaConcepts,
  searchGaiaConcepts,
} from "@/lib/gaia/concepts/catalog";

describe("Gaia ICT / SMC concept catalog", () => {
  it("exposes the 17 concepts in pedagogical order with unique ids", () => {
    const concepts = listGaiaConcepts();
    const ids = concepts.map((concept) => concept.id);

    expect(ids).toEqual([
      "swing-structure",
      "support-resistance",
      "bos",
      "choch-mss",
      "liquidity-sweep",
      "equal-highs-lows",
      "breakout-vs-liquidity-grab",
      "premium-discount",
      "dealing-range",
      "fair-value-gap",
      "inverse-fair-value-gap",
      "order-block",
      "breaker-block",
      "supply-demand",
      "kill-zones",
      "power-of-three",
      "crt",
    ]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("resolves only known ids", () => {
    expect(getGaiaConcept("fair-value-gap")?.name).toContain("Fair Value Gap");
    expect(getGaiaConcept("../private/file")).toBeUndefined();
    expect(isGaiaConceptId("order-block")).toBe(true);
    expect(isGaiaConceptId("not-a-concept")).toBe(false);
  });

  it("searches by names, aliases, accents and ids", () => {
    expect(searchGaiaConcepts({ query: "FVG" }).map((c) => c.id)).toContain("fair-value-gap");
    expect(searchGaiaConcepts({ query: "prise de liquidite" }).map((c) => c.id)).toContain("liquidity-sweep");
    expect(searchGaiaConcepts({ query: "plus hauts égaux" }).map((c) => c.id)).toContain("equal-highs-lows");
    expect(searchGaiaConcepts({ query: "fair-value-gap" }).map((c) => c.id)).toContain("fair-value-gap");
    expect(searchGaiaConcepts({ query: "CHoCH" }).map((c) => c.id)).toContain("choch-mss");
    expect(searchGaiaConcepts({ query: "support et résistance" }).map((c) => c.id)).toContain("support-resistance");
    expect(searchGaiaConcepts({ query: "fausse cassure" }).map((c) => c.id)).toContain("breakout-vs-liquidity-grab");
    expect(searchGaiaConcepts({ query: "offre et demande" }).map((c) => c.id)).toContain("supply-demand");
    expect(searchGaiaConcepts({ query: "power of 3" }).map((c) => c.id)).toContain("power-of-three");
    expect(searchGaiaConcepts({ query: "candle range theory" }).map((c) => c.id)).toContain("crt");
  });

  it("combines text and category filters", () => {
    const results = searchGaiaConcepts({ query: "fvg", category: "imbalance" });
    expect(results.map((c) => c.id)).toEqual(["fair-value-gap", "inverse-fair-value-gap"]);
    expect(searchGaiaConcepts({ category: "structure" }).map((c) => c.id)).toEqual([
      "swing-structure",
      "support-resistance",
      "bos",
      "choch-mss",
    ]);
    expect(searchGaiaConcepts({ category: "liquidity" }).map((c) => c.id)).toEqual([
      "liquidity-sweep",
      "equal-highs-lows",
      "breakout-vs-liquidity-grab",
    ]);
    expect(searchGaiaConcepts({ category: "premium-discount" }).map((c) => c.id)).toEqual([
      "premium-discount",
      "dealing-range",
    ]);
    expect(searchGaiaConcepts({ category: "imbalance" }).map((c) => c.id)).toEqual([
      "fair-value-gap",
      "inverse-fair-value-gap",
      "order-block",
      "breaker-block",
      "supply-demand",
    ]);
    expect(searchGaiaConcepts({ category: "time" }).map((c) => c.id)).toEqual([
      "kill-zones",
      "power-of-three",
      "crt",
    ]);
  });

  it("returns all concepts for empty query and all filters", () => {
    expect(searchGaiaConcepts()).toHaveLength(listGaiaConcepts().length);
    expect(searchGaiaConcepts({ category: "all" })).toHaveLength(listGaiaConcepts().length);
  });

  it("validates the finite category vocabulary", () => {
    expect(isGaiaConceptCategory("structure")).toBe(true);
    expect(isGaiaConceptCategory("premium-discount")).toBe(true);
    expect(isGaiaConceptCategory("arbitrary")).toBe(false);
  });

  it("provides the explanatory fields required by the library UI", () => {
    for (const concept of listGaiaConcepts()) {
      expect(concept.name.trim()).not.toBe("");
      expect(concept.description.trim()).not.toBe("");
      expect(concept.howToSpot.trim()).not.toBe("");
      expect(concept.interpretation.trim()).not.toBe("");
      expect(concept.confirmation.trim()).not.toBe("");
      expect(concept.caveats.trim()).not.toBe("");
      expect(concept.aliases.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("keeps the explanatory prose in English (aliases stay bilingual)", () => {
    const frenchMarkers = [
      "bougie", "bougies", "cloture", "meche", "meches", "hausse", "baisse",
      "acheteurs", "vendeurs", "marche", "seance", "tendance",
      "corps", "ouverture", "haussier", "haussiere", "baissier", "baissiere",
      "liquidite", "egaux", "equilibre", "cassure", "rupture",
    ];
    const fold = (value: string) =>
      value
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
    for (const concept of listGaiaConcepts()) {
      const prose = fold(
        [
          concept.description,
          concept.howToSpot,
          concept.interpretation,
          concept.confirmation,
          concept.caveats,
        ].join(" "),
      );
      for (const word of frenchMarkers) {
        expect(prose, `${concept.id} prose contains French word "${word}"`).not.toMatch(
          new RegExp(`\\b${word}\\b`),
        );
      }
    }
  });

  it("uses no long or medium dash in prose and makes no performance claim", () => {
    for (const concept of listGaiaConcepts()) {
      const prose = [
        concept.name,
        concept.description,
        concept.howToSpot,
        concept.interpretation,
        concept.confirmation,
        concept.caveats,
      ].join(" ");
      expect(prose).not.toContain("\u2014");
      expect(prose).not.toContain("\u2013");
      expect(prose.toLowerCase()).not.toMatch(/win rate of \d|guaranteed|risk.free profit/);
    }
  });

  it("derives diagrams from the concept id, never from a stored asset path", () => {
    for (const concept of listGaiaConcepts()) {
      expect("illustration" in concept).toBe(false);
      expect("image" in concept).toBe(false);
      expect("src" in concept).toBe(false);
    }
  });
});
