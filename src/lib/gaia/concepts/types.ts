/**
 * Domain types for Gaia's built-in ICT / SMC concept library.
 * The catalog is code-owned: notes will persist only a stable concept id.
 * Educational reference only: these concepts describe how practitioners
 * read price action. They are not trade signals or financial advice.
 */
export const GAIA_CONCEPT_CATEGORIES = [
  "structure",
  "liquidity",
  "premium-discount",
  "imbalance",
  "time",
] as const;

export type GaiaConceptCategory =
  (typeof GAIA_CONCEPT_CATEGORIES)[number];

export interface GaiaConcept {
  /** Stable identifier persisted by Gaia note blocks. */
  id: string;
  name: string;
  aliases: readonly string[];
  category: GaiaConceptCategory;
  description: string;
  howToSpot: string;
  interpretation: string;
  confirmation: string;
  caveats: string;
}

export interface GaiaConceptSearchOptions {
  query?: string;
  category?: GaiaConceptCategory | "all";
}
