"use client";

/**
 * Small SVG charts for the admin dashboard (data is queried on the server and passed in as props).
 * They are client components on purpose: when a server-rendered <svg> streams in pieces (the admin
 * area has a loading.tsx Suspense boundary), React wraps each piece in <svg style="display:none">,
 * which the strict CSP blocks. A client component renders each chart in one pass, so nothing is split.
 * Geometry is expressed with SVG attributes (the CSP forbids inline style attributes).
 * Single series → one navy hue, no legend; every chart ships a per-mark tooltip (<title>)
 * and a table view for screen readers and exact values.
 */

const BAR = "fill-navy-700 transition-colors group-hover:fill-gold-500";

function niceMax(v: number) {
  if (v <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(v));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * pow * 4 >= v) ?? 10;
  return step * pow * 4;
}

/** Rect with rounded top (data end) and square base, as a path. */
function columnPath(x: number, y: number, w: number, h: number, r = 3) {
  if (h <= 0) return "";
  const rr = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`;
}

/** Rect with rounded right end (data end) and square start, as a path. */
function barPath(x: number, y: number, w: number, h: number, r = 3) {
  if (w <= 0) return "";
  const rr = Math.min(r, h / 2, w);
  return `M${x},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h - rr}Q${x + w},${y + h} ${x + w - rr},${y + h}H${x}Z`;
}

const dayLabel = (iso: string, opts: Intl.DateTimeFormatOptions) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", {
    timeZone: "UTC",
    ...opts,
  });

function TableView({
  caption,
  head,
  rows,
}: {
  caption: string;
  head: [string, string];
  rows: [string, number][];
}) {
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer text-xs font-medium text-navy-700 underline underline-offset-2">
        Show as table
      </summary>
      <div className="mt-2 max-h-64 overflow-auto rounded border border-slate-200">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead className="sticky top-0 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th scope="col" className="px-3 py-1.5">
                {head[0]}
              </th>
              <th scope="col" className="px-3 py-1.5 text-right">
                {head[1]}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map(([k, v]) => (
              <tr key={k}>
                <td className="px-3 py-1.5">{k}</td>
                <td className="px-3 py-1.5 text-right tabular-nums">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/** Column chart of daily counts (oldest → newest). */
export function DailyColumnChart({
  data,
  label,
}: {
  data: { date: string; n: number }[];
  label: string;
}) {
  const W = 640,
    H = 200,
    padL = 28,
    padR = 8,
    padT = 10,
    padB = 24;
  const plotW = W - padL - padR,
    plotH = H - padT - padB;
  const max = niceMax(Math.max(0, ...data.map((d) => d.n)));
  const slot = plotW / Math.max(1, data.length);
  const gap = 2;
  const ticks = [0, max / 2, max];
  const y = (v: number) => padT + plotH - (v / max) * plotH;
  const labelEvery = Math.ceil(data.length / 6);

  return (
    <figure>
      {/* Below ~480px the labels would shrink unreadably, so the plot scrolls sideways instead. */}
      <div className="relative -mx-1 overflow-x-auto px-1">
        {data.every((d) => d.n === 0) && (
          <p className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-sm text-slate-500">No enquiries in the last 30 days.</p>
        )}
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full min-w-[480px]"
          role="img"
          aria-label={label}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={padL}
                x2={W - padR}
                y1={y(t)}
                y2={y(t)}
                className={t === 0 ? "stroke-slate-300" : "stroke-slate-100"}
                strokeWidth={1}
              />
              <text
                x={padL - 6}
                y={y(t)}
                dy="0.32em"
                textAnchor="end"
                className="fill-slate-500 text-[10px] tabular-nums"
              >
                {Number.isInteger(t) ? t : t.toFixed(1)}
              </text>
            </g>
          ))}
          {data.map((d, i) => {
            const x = padL + i * slot;
            const h = (d.n / max) * plotH;
            const name = dayLabel(d.date, {
              day: "numeric",
              month: "short",
              weekday: "short",
            });
            return (
              <g key={d.date} className="group">
                {/* full-height hit target, larger than the mark */}
                <rect
                  x={x}
                  y={padT}
                  width={slot}
                  height={plotH}
                  className="fill-transparent"
                >
                  <title>{`${name}: ${d.n} ${d.n === 1 ? "enquiry" : "enquiries"}`}</title>
                </rect>
                <path
                  d={columnPath(x + gap / 2, y(d.n), slot - gap, h)}
                  className={`${BAR} pointer-events-none`}
                />
                {(i % labelEvery === 0 || i === data.length - 1) && (
                  <text
                    x={x + slot / 2}
                    y={H - 6}
                    textAnchor="middle"
                    className="fill-slate-500 text-[10px]"
                  >
                    {dayLabel(d.date, { day: "numeric", month: "short" })}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <TableView
        caption={label}
        head={["Date", "Enquiries"]}
        rows={[...data]
          .reverse()
          .map((d) => [
            dayLabel(d.date, {
              day: "numeric",
              month: "short",
              year: "numeric",
            }),
            d.n,
          ])}
      />
    </figure>
  );
}

/** Horizontal bar chart for a ranked breakdown (e.g. by type or status). */
export function BreakdownBarChart({
  data,
  label,
  empty = "No enquiries in this period.",
}: {
  data: { label: string; n: number }[];
  label: string;
  empty?: string;
}) {
  const W = 320,
    rowH = 30,
    barH = 12,
    labelH = 14,
    padR = 30;
  const H = Math.max(1, data.length) * rowH;
  const max = Math.max(1, ...data.map((d) => d.n));
  const plotW = W - padR;

  if (data.length === 0)
    return <p className="py-6 text-center text-sm text-slate-500">{empty}</p>;

  return (
    <figure>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full"
        role="img"
        aria-label={label}
      >
        {data.map((d, i) => {
          const top = i * rowH;
          const w = (d.n / max) * plotW;
          return (
            <g key={d.label} className="group">
              <rect
                x={0}
                y={top}
                width={W}
                height={rowH}
                className="fill-transparent"
              >
                <title>{`${d.label}: ${d.n}`}</title>
              </rect>
              <text
                x={0}
                y={top + labelH - 3}
                className="pointer-events-none fill-slate-700 text-[11px]"
              >
                {d.label.length > 52 ? `${d.label.slice(0, 50)}…` : d.label}
              </text>
              <rect
                x={0}
                y={top + labelH}
                width={plotW}
                height={barH}
                rx={3}
                className="pointer-events-none fill-slate-100"
              />
              <path
                d={barPath(0, top + labelH, Math.max(w, 2), barH)}
                className={`${BAR} pointer-events-none`}
              />
              <text
                x={W}
                y={top + labelH + barH / 2}
                dy="0.35em"
                textAnchor="end"
                className="pointer-events-none fill-slate-700 text-[11px] font-semibold tabular-nums"
              >
                {d.n}
              </text>
            </g>
          );
        })}
      </svg>
      <TableView
        caption={label}
        head={["Category", "Enquiries"]}
        rows={data.map((d) => [d.label, d.n])}
      />
    </figure>
  );
}
