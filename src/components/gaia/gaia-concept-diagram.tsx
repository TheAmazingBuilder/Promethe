/**
 * Gaia - shared ICT / SMC concept diagram.
 *
 * Single source of truth for concept illustrations: the diagram is derived
 * from the concept id (candles, zones, lines and labels drawn in code),
 * never from a stored URL or image. Used by the concept library panel,
 * the block renderer and the print sheet, so the same concept always
 * draws the same way - including offline, where no static asset is fetched.
 */
import * as React from "react";

const BULL = "#10b981";
const BEAR = "#f43f5e";
const ZONE = "#f59e0b";
const LIQ = "#0ea5e9";

function Candle({
  x,
  high,
  open,
  close,
  low,
  bullish,
}: {
  x: number;
  high: number;
  open: number;
  close: number;
  low: number;
  bullish: boolean;
}) {
  const color = bullish ? BULL : BEAR;
  const top = Math.min(open, close);
  const bodyHeight = Math.max(3, Math.abs(close - open));
  return (
    <g stroke={color} strokeWidth="1.6" strokeLinecap="round">
      <line x1={x} y1={high} x2={x} y2={low} />
      <rect x={x - 5} y={top} width={10} height={bodyHeight} rx="1" fill={color} stroke={color} />
    </g>
  );
}

function Zone({ x, y, width, height, color = ZONE }: { x: number; y: number; width: number; height: number; color?: string }) {
  return <rect x={x} y={y} width={width} height={height} rx="2" fill={color} fillOpacity="0.16" stroke={color} strokeWidth="1" strokeDasharray="3 2" />;
}

function HLine({ x1, x2, y, color = LIQ, dashed = true }: { x1: number; x2: number; y: number; color?: string; dashed?: boolean }) {
  return <line x1={x1} y1={y} x2={x2} y2={y} stroke={color} strokeWidth="1.2" strokeDasharray={dashed ? "4 3" : undefined} opacity="0.9" />;
}

function Label({ x, y, children, anchor = "middle" }: { x: number; y: number; children: string; anchor?: "start" | "middle" | "end" }) {
  return (
    <text x={x} y={y} textAnchor={anchor} fontSize="8" fontWeight="600" fill="currentColor" opacity="0.85">
      {children}
    </text>
  );
}

function Dot({ x, y }: { x: number; y: number }) {
  return <circle cx={x} cy={y} r="2.4" fill="currentColor" opacity="0.8" />;
}

function Path({ d, color }: { d: string; color?: string }) {
  return <path d={d} fill="none" stroke={color ?? "currentColor"} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" opacity={color ? 1 : 0.75} />;
}

