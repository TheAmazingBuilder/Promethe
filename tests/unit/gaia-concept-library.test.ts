import { describe, expect, it } from "vitest";
import { listGaiaConcepts } from "@/lib/gaia/concepts/catalog";
import { hasConceptDiagram, listConceptDiagramIds } from "@/components/gaia/gaia-concept-diagram";
import { listCandlestickPatterns } from "@/lib/gaia/patterns/catalog";
import { getCandlestickPatternCandleCount } from "@/components/gaia/gaia-pattern-diagram";

describe("Gaia ICT / SMC concept diagrams", () => {
  it("provides a diagram for every catalog entry", () => {
    for (const concept of listGaiaConcepts()) {
      expect(hasConceptDiagram(concept.id), concept.id).toBe(true);
    }
    expect(listConceptDiagramIds().sort()).toEqual(
      listGaiaConcepts().map((concept) => concept.id).sort(),
    );
  });

  it("does not resolve unknown concept identifiers to a diagram", () => {
    expect(hasConceptDiagram("../unknown")).toBe(false);
    expect(hasConceptDiagram("not-a-concept")).toBe(false);
  });

  it("keeps the candlestick pattern diagrams intact", () => {
    for (const pattern of listCandlestickPatterns()) {
      expect(getCandlestickPatternCandleCount(pattern.id), pattern.id).toBe(pattern.candles);
    }
  });
});
