import type {
  HisabixSyncStatus,
  CreateOperatorInput,
  CreateOperatorResult,
  CreateOperatorWorkspaceInput,
  CreateOperatorWorkspaceResult,
  DecideUpgradeRequestInput,
  LicenceState,
  OperatorAuditEvent,
  OperatorLoginResult,
  OperatorOverview,
  OperatorDashboard,
  OperatorWorkspaceActivityStats,
  OperatorNote,
  OperatorProfile,
  OperatorUpgradeRequest,
  OperatorWorkspaceDetail,
  OperatorWorkspaceListParams,
  OperatorWorkspaceRow,
  Paged,
  SetWorkspaceStatusInput,
  UpdateOperatorInput,
  UpdateOperatorSubscriptionInput,
  UpgradeRequestStatus,
  ApproveSignupRequestInput,
  ApproveSignupRequestResult,
  SignupRequest,
  SignupRequestList,
  SignupRequestStatus,
  TwoFactorSetup,
  OperatorInvoice,
  OperatorInvoiceList,
  CreateOperatorInvoiceInput,
  RecordInvoicePaymentInput,
  InvoiceStatus,
  SignupPolicy,
} from './types';
import type { Tone } from '@/components/ui';
import { daysLeft } from '@/lib/format';

/**
 * ERP-Ecom operator API = `/api/operator/*` in erp-ecom/apps/api (module `operator`).
 * Operators have their own accounts and token there; a workspace login is refused.
 */

export const ERP_API_URL = (import.meta.env.VITE_ERP_API_URL || 'http://localhost:3000/api').replace(/\/+$/, '');

const STORAGE_KEY = 'omni-admin-erp';

export interface ErpSession {
  accessToken: string;
  expiresAt: string;
  operator: OperatorProfile;
}

// --- session store (localStorage + subscribers, read with useSyncExternalStore) ---

let current: ErpSession | null = read();
const listeners = new Set<() => void>();

function read(): ErpSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as ErpSession;
    if (!s.accessToken || new Date(s.expiresAt).getTime() <= Date.now()) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return s;
  } catch {
    return null;
  }
}

function set(s: ErpSession | null) {
  current = s;
  if (s) localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  else localStorage.removeItem(STORAGE_KEY);
  listeners.forEach((l) => l());
}

export const erpSession = {
  get: (): ErpSession | null => {
    if (current && new Date(current.expiresAt).getTime() <= Date.now()) set(null);
    return current;
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  clear: () => set(null),
};

// --- http ---

export class ErpError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly details?: Record<string, string[]>,
  ) {
    super(message);
  }
}

