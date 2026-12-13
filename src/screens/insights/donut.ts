/** Shared donut geometry for the small Insights donut and the full-screen breakdown. */

export const SLICE_COLORS = [
  'var(--yellow)',
  'var(--mint)',
  'var(--blue)',
  'var(--coral)',
  'var(--light-pill)',
  '#B9A6FF',
  '#FFB86B',
  'var(--grey-bar)',
] as const;

export interface DonutSlice {
  id: string;
  label: string;
  amount: number;
  pct: number;
  color: string;
}

export interface DonutArc extends DonutSlice {
  d: string;
  /** middle angle in radians, used to push a selected slice outwards */
  mid: number;
}

export function buildArcs(slices: DonutSlice[], center: number, radius: number, gapDeg = 5): DonutArc[] {
  const total = slices.reduce((s, x) => s + x.amount, 0) || 1;
  const gap = slices.length > 1 ? gapDeg : 0;
  let angle = -90;
  return slices.map((seg) => {
    const full = (seg.amount / total) * 360;
    const sweep = slices.length === 1 ? 359.99 : Math.max(3, full - gap);
    const s = (angle * Math.PI) / 180;
    const e = ((angle + sweep) * Math.PI) / 180;
    const large = sweep > 180 ? 1 : 0;
    const d = `M${center + radius * Math.cos(s)} ${center + radius * Math.sin(s)} A${radius} ${radius} 0 ${large} 1 ${center + radius * Math.cos(e)} ${center + radius * Math.sin(e)}`;
    const mid = ((angle + sweep / 2) * Math.PI) / 180;
    angle += full;
    return { ...seg, d, mid };
  });
}

/** Top N categories, the rest folded into "Other". */
export function toSlices(
  breakdown: Array<{ categoryId: string; amount: number }>,
  nameOf: (id: string) => string,
  max: number
): DonutSlice[] {
  const total = breakdown.reduce((s, b) => s + b.amount, 0) || 1;
  const head = breakdown.slice(0, breakdown.length > max ? max - 1 : max);
  const rest = breakdown.slice(head.length);
  const out: DonutSlice[] = head.map((b, i) => ({
    id: b.categoryId,
    label: nameOf(b.categoryId),
    amount: b.amount,
    pct: Math.round((b.amount / total) * 100),
    color: SLICE_COLORS[i % SLICE_COLORS.length],
  }));
  if (rest.length) {
    const amt = rest.reduce((s, b) => s + b.amount, 0);
    out.push({
      id: 'other',
      label: 'Other',
      amount: amt,
      pct: Math.round((amt / total) * 100),
      color: SLICE_COLORS[(head.length) % SLICE_COLORS.length],
    });
  }
  return out;
}
