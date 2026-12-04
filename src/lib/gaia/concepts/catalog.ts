/**
 * Gaia's built-in ICT / SMC concept collection (base set, 12 concepts).
 *
 * Educational reference, not a signal engine. ICT / SMC is a discretionary
 * reading framework: each entry describes how practitioners define and
 * observe the concept, what they wait for as confirmation, and where the
 * reading commonly fails. Nothing here is a buy or sell recommendation,
 * and no performance claim is made for any concept.
 */
import {
  GAIA_CONCEPT_CATEGORIES,
  type GaiaConcept,
  type GaiaConceptSearchOptions,
} from "./types";

export {
  GAIA_CONCEPT_CATEGORIES,
  type GaiaConcept,
  type GaiaConceptCategory,
  type GaiaConceptSearchOptions,
} from "./types";

const GAIA_CONCEPTS = [
  {
    id: "swing-structure",
    name: "Swing Structure",
    aliases: ["swing high", "swing low", "market structure", "structure de marche", "plus haut", "plus bas", "HH HL LH LL"],
    category: "structure",
    description: "Price moves in swings: a swing high is a peak with lower highs on both sides, and a swing low is a trough with higher lows on both sides. A sequence of higher highs and higher lows is read as bullish structure, and lower highs with lower lows as bearish structure. External structure uses the larger swings, internal structure uses the smaller swings inside them.",
    howToSpot: "Mark the clear peaks and troughs first, then label them in order: HH, HL, LH, LL. Keep one timeframe and one swing definition while you study, and note whether you are reading the external (larger) or internal (smaller) swings.",
    interpretation: "Practitioners use the swing sequence to describe the current directional bias of the timeframe they are studying. A single swing proves nothing on its own: the sequence and the timeframe give it meaning.",
    confirmation: "Watch how price reacts at the most recent swing levels and whether later swings keep respecting the sequence. Compare with a higher timeframe before drawing any conclusion.",
    caveats: "Swing selection is discretionary: two readers can mark different swings on the same chart. Internal swings inside a range are often noise, and a structure read on one timeframe can conflict with another timeframe.",
  },
  {
    id: "bos",
    name: "Break of Structure (BOS)",
    aliases: ["bos", "break of structure", "cassure de structure", "rupture de structure"],
    category: "structure",
    description: "A break of structure happens when price closes beyond a previous swing high in a bullish sequence, or beyond a previous swing low in a bearish sequence. Practitioners read it as continuation of the existing directional sequence rather than a reversal.",
    howToSpot: "Identify the last clear swing high (or swing low) that price must pass, then wait for a candle body close beyond that level on your study timeframe. A wick through the level without a close is usually not counted as a BOS.",
    interpretation: "In this framework, a BOS says the current swing sequence is still being respected and extended. It is a description of what already happened, not a prediction that price must continue.",
    confirmation: "Look for follow-through after the close: displacement away from the level, a retest that holds, and agreement with the higher timeframe sequence.",
    caveats: "False breaks are common, especially in ranges and around news. A BOS inside a sideways market often leads nowhere, and counting wicks as breaks creates many false reads.",
  },
  {
    id: "choch-mss",
    name: "CHoCH and Market Structure Shift",
    aliases: ["choch", "change of character", "mss", "market structure shift", "changement de caractere", "retournement de structure"],
    category: "structure",
    description: "A change of character (CHoCH) is the first close against the previous swing sequence: for example, after lower highs and lower lows, price closes above the most recent lower high. Market structure shift (MSS) is used for the same idea, often with a stronger displacement candle. Practitioners read it as a possible change in short-term character, not as a proven reversal.",
    howToSpot: "Write down the previous sequence first (for example LH then LL), mark the swing that defines it, and wait for a body close beyond that swing in the opposite direction. Note whether the break came with displacement or with a slow drift.",
    interpretation: "A CHoCH says the previous sequence has been interrupted for the first time. In course material it is usually treated as an early warning to study, while the larger timeframe structure may still point the other way.",
    confirmation: "Practitioners typically wait for a second sign: a new sequence in the new direction, a retest of the broken level, or a reaction at a higher timeframe level of interest.",
    caveats: "Most first breaks against a strong move fail. A CHoCH on a very small timeframe inside a larger trend is frequently just a pullback, and the label depends on which swings you chose.",
  },
  {
    id: "liquidity-sweep",
    name: "Liquidity Sweep",
    aliases: ["liquidity sweep", "liquidity grab", "buy side liquidity", "sell side liquidity", "prise de liquidite", "chasse aux stops", "stop hunt"],
    category: "liquidity",
    description: "In ICT / SMC vocabulary, resting orders are assumed to cluster beyond obvious highs and lows: buy-side liquidity above highs and sell-side liquidity below lows. A liquidity sweep (or grab) is a move that runs beyond such a level, then quickly returns back inside the previous range instead of continuing.",
    howToSpot: "Mark an obvious high or low that has been tested or left untouched, then observe whether price spikes beyond it with a wick and closes back on the other side. Note the speed of the return and what happens on the next candles.",
    interpretation: "Practitioners read a sweep followed by rejection as a sign that the move beyond the level did not attract lasting follow-through. It is an observation about one level, not proof of anyone's intent.",
    confirmation: "Wait for structure to react after the sweep: a CHoCH on a lower timeframe, displacement back inside the range, or a failure to make progress beyond the swept level.",
    caveats: "Many sweeps are simply breakouts that continue. The idea of clustered orders cannot be verified from the chart alone, and calling every wick a sweep makes the concept meaningless.",
  },
  {
    id: "equal-highs-lows",
    name: "Equal Highs and Equal Lows",
    aliases: ["eqh", "eql", "equal highs", "equal lows", "relative equal highs", "plus hauts egaux", "plus bas egaux", "double top", "double bottom"],
    category: "liquidity",
    description: "Equal highs (EQH) are two or more swing highs at nearly the same price, and equal lows (EQL) are two or more swing lows at nearly the same price. Relative equal highs or lows are close but not exact. In this framework they are studied as levels where resting orders may cluster, similar to a double top or double bottom in classic chart reading.",
    howToSpot: "Compare the prices of successive swing highs (or lows) on the same timeframe. Treat them as equal when they sit within a small tolerance for that instrument, and draw one shared level instead of two separate ones.",
    interpretation: "Practitioners watch equal highs and lows as reference levels: price may react there, sweep beyond them, or break through them. The level itself gives no direction.",
    confirmation: "Observe the reaction at the level: rejection with a close back inside, a sweep and return, or a clean close through with follow-through. Each outcome is read differently in course material.",
    caveats: "Exact equality is rare on continuous markets, so the tolerance you choose changes the read. Equal highs in a strong uptrend are often broken and continued, not reversed.",
  },
  {
    id: "premium-discount",
    name: "Premium and Discount",
    aliases: ["premium", "discount", "equilibrium", "50 percent", "zone premium", "zone discount", "equilibre"],
    category: "premium-discount",
    description: "Within a defined dealing range, the upper half is called premium and the lower half is called discount, split by the 50 percent equilibrium line. The idea is simple: the same price can be relatively expensive or relatively cheap depending on where it sits inside the current range.",
    howToSpot: "Define the range first with a clear high and low, draw the midpoint, then locate current price: above the midpoint is premium, below it is discount. Redraw only when a new range is clearly established.",
    interpretation: "Course material uses premium and discount as a location filter for study: for example, studying long ideas in discount and short ideas in premium within the same range. It is a context tool, not an entry signal by itself.",
    confirmation: "Combine location with structure: a reaction at a level inside discount or premium, plus a lower timeframe shift, is studied more than location alone.",
    caveats: "Everything depends on the range you chose: a different high or low moves the midpoint and flips the label. In a strong trend, price can stay in premium or discount for a long time.",
  },
  {
    id: "dealing-range",
    name: "Dealing Range and PD Arrays",
    aliases: ["dealing range", "pd array", "pd arrays", "ote", "optimal trade entry", "range de dealing", "plage de prix"],
    category: "premium-discount",
    description: "A dealing range is the price interval between a defined high and low that frames the current study. PD arrays (premium and discount arrays) are the levels and zones practitioners map inside that range, such as order blocks, fair value gaps and old highs or lows. The optimal trade entry (OTE) zone, often drawn between the 62 and 79 percent retracement of a leg, is one commonly taught reference inside this mapping.",
    howToSpot: "Fix the range high and low, mark the equilibrium, then list the zones inside the range on both sides. Keep the map small: a few clear zones are more useful for study than a chart covered in boxes.",
    interpretation: "The dealing range gives every other concept an address: a fair value gap in discount is studied differently from the same gap in premium. Practitioners use the map to plan what to observe, not to force a trade.",
    confirmation: "Wait for price to actually reach a mapped zone and react there. A zone that price ignores or closes through with displacement should be removed from the map.",
    caveats: "Ranges are redrawn after the fact very easily, which creates hindsight bias. If you move the range every time price moves, premium and discount labels stop meaning anything.",
  },
  {
    id: "fair-value-gap",
    name: "Fair Value Gap (FVG)",
    aliases: ["fvg", "fair value gap", "imbalance", "desequilibre", "gap de valeur", "sibi", "bisi"],
    category: "imbalance",
    description: "A fair value gap is a three-candle imbalance: in a bullish FVG, the low of the third candle sits above the high of the first candle, leaving a price interval that the middle displacement candle crossed quickly. A bearish FVG is the mirror image. Practitioners study the interval as a zone price may revisit.",
    howToSpot: "Find a strong displacement candle, then check the candles on both sides: if the wicks do not overlap, mark the gap between the first candle high and the third candle low (bullish case). Note the timeframe and where the gap sits inside the dealing range.",
    interpretation: "In course material, an FVG is read as an area of one-sided delivery that may act as support or resistance on a revisit. Many gaps are never revisited, and many are closed completely.",
    confirmation: "On a revisit, practitioners watch for a reaction inside the gap: rejection, a lower timeframe shift, or a close back out of the zone in the direction of the original displacement.",
    caveats: "On liquid continuous markets, small gaps appear constantly and most are irrelevant. Gap size, displacement quality and location inside the range matter more than the mere existence of a gap.",
  },
  {
    id: "inverse-fair-value-gap",
    name: "Inverse Fair Value Gap (IFVG)",
    aliases: ["ifvg", "inverse fair value gap", "inverse fvg", "fvg inverse", "gap inverse"],
    category: "imbalance",
    description: "An inverse fair value gap is a former fair value gap that price has closed through in the opposite direction. After the close through, practitioners study the same interval with the opposite role: a bullish FVG that fails and is closed below may be watched as resistance on a retest, and the mirror case for a bearish FVG.",
    howToSpot: "Start from a marked FVG, then require a candle body close through the whole interval against its original direction. Only after that close is the zone relabeled as inverse.",
    interpretation: "The inverse read says the original imbalance did not hold as support or resistance. It is used in course material as a sign that the short-term delivery changed character around that zone.",
    confirmation: "Watch the retest of the inverted zone from the other side and the reaction there. A quick reclaim of the zone weakens the inverse read.",
    caveats: "Relabeling every failed gap creates clutter and hindsight bias. Decide in advance what counts as a close through, and remove zones that price keeps crossing without reacting.",
  },
  {
    id: "order-block",
    name: "Order Block (OB)",
    aliases: ["ob", "order block", "bullish order block", "bearish order block", "bloc d ordres", "zone d ordres"],
    category: "imbalance",
    description: "A bullish order block is commonly defined as the last bearish candle (or small cluster) before a bullish displacement that breaks structure. A bearish order block is the mirror: the last bullish candle before a bearish displacement. Practitioners study the candle range as a zone where price may react on a return.",
    howToSpot: "Find the displacement leg first, confirm it broke a swing level, then step back to the last opposite candle before the leg started. Mark its full range, and note whether a fair value gap was left by the same leg.",
    interpretation: "In this framework the order block is a reference zone for a possible reaction, studied together with premium or discount location. It is not evidence of actual orders resting there, which cannot be seen on a retail chart.",
    confirmation: "On a return to the zone, practitioners look for rejection, a lower timeframe shift, or displacement away from the zone. A body close through the zone invalidates that particular block.",
    caveats: "Definitions vary between teachers (body only, full range, cluster of candles), so two readers can draw different blocks. Most order blocks on small timeframes are never respected.",
  },
  {
    id: "breaker-block",
    name: "Breaker Block",
    aliases: ["breaker", "breaker block", "mitigation block", "bloc breaker", "bloc de mitigation"],
    category: "imbalance",
    description: "A breaker block is a former order block that price has closed through, after which the same zone is studied with the opposite role, similar to the inverse fair value gap idea. A related term, mitigation block, is used when price returns to a zone mainly to close out earlier positions in the reading of the framework. In both cases the zone changes role only after a clear close through it.",
    howToSpot: "Mark the original order block, wait for a body close through its range with displacement, then relabel the zone as a breaker and watch the first retest from the other side.",
    interpretation: "Practitioners read a respected breaker as a sign that the earlier zone now acts as a barrier in the new direction. It is a study reference for reactions, not a guarantee of one.",
    confirmation: "Look for a reaction on the retest: rejection at the zone, a lower timeframe shift away from it, or a fair value gap overlapping the same area.",
    caveats: "Breaker, mitigation and rejection block definitions overlap and differ between sources, which makes backtesting the idea difficult. Keep one written definition in your notes and apply it consistently.",
  },
  {
    id: "kill-zones",
    name: "Kill Zones",
    aliases: ["kill zone", "kill zones", "london kill zone", "new york kill zone", "silver bullet", "session de londres", "session de new york", "horaires ict"],
    category: "time",
    description: "Kill zones are the time windows ICT material focuses on for observation, mainly the London session opening hours and the New York morning and afternoon hours, stated in New York time. The Silver Bullet is a narrower one-hour window taught inside the New York morning. The idea is that volatility and range expansion often cluster around session opens.",
    howToSpot: "Convert the windows to your own timezone, mark them on the chart, and record what typically happens in each window for your instrument: range expansion, sweeps of the Asian range, or quiet drift. Keep the same windows while you study.",
    interpretation: "Practitioners use kill zones as a time filter: the same pattern is studied more seriously inside an active window than in quiet hours. Time alone gives no direction.",
    confirmation: "Combine the window with structure and levels: a sweep of a session high or low inside the window, followed by a shift, is the kind of sequence course material asks students to log.",
    caveats: "Session behavior changes with news, holidays and daylight saving shifts, and windows taught for one instrument may not fit another. Time filters do not replace risk management or a tested plan.",
  },
] as const satisfies readonly GaiaConcept[];