async function request<T>(method: string, path: string, body?: unknown, auth = true): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth) {
    const s = erpSession.get();
    if (!s) throw new ErpError('Not signed in to ERP', 401);
    headers.Authorization = `Bearer ${s.accessToken}`;
  }
  let res: Response;
  try {
    res = await fetch(`${ERP_API_URL}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ErpError(`ERP API not reachable at ${ERP_API_URL}`, 0);
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let json: unknown = undefined;
  try {
    json = text ? JSON.parse(text) : undefined;
  } catch { /* not JSON */ }
  if (!res.ok) {
    const e = (json ?? {}) as { code?: string; message?: string | string[]; details?: Record<string, string[]> };
    let msg = Array.isArray(e.message) ? e.message.join(', ') : e.message || `Request failed (${res.status})`;
    if (e.details) {
      const extra = Object.entries(e.details).map(([k, v]) => `${k}: ${v.join(', ')}`).join('; ');
      if (extra) msg = `${msg} (${extra})`;
    }
    if (res.status === 401 && auth) {
      set(null);
      msg = 'ERP session ended — sign in again';
    }
    // Sign-in errors keep the server's message: "enter the code" must not grow a "(code: required)" tail.
    if (!auth && e.details?.code) {
      msg = Array.isArray(e.message) ? e.message.join(', ') : e.message || msg;
    }
    throw new ErpError(msg, res.status, e.code, e.details);
  }
  return json as T;
}

function qs(params: Record<string, string | number | undefined>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : '';
}

export const erp = {
  async login(email: string, password: string, code?: string): Promise<ErpSession> {
    const r = await request<OperatorLoginResult>(
      'POST',
      '/operator/auth/login',
      { email, password, ...(code ? { code } : {}) },
      false,
    );
    set(r);
    return r;
  },
  logout: () => set(null),
  me: () => request<OperatorProfile>('GET', '/operator/me'),
  overview: () => request<OperatorOverview>('GET', '/operator/overview'),
  dashboard: () => request<OperatorDashboard>('GET', '/operator/dashboard'),
  workspaceActivity: (id: string) =>
    request<OperatorWorkspaceActivityStats>('GET', `/operator/workspaces/${encodeURIComponent(id)}/activity`),
  listNotes: (id: string) =>
    request<{ items: OperatorNote[] }>('GET', `/operator/workspaces/${encodeURIComponent(id)}/notes`).then((r) => r.items),
  addNote: (id: string, text: string) =>
    request<OperatorNote>('POST', `/operator/workspaces/${encodeURIComponent(id)}/notes`, { text }),
  deleteNote: (noteId: string) => request<void>('DELETE', `/operator/notes/${encodeURIComponent(noteId)}`),
  getTags: (id: string) =>
    request<{ tags: string[] }>('GET', `/operator/workspaces/${encodeURIComponent(id)}/tags`).then((r) => r.tags),
  setTags: (id: string, tags: string[]) =>
    request<{ tags: string[] }>('PATCH', `/operator/workspaces/${encodeURIComponent(id)}/tags`, { tags }),
  signupPolicy: () => request<SignupPolicy>('GET', '/operator/signup-policy'),
  setSignupPolicy: (p: SignupPolicy) => request<SignupPolicy>('PUT', '/operator/signup-policy', p),
  listWorkspaces: (p: OperatorWorkspaceListParams) =>
    request<Paged<OperatorWorkspaceRow>>('GET', `/operator/workspaces${qs({ ...p })}`),
  createWorkspace: (input: CreateOperatorWorkspaceInput) =>
    request<CreateOperatorWorkspaceResult>('POST', '/operator/workspaces', input),
  getWorkspace: (id: string) => request<OperatorWorkspaceDetail>('GET', `/operator/workspaces/${encodeURIComponent(id)}`),
  setStatus: (id: string, input: SetWorkspaceStatusInput) =>
    request<OperatorWorkspaceRow>('PATCH', `/operator/workspaces/${encodeURIComponent(id)}/status`, input),
  updateSubscription: (id: string, input: UpdateOperatorSubscriptionInput) =>
    request<OperatorWorkspaceRow>('PATCH', `/operator/workspaces/${encodeURIComponent(id)}/subscription`, input),
  syncHisabix: (id: string) =>
    request<HisabixSyncStatus>('POST', `/operator/workspaces/${encodeURIComponent(id)}/hisabix-sync`),
  resetMemberPassword: (workspaceId: string, userId: string) =>
    request<{ temporaryPassword: string }>(
      'POST',
      `/operator/workspaces/${encodeURIComponent(workspaceId)}/members/${encodeURIComponent(userId)}/reset-password`,
    ),
  setUserStatus: (userId: string, status: 'active' | 'disabled') =>
    request<void>('PATCH', `/operator/users/${encodeURIComponent(userId)}/status`, { status }),
  listSignupRequests: (p: { status?: SignupRequestStatus; page?: number; limit?: number }) =>
    request<SignupRequestList>('GET', `/operator/signup-requests${qs({ ...p })}`),
  approveSignupRequest: (id: string, input: ApproveSignupRequestInput) =>
    request<ApproveSignupRequestResult>('POST', `/operator/signup-requests/${encodeURIComponent(id)}/approve`, input),
  rejectSignupRequest: (id: string, reason: string) =>
    request<SignupRequest>('POST', `/operator/signup-requests/${encodeURIComponent(id)}/reject`, { reason }),
  listUpgradeRequests: (p: { status?: UpgradeRequestStatus; page?: number; limit?: number }) =>
    request<Paged<OperatorUpgradeRequest>>('GET', `/operator/upgrade-requests${qs({ ...p })}`),
  decideUpgradeRequest: (id: string, input: DecideUpgradeRequestInput) =>
    request<OperatorUpgradeRequest>('POST', `/operator/upgrade-requests/${encodeURIComponent(id)}/decision`, input),
  audit: (p: { workspaceId?: string; page?: number; limit?: number }) =>
    request<Paged<OperatorAuditEvent>>('GET', `/operator/audit${qs({ ...p })}`),
  listOperators: () => request<{ items: OperatorProfile[] }>('GET', '/operator/operators').then((r) => r.items),
  createOperator: (input: CreateOperatorInput) => request<CreateOperatorResult>('POST', '/operator/operators', input),
  updateOperator: (id: string, input: UpdateOperatorInput) =>
    request<OperatorProfile>('PATCH', `/operator/operators/${encodeURIComponent(id)}`, input),

  // two-step login (own account)
  startTwoFactor: () => request<TwoFactorSetup>('POST', '/operator/me/two-factor/setup'),
  enableTwoFactor: (code: string) => request<OperatorProfile>('POST', '/operator/me/two-factor/enable', { code }),
  disableTwoFactor: (code: string) => request<OperatorProfile>('POST', '/operator/me/two-factor/disable', { code }),

  // billing
  listInvoices: (p: { workspaceId?: string; status?: InvoiceStatus; overdue?: boolean; page?: number; limit?: number }) =>
    request<OperatorInvoiceList>(
      'GET',
      `/operator/invoices${qs({ ...p, overdue: p.overdue ? 'true' : undefined })}`,
    ),
  getInvoice: (id: string) => request<OperatorInvoice>('GET', `/operator/invoices/${encodeURIComponent(id)}`),
  createInvoice: (input: CreateOperatorInvoiceInput) => request<OperatorInvoice>('POST', '/operator/invoices', input),
  recordPayment: (id: string, input: RecordInvoicePaymentInput) =>
    request<OperatorInvoice>('POST', `/operator/invoices/${encodeURIComponent(id)}/payments`, input),
  voidInvoice: (id: string, reason: string) =>
    request<OperatorInvoice>('POST', `/operator/invoices/${encodeURIComponent(id)}/void`, { reason }),
  sendInvoice: (id: string) => request<OperatorInvoice>('POST', `/operator/invoices/${encodeURIComponent(id)}/send`),
};

/** `PKR 2,999.00` from minor units. */
export function money(minor: number, currency = 'PKR'): string {
  const sign = minor < 0 ? '-' : '';
  const abs = Math.abs(minor);
  return `${sign}${currency} ${Math.floor(abs / 100).toLocaleString('en-US')}.${String(abs % 100).padStart(2, '0')}`;
}

/** "2,999.50" typed by an operator → 299950 minor units, or null when it is not an amount. */
export function parseMoney(text: string): number | null {
  const clean = text.replace(/[,\s]/g, '');
  if (!/^-?\d+(\.\d{1,2})?$/.test(clean)) return null;
  const negative = clean.startsWith('-');
  const [whole, frac = ''] = clean.replace('-', '').split('.');
  const minor = Number(whole) * 100 + Number(frac.padEnd(2, '0'));
  return negative ? -minor : minor;
}

export const PAYMENT_METHODS: { value: import('./types').InvoicePaymentMethod; label: string }[] = [
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'jazzcash', label: 'JazzCash' },
  { value: 'easypaisa', label: 'Easypaisa' },
  { value: 'cash', label: 'Cash' },
  { value: 'cheque', label: 'Cheque' },
  { value: 'card', label: 'Card' },
  { value: 'other', label: 'Other' },
];

/** Badge for a workspace's licence (server computes `licenceState`; the day count is for the label). */
export function licenceBadge(w: Pick<OperatorWorkspaceRow, 'licenceState' | 'licenceExpiresAt'>): { label: string; tone: Tone } {
  const d = w.licenceExpiresAt ? daysLeft(w.licenceExpiresAt) : null;
  const map: Record<LicenceState, { label: string; tone: Tone }> = {
    no_expiry: { label: 'No expiry', tone: 'slate' },
    active: { label: 'Active', tone: 'green' },
    expiring: { label: d !== null ? `Expires in ${Math.max(d, 0)}d` : 'Expiring', tone: 'orange' },
    grace: { label: d !== null ? `Grace (${Math.max(7 + d, 0)}d left)` : 'Grace', tone: 'orange' },
    expired: { label: 'Expired · read-only', tone: 'red' },
    inactive: { label: 'Inactive', tone: 'red' },
  };
  return map[w.licenceState] ?? { label: w.licenceState, tone: 'slate' };
}

/** End of the chosen day in Pakistan time, as ISO. */
export const endOfDayPk = (yyyyMmDd: string) => new Date(`${yyyyMmDd}T23:59:59+05:00`).toISOString();

/** ISO date N months from today, end of day PK. */
export function monthsFromNow(months: number) {
  const d = new Date();
  d.setMonth(d.getMonth() + months);
  return endOfDayPk(d.toISOString().slice(0, 10));
}
