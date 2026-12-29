import { useState } from 'react';

/**
 * One series per day as thin bars: brand colour, rounded data-end on the
 * baseline, 2px gaps, a hover readout, and a table view for screen readers and
 * anyone who wants the exact numbers. One series per chart, so no legend.
 */
export function DailyBars({ title, days, unit }: { title: string; days: { date: string; value: number }[]; unit: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const max = Math.max(1, ...days.map((d) => d.value));
  const total = days.reduce((n, d) => n + d.value, 0);
  const shown = hover !== null ? days[hover] : undefined;
  const label = (iso: string) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', timeZone: 'UTC' });

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4">
      <div className="flex items-baseline justify-between gap-3 mb-3">
        <div>
          <div className="text-sm font-medium text-slate-700">{title}</div>
          <div className="text-xs text-slate-500">
            {shown ? `${label(shown.date)}: ${shown.value.toLocaleString('en-PK')} ${unit}` : `${total.toLocaleString('en-PK')} ${unit} in ${days.length} days`}
          </div>
        </div>
        <button type="button" onClick={() => setTable((t) => !t)} className="text-xs text-brand-dark underline">
          {table ? 'Chart' : 'Table'}
        </button>
      </div>
      {table ? (
        <div className="max-h-40 overflow-auto text-sm">
          <table className="w-full">
            <thead><tr className="text-left text-slate-500"><th className="font-normal">Day</th><th className="font-normal text-right">{unit}</th></tr></thead>
            <tbody>
              {[...days].reverse().map((d) => (
                <tr key={d.date} className="border-t border-slate-100"><td>{label(d.date)}</td><td className="text-right tabular-nums">{d.value}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <div className="relative h-28 flex items-end gap-[2px] border-b border-slate-200" onMouseLeave={() => setHover(null)}>
            <span className="absolute -top-1 right-0 text-[10px] text-slate-400 tabular-nums">{max}</span>
            {days.map((d, i) => (
              // The hit target is the full column, wider and taller than the bar.
              <div key={d.date} className="flex-1 h-full flex items-end cursor-default" onMouseEnter={() => setHover(i)}
                   aria-label={`${label(d.date)}: ${d.value} ${unit}`}>
                <div
                  className={`w-full rounded-t ${hover === i ? 'bg-brand-dark' : 'bg-brand'}`}
                  style={{ height: d.value ? `${Math.max(4, (d.value / max) * 100)}%` : 0 }}
                />
              </div>
            ))}
          </div>
          <div className="flex justify-between text-[10px] text-slate-400 mt-1">
            <span>{days[0] ? label(days[0].date) : ''}</span>
            <span>{days.length ? label(days[days.length - 1]!.date) : ''}</span>
          </div>
        </>
      )}
    </div>
  );
}