const SEARCHABLE_CONCEPTS = GAIA_CONCEPTS.map((concept) => ({
  concept,
  text: normalizeSearchText([
    concept.name,
    concept.id,
    ...concept.aliases,
    concept.description,
    concept.category,
  ].join(" ")),
}));

function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Returns a defensive readonly view of the built-in catalog. */
export function listGaiaConcepts(): readonly GaiaConcept[] {
  return GAIA_CONCEPTS;
}

/** Resolves only known, code-owned ids; unknown ids never become asset paths. */
export function getGaiaConcept(
  conceptId: string,
): GaiaConcept | undefined {
  return GAIA_CONCEPTS.find((concept) => concept.id === conceptId);
}

/** Search names, stable ids, aliases and short descriptions. */
export function searchGaiaConcepts(
  options: GaiaConceptSearchOptions = {},
): GaiaConcept[] {
  const queryTokens = normalizeSearchText(options.query ?? "")
    .split(" ")
    .filter(Boolean);

  return SEARCHABLE_CONCEPTS
    .filter(({ concept, text }) => {
      if (options.category && options.category !== "all" && concept.category !== options.category) {
        return false;
      }
      return queryTokens.every((token) => text.includes(token));
    })
    .map(({ concept }) => concept);
}

/** Runtime guard shared by the Zod block schema and parser. */
export function isGaiaConceptId(value: string): boolean {
  return GAIA_CONCEPTS.some((concept) => concept.id === value);
}

/** Keeps category definitions discoverable without duplicating their values. */
export function isGaiaConceptCategory(
  value: string,
): value is (typeof GAIA_CONCEPT_CATEGORIES)[number] {
  return (GAIA_CONCEPT_CATEGORIES as readonly string[]).includes(value);
}