const DIAGRAMS: Record<string, React.ReactNode> = {
  "swing-structure": (
    <>
      <Path d="M12 82 L44 52 L70 68 L104 38 L130 54 L166 24 L188 36" />
      <Dot x={44} y={52} /><Dot x={70} y={68} /><Dot x={104} y={38} /><Dot x={130} y={54} /><Dot x={166} y={24} />
      <Label x={44} y={44}>LH</Label><Label x={70} y={80}>LL</Label>
      <Label x={104} y={30}>HH</Label><Label x={130} y={66}>HL</Label><Label x={166} y={16}>HH</Label>
    </>
  ),
  "support-resistance": (
    <>
      <Zone x={16} y={20} width={168} height={13} color={BEAR} />
      <Zone x={16} y={77} width={168} height={13} color={BULL} />
      <Path d="M16 54 L44 30 L72 80 L104 30 L134 80 L164 30 L186 50" />
      <Dot x={44} y={30} /><Dot x={72} y={80} /><Dot x={104} y={30} /><Dot x={134} y={80} /><Dot x={164} y={30} />
      <Label x={100} y={14}>Resistance</Label>
      <Label x={100} y={104}>Support</Label>
    </>
  ),
  bos: (
    <>
      <HLine x1={10} x2={190} y={36} />
      <Label x={182} y={30} anchor="end">BOS</Label>
      <Candle x={36} high={58} open={76} close={64} low={84} bullish />
      <Candle x={66} high={66} open={68} close={78} low={84} bullish={false} />
      <Candle x={96} high={46} open={74} close={54} low={80} bullish />
      <Candle x={126} high={38} open={56} close={46} low={62} bullish={false} />
      <Candle x={156} high={18} open={44} close={24} low={50} bullish />
      <Path d="M156 50 L172 30" color={BULL} />
    </>
  ),
  "choch-mss": (
    <>
      <HLine x1={10} x2={190} y={52} />
      <Label x={182} y={46} anchor="end">CHoCH</Label>
      <Candle x={32} high={22} open={30} close={46} low={54} bullish={false} />
      <Candle x={60} high={38} open={48} close={60} low={66} bullish={false} />
      <Candle x={88} high={52} open={62} close={72} low={78} bullish={false} />
      <Candle x={116} high={66} open={74} close={66} low={80} bullish />
      <Candle x={144} high={34} open={68} close={42} low={72} bullish />
      <Candle x={170} high={26} open={40} close={32} low={46} bullish />
    </>
  ),
  "liquidity-sweep": (
    <>
      <HLine x1={10} x2={190} y={34} />
      <Label x={30} y={26} anchor="start">Liquidity</Label>
      <Label x={168} y={22}>Sweep</Label>
      <Candle x={36} high={48} open={70} close={58} low={76} bullish />
      <Candle x={66} high={44} open={60} close={68} low={74} bullish={false} />
      <Candle x={96} high={46} open={66} close={56} low={72} bullish />
      <Candle x={126} high={14} open={58} close={62} low={68} bullish={false} />
      <Candle x={156} high={52} open={60} close={76} low={84} bullish={false} />
      <Path d="M126 30 L140 48" color={BEAR} />
    </>
  ),
  "equal-highs-lows": (
    <>
      <HLine x1={10} x2={190} y={30} />
      <HLine x1={10} x2={190} y={86} />
      <Label x={182} y={24} anchor="end">EQH</Label>
      <Label x={182} y={100} anchor="end">EQL</Label>
      <Path d="M14 66 L46 30 L74 58 L104 30 L132 62 L160 86 L186 58" />
      <Dot x={46} y={30} /><Dot x={104} y={30} /><Dot x={160} y={86} />
    </>
  ),
  "breakout-vs-liquidity-grab": (
    <>
      <HLine x1={10} x2={190} y={42} />
      <Label x={14} y={36} anchor="start">Level</Label>
      <Candle x={34} high={54} open={68} close={58} low={76} bullish />
      <Candle x={60} high={16} open={56} close={64} low={72} bullish={false} />
      <Candle x={86} high={56} open={66} close={80} low={88} bullish={false} />
      <Candle x={122} high={40} open={66} close={48} low={72} bullish />
      <Candle x={148} high={22} open={46} close={28} low={52} bullish />
      <Candle x={174} high={14} open={26} close={18} low={30} bullish />
      <Label x={60} y={102}>Grab</Label>
      <Label x={152} y={102}>Breakout</Label>
    </>
  ),
  "premium-discount": (
    <>
      <rect x={28} y={16} width={144} height={78} rx="3" fill="none" stroke="currentColor" strokeWidth="1.2" opacity="0.6" />
      <rect x={28} y={16} width={144} height={39} fill={BEAR} fillOpacity="0.10" />
      <rect x={28} y={55} width={144} height={39} fill={BULL} fillOpacity="0.10" />
      <line x1={28} y1={55} x2={172} y2={55} stroke="currentColor" strokeWidth="1.2" strokeDasharray="4 3" opacity="0.8" />
      <Label x={100} y={38}>Premium</Label>
      <Label x={100} y={50}>Equilibrium 50%</Label>
      <Label x={100} y={78}>Discount</Label>
    </>
  ),
  "dealing-range": (
    <>
      <rect x={22} y={14} width={156} height={82} rx="3" fill="none" stroke="currentColor" strokeWidth="1.2" opacity="0.6" />
      <line x1={22} y1={55} x2={178} y2={55} stroke="currentColor" strokeWidth="1" strokeDasharray="4 3" opacity="0.7" />
      <Zone x={34} y={22} width={52} height={12} />
      <Zone x={110} y={66} width={56} height={14} color={BULL} />
      <Zone x={110} y={30} width={56} height={10} color={LIQ} />
      <Label x={60} y={31}>PD array</Label>
      <Label x={138} y={76}>PD array</Label>
      <Label x={100} y={106}>Dealing range - OTE 62-79%</Label>
    </>
  ),
  "fair-value-gap": (
    <>
      <Zone x={58} y={42} width={84} height={16} />
      <Label x={100} y={36}>FVG</Label>
      <Candle x={44} high={58} open={74} close={64} low={82} bullish={false} />
      <Candle x={84} high={30} open={66} close={36} low={70} bullish />
      <Candle x={124} high={24} open={38} close={30} low={42} bullish />
      <Candle x={162} high={36} open={44} close={54} low={60} bullish={false} />
      <Path d="M162 60 L150 52" color={BEAR} />
    </>
  ),
  "inverse-fair-value-gap": (
    <>
      <Zone x={52} y={44} width={88} height={16} color={LIQ} />
      <Label x={96} y={38}>IFVG</Label>
      <Candle x={38} high={60} open={76} close={66} low={84} bullish={false} />
      <Candle x={74} high={32} open={68} close={38} low={72} bullish />
      <Candle x={110} high={26} open={40} close={32} low={44} bullish />
      <Candle x={146} high={40} open={46} close={72} low={80} bullish={false} />
      <Candle x={174} high={58} open={66} close={74} low={82} bullish={false} />
    </>
  ),
  "order-block": (
    <>
      <Zone x={52} y={58} width={96} height={20} color={BULL} />
      <Label x={100} y={92}>OB</Label>
      <Candle x={36} high={52} open={60} close={70} low={78} bullish={false} />
      <Candle x={66} high={56} open={62} close={72} low={76} bullish={false} />
      <Candle x={98} high={30} open={70} close={38} low={74} bullish />
      <Candle x={130} high={24} open={36} close={28} low={40} bullish />
      <Candle x={162} high={44} open={48} close={62} low={68} bullish={false} />
    </>
  ),
  "breaker-block": (
    <>
      <Zone x={44} y={34} width={104} height={18} color={BEAR} />
      <Label x={96} y={28}>Breaker</Label>
      <Candle x={34} high={66} open={58} close={72} low={80} bullish />
      <Candle x={64} high={34} open={56} close={40} low={60} bullish />
      <Candle x={94} high={28} open={42} close={34} low={46} bullish />
      <Candle x={124} high={36} open={40} close={64} low={72} bullish={false} />
      <Candle x={154} high={52} open={62} close={56} low={68} bullish />
      <Candle x={180} high={58} open={64} close={76} low={84} bullish={false} />
    </>
  ),
  "supply-demand": (
    <>
      <Zone x={28} y={62} width={128} height={18} color={BULL} />
      <Label x={92} y={94}>Demand zone</Label>
      <Candle x={42} high={60} open={68} close={74} low={80} bullish={false} />
      <Candle x={62} high={62} open={72} close={66} low={78} bullish />
      <Candle x={82} high={60} open={66} close={72} low={78} bullish={false} />
      <Candle x={106} high={20} open={68} close={28} low={72} bullish />
      <Candle x={130} high={16} open={28} close={20} low={34} bullish />
      <Candle x={156} high={38} open={46} close={60} low={66} bullish={false} />
    </>
  ),
  "kill-zones": (
    <>
      <line x1={12} y1={86} x2={188} y2={86} stroke="currentColor" strokeWidth="1.2" opacity="0.6" />
      <rect x={24} y={30} width={52} height={44} rx="3" fill={LIQ} fillOpacity="0.14" stroke={LIQ} strokeWidth="1" />
      <rect x={96} y={22} width={52} height={52} rx="3" fill={ZONE} fillOpacity="0.14" stroke={ZONE} strokeWidth="1" />
      <rect x={158} y={38} width={28} height={36} rx="3" fill={BULL} fillOpacity="0.12" stroke={BULL} strokeWidth="1" />
      <Label x={50} y={50}>London</Label>
      <Label x={122} y={46}>New York</Label>
      <Label x={172} y={56}>PM</Label>
      <Label x={100} y={102}>Kill zones (New York time)</Label>
    </>
  ),
  "power-of-three": (
    <>
      <rect x={14} y={28} width={58} height={58} rx="3" fill={LIQ} fillOpacity="0.12" stroke={LIQ} strokeWidth="1" />
      <rect x={80} y={28} width={50} height={58} rx="3" fill={ZONE} fillOpacity="0.12" stroke={ZONE} strokeWidth="1" />
      <rect x={138} y={28} width={54} height={58} rx="3" fill={BULL} fillOpacity="0.12" stroke={BULL} strokeWidth="1" />
      <Path d="M18 58 L34 50 L50 62 L68 54 L86 56 L100 80 L116 60 L136 54 L154 42 L172 30 L188 22" />
      <Label x={43} y={40}>Accumulate</Label>
      <Label x={105} y={40}>Manipulate</Label>
      <Label x={165} y={40}>Distribute</Label>
      <Label x={100} y={102}>Power of 3 (AMD)</Label>
    </>
  ),
  crt: (
    <>
      <rect x={22} y={22} width={30} height={64} rx="2" fill="none" stroke="currentColor" strokeWidth="1.2" opacity="0.6" />
      <HLine x1={22} x2={190} y={22} />
      <HLine x1={22} x2={190} y={86} />
      <Path d="M64 60 L82 48 L98 66 L114 94 L130 70 L148 44 L166 30 L186 14" />
      <Label x={130} y={16}>Candle high</Label>
      <Label x={186} y={100} anchor="end">Candle low</Label>
      <Label x={37} y={100}>HTF candle</Label>
    </>
  ),
};

export function hasConceptDiagram(conceptId: string): boolean {
  return conceptId in DIAGRAMS;
}

export function listConceptDiagramIds(): string[] {
  return Object.keys(DIAGRAMS);
}

export function ConceptGlyph({
  conceptId,
  compact = false,
}: {
  conceptId: string;
  compact?: boolean;
}) {
  const diagram = DIAGRAMS[conceptId] ?? null;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 200 110"
      preserveAspectRatio="xMidYMid meet"
      className={compact ? "mx-auto h-14 w-full max-w-[160px]" : "mx-auto h-28 w-full max-w-[300px]"}
      role="presentation"
    >
      {diagram}
    </svg>
  );
}
