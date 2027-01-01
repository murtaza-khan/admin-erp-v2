const pk = 'en-PK';

export const fmtDate = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString(pk, { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Karachi' }) : '—';

export const fmtDateTime = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleString(pk, {
        day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Karachi',
      })
    : '—';

export const daysLeft = (iso: string) => Math.floor((new Date(iso).getTime() - Date.now()) / 86_400_000);

export function ago(iso?: string | null) {
  if (!iso) return 'never';
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.round(h / 24)} days ago`;
}

/** yyyy-mm-dd for <input type="date"> */
export const toDateInput = (iso: string) => new Date(iso).toISOString().slice(0, 10);

/** Rupees, whole numbers: "Rs 12,500". */
export const rs = (n: number | string | null | undefined) => `Rs ${Math.round(Number(n ?? 0)).toLocaleString('en-PK')}`;

/** Quantity without trailing zeros: 2, 2.5 */
export const qty = (n: number | string) => Number(n).toLocaleString('en-PK', { maximumFractionDigits: 3 });
