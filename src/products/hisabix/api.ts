import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

/**
 * Hisabix operator API = the `admin` edge function in bolo_bill/supabase/functions/admin.
 * Every call is checked on the server (operator role + audit log); the browser
 * never holds a service key.
 */

export type BusinessType =
  | 'cosmetics' | 'grocery' | 'pharmacy' | 'hardware' | 'garments' | 'electronics' | 'stationery' | 'general' | 'other';

export const BUSINESS_TYPES: Record<BusinessType, string> = {
  cosmetics: 'Cosmetics / General store',
  grocery: 'Grocery / Kiryana',
  pharmacy: 'Medical / Pharmacy',
  hardware: 'Hardware / Electric / Sanitary',
  garments: 'Garments / Cloth / Shoes',
  electronics: 'Mobile / Electronics',
  stationery: 'Stationery / Books',
  general: 'General',
  other: 'Other',
};

export interface Operator { name: string; role: 'owner' | 'support'; email: string }

/**
 * A shop linked to an ERP workspace follows that workspace once the ERP has
 * pushed its state (`erp_synced_at` set): blocked with `erp_block_reason`, and
 * licensed until `erp_licence_expires_at` (null = no expiry). Until then, and
 * once unlinked, the shop's own licence columns apply. A manual block always
 * applies. Mirrors `effectiveLicence` in the Hisabix functions.
 */
export interface ErpLicenceFields {
  erp_workspace_id?: string | null;
  erp_synced_at?: string | null;
  erp_block_reason?: string | null;
  erp_licence_expires_at?: string | null;
}

export interface ShopRow extends ErpLicenceFields {
  id: string;
  code: string;
  name: string;
  phone: string | null;
  address: string | null;
  business_type: BusinessType;
  status: 'active' | 'blocked';
  blocked_reason: string | null;
  licence_expires_at: string;
  max_devices: number;
  created_at: string;
  owner_name: string | null;
  owner_email: string | null;
  users: number;
  devices_active: number;
  last_seen_at: string | null;
  voice_30d: number;
  voice_today: number;
}

export interface Shop extends ErpLicenceFields {
  id: string; code: string; name: string; phone: string | null; address: string | null;
  business_type: BusinessType; business_note: string | null; status: 'active' | 'blocked'; blocked_reason: string | null;
  licence_expires_at: string; max_devices: number; salesman_can_edit_rate: boolean; created_at: string;
  admin_settings?: { rate_autofill?: boolean; custom_units?: string; printers?: PrinterType };
  voice_daily_limit?: number | null; voice_model?: 'standard' | 'better'; min_app_build?: number | null;
}
/** Printer types a shop uses; set here, the app shows only that type. */
export type PrinterType = 'thermal' | 'laser' | 'both';
export interface ShopSettingsInput {
  rate_autofill?: boolean | null; custom_units?: string | null; printers?: PrinterType | null; salesman_can_edit_rate?: boolean;
  voice_daily_limit?: number | null; voice_model?: 'standard' | 'better'; min_app_build?: number | null;
}
export interface PlatformSettings { min_app_build: number | null; notice: string | null; notice_until: string | null; updated_at: string }
export interface ShopUser {
  id: string; full_name: string; username: string | null; role: 'owner' | 'salesman'; is_active: boolean; created_at: string;
  email: string | null; last_sign_in_at: string | null;
}
export interface Device {
  id: string; code: string; device_name: string | null; is_active: boolean; activated_at: string; last_seen_at: string; user_id: string | null;
  app_version?: string | null; app_build?: number | null;
}
export interface AuditEntry {
  id: number; at: string; operator: string | null; action: string; shop_id: string | null;
  details: Record<string, unknown>; shops?: { code: string; name: string } | null;
}
export interface ShopDetail {
  shop: Shop;
  users: ShopUser[];
  devices: Device[];
  voice: { total_30d: number; per_day: Record<string, number> };
  history: AuditEntry[];
  stats: ShopStats;
  notes: ShopNote[];
  tags: string[];
}

export interface ShopStats {
  bills_30_days: number;
  sales_30_days: number;
  voice_bills_30_days: number;
  returns_30_days: number;
  last_bill_at: string | null;
  bills_all_time: number;
  products: number;
  customers: number;
  khata_receivable: number;
  khata_customers: number;
  trend: { date: string; bills: number; sales: number }[];
}
export interface ShopNote { id: string; text: string; operator: string; operator_id: string | null; at: string }
export interface ExportedBill {
  invoice_no: string; created_at: string; status: string; customer_name: string | null;
  subtotal: number; discount: number; total: number; previous_balance: number; voice_transcript: string | null;
}

// ---- Read-only shop data (sync check, bills, khata) ----
export interface SeqSummary { count: number; highest: number; missing: number[]; missing_count: number; last_at: string | null }
export interface SyncDevice {
  code: string; device_name: string | null; is_active: boolean; last_seen_at: string | null;
  app_version: string | null; app_build: number | null; bills: SeqSummary; returns: SeqSummary;
}
export interface SyncCheck { devices: SyncDevice[]; other_bills: number; total_bills: number }
export interface BillRow {
  id: string; invoice_no: string; created_at: string; status: 'confirmed' | 'void' | 'return';
  customer_id: string | null; customer_name: string | null; subtotal: number; discount: number; total: number;
  previous_balance: number; voice_transcript: string | null; return_of: string | null; salesman: string | null; paid: number;
}
export interface BillFilters { from?: string; to?: string; status?: string; device?: string; q?: string; cash_only?: boolean; limit?: number; offset?: number }
export interface BillDetail {
  bill: BillRow & { notes: string | null };
  items: { description: string; quantity: number; unit_name: string; rate: number; line_total: number; discount: number | null }[];
  payments: { amount: number; method: string; note: string | null; created_at: string }[];
  returns: { id: string; invoice_no: string; created_at: string; total: number; status: string }[];
  customer: { id: string; name: string; phone: string | null; address: string | null } | null;
  original: { id: string; invoice_no: string } | null;
}
export interface KhataCustomer {
  id: string; name: string; phone: string | null; address: string | null; opening_balance: number;
  is_active: boolean; created_at: string; balance: number; last_bill_at: string | null;
}

export interface SyncIssue {
  shop_id: string; code: string; name: string; device: string; device_name: string | null;
  kind: 'missing_bills' | 'offline' | 'old_app'; count?: number; app_version?: string | null; at: string | null;
}
export interface ShopProduct {
  id: string; name: string; base_unit: string; is_active: boolean; created_at: string;
  units: { name: string; factor: number }[]; aliases: string[];
  sold_90d: { times: number; last_at: string; last_rate: number; last_unit: string } | null;
}

export interface VoiceBill {
  id: string; invoice_no: string; created_at: string; status: string; customer_name: string | null; total: number;
  voice_transcript: string; salesman: string | null;
  items: { description: string; quantity: number; unit_name: string; rate: number; line_total: number; is_new: boolean }[];
}
export interface ReportDay {
  day: string; bills: number; sale: number; cash_sale: number; credit_sale: number; returns: number; discount: number;
  voice_bills: number; received: number; paid_at_bill: number;
}
export interface ShopReport {
  from: string; to: string;
  totals: Omit<ReportDay, 'day'> & { cancelled: number };
  per_day: ReportDay[];
  salesmen: { name: string; bills: number; sale: number; voice_bills: number }[];
  top_items: { name: string; times: number; amount: number; qty: Record<string, number> }[];
  lines_truncated: boolean;
}
export interface AdminUser {
  user_id: string; full_name: string; role: 'owner' | 'support'; is_active: boolean; created_at: string;
  email: string | null; last_sign_in_at: string | null; is_me: boolean;
}

export interface CreateShopInput {
  name: string; phone?: string; address?: string; business_type: BusinessType; business_note?: string;
  /** The shop logs in with this (unique across all shops). */
  owner_username: string; owner_name: string; owner_email?: string; owner_password?: string;
  code?: string; code_prefix?: string; months: number; max_devices: number; salesman_can_edit_rate: boolean;
  /** Links the new shop to the ERP workspace whose plan includes Hisabix. */
  erp_workspace_id?: string;
}
export interface LinkedShop extends ErpLicenceFields {
  id: string; code: string; name: string; status: 'active' | 'blocked';
  licence_expires_at: string; max_devices: number; erp_workspace_id: string;
}
export interface CreateShopResult { shop_id: string; code: string; owner_email: string; owner_username: string | null; owner_password: string; expires_at: string }

async function call<T>(action: string, params: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.functions.invoke('admin', { body: { action, ...params } });
  if (error) {
    let msg = error.message;
    if (error instanceof FunctionsHttpError) {
      try {
        const body = await error.context.json();
        msg = body.error ?? body.message ?? msg;
      } catch { /* keep generic message */ }
    }
    throw new Error(msg);
  }
  return data as T;
}

export interface HisabixDashboard {
  as_of: string;
  shops: { total: number; active: number; blocked: number; expired: number; expiring_7d: number; new_30d: number; with_erp: number };
  bills: { today: number; last_7_days: number; last_30_days: number; sales_today: number; sales_30_days: number };
  voice: { today: number; last_7_days: number; last_30_days: number };
  devices: { active: number; seen_24h: number };
  active_shops_7d: number;
  trend: { date: string; bills: number; voice: number }[];
  expiring: { id: string; code: string; name: string; licence_expires_at: string }[];
  blocked_shops: { id: string; code: string; name: string; blocked_reason: string | null }[];
  quiet: { id: string; code: string; name: string; last_bill_at: string | null }[];
}

export const hisabix = {
  dashboard: () => call<HisabixDashboard>('dashboard'),
  me: () => call<Operator>('me'),
  listShops: () => call<{ shops: ShopRow[] }>('list_shops').then((r) => r.shops),
  getShop: (shopId: string) => call<ShopDetail>('get_shop', { shop_id: shopId }),
  updateSettings: (shopId: string, input: ShopSettingsInput) => call<{ ok: true }>('update_shop_settings', { shop_id: shopId, ...input }),
  getPlatform: () => call<PlatformSettings>('get_platform'),
  setPlatform: (input: { min_app_build?: number | null; notice?: string | null; notice_until?: string | null }) =>
    call<PlatformSettings>('set_platform', { ...input }),
  addNote: (shopId: string, text: string) => call<ShopNote>('add_note', { shop_id: shopId, text }),
  deleteNote: (noteId: string) => call<{ ok: true }>('delete_note', { note_id: noteId }),
  setTags: (shopId: string, tags: string[]) => call<{ tags: string[] }>('set_tags', { shop_id: shopId, tags }),
  exportBills: (shopId: string, days: number) =>
    call<{ rows: ExportedBill[]; truncated: boolean }>('export_bills', { shop_id: shopId, days }),
  syncCheck: (shopId: string) => call<SyncCheck>('sync_check', { shop_id: shopId }),
  listBills: (shopId: string, f: BillFilters = {}) =>
    call<{ total: number; bills: BillRow[] }>('list_bills', { shop_id: shopId, ...f }),
  syncOverview: () => call<{ issues: SyncIssue[] }>('sync_overview').then((r) => r.issues),
  listProducts: (shopId: string) => call<{ products: ShopProduct[] }>('list_products', { shop_id: shopId }).then((r) => r.products),
  listVoiceBills: (shopId: string, f: { from?: string; to?: string; limit?: number; offset?: number }) =>
    call<{ total: number; bills: VoiceBill[] }>('list_voice_bills', { shop_id: shopId, ...f }),
  shopReport: (shopId: string, from: string, to: string) => call<ShopReport>('shop_report', { shop_id: shopId, from, to }),
  listOperators: () => call<{ operators: AdminUser[] }>('list_operators').then((r) => r.operators),
  addOperator: (input: { email: string; full_name: string; role: 'owner' | 'support' }) =>
    call<{ email: string; password: string }>('add_operator', { ...input }),
  setOperator: (userId: string, patch: { role?: 'owner' | 'support'; is_active?: boolean }) =>
    call<{ ok: true }>('set_operator', { user_id: userId, ...patch }),
  getBill: (billId: string) => call<BillDetail>('get_bill', { bill_id: billId }),
  listCustomers: (shopId: string) => call<{ customers: KhataCustomer[] }>('list_customers', { shop_id: shopId }).then((r) => r.customers),
  createShop: (input: CreateShopInput) => call<CreateShopResult>('create_shop', { ...input }),
  findByErpWorkspace: (erpWorkspaceId: string) =>
    call<{ shop: LinkedShop | null }>('find_by_erp_workspace', { erp_workspace_id: erpWorkspaceId }).then((r) => r.shop),
  linkErpWorkspace: (shopId: string, erpWorkspaceId: string | null) =>
    call<{ ok: true }>('link_erp_workspace', { shop_id: shopId, erp_workspace_id: erpWorkspaceId }),
  updateShop: (shopId: string, patch: Partial<Pick<Shop, 'name' | 'phone' | 'address' | 'business_type' | 'business_note' | 'salesman_can_edit_rate'>>) =>
    call<{ ok: true }>('update_shop', { shop_id: shopId, ...patch }),
  extendLicence: (shopId: string, months: number, note?: string) =>
    call<{ ok: true }>('set_licence', { shop_id: shopId, extend_months: months, note }),
  setLicence: (shopId: string, p: { expires_at?: string; max_devices?: number; note?: string }) =>
    call<{ ok: true }>('set_licence', { shop_id: shopId, ...p }),
  setStatus: (shopId: string, status: 'active' | 'blocked', reason?: string) =>
    call<{ ok: true }>('set_status', { shop_id: shopId, status, reason }),
  setDevice: (deviceId: string, isActive: boolean) => call<{ ok: true }>('set_device', { device_id: deviceId, is_active: isActive }),
  resetPassword: (userId: string) => call<{ password: string }>('reset_password', { user_id: userId }),
  setUsername: (userId: string, username: string) =>
    call<{ ok: true; username: string | null }>('set_username', { user_id: userId, username: username.trim().toLowerCase() || null }),
  setEmail: (userId: string, email: string) => call<{ ok: true; email: string }>('set_email', { user_id: userId, email: email.trim() }),
  setUserActive: (userId: string, isActive: boolean) => call<{ ok: true }>('set_user_active', { user_id: userId, is_active: isActive }),
  audit: (shopId?: string) => call<{ entries: AuditEntry[] }>('list_audit', shopId ? { shop_id: shopId } : {}).then((r) => r.entries),
};

/** Licence state shown as a coloured badge everywhere. */
export function erpManaged(s: ErpLicenceFields): boolean {
  return Boolean(s.erp_workspace_id && s.erp_synced_at);
}

export function licenceState(s: Pick<ShopRow, 'status' | 'licence_expires_at'> & ErpLicenceFields) {
  if (s.status === 'blocked') return { label: 'Blocked', tone: 'red' as const };
  const erp = erpManaged(s);
  if (erp && s.erp_block_reason) return { label: 'Blocked by ERP', tone: 'red' as const };
  const expires = erp ? s.erp_licence_expires_at ?? null : s.licence_expires_at;
  if (expires === null) return { label: 'No expiry', tone: 'green' as const };
  const d = Math.floor((new Date(expires).getTime() - Date.now()) / 86_400_000);
  if (d < -7) return { label: 'Expired', tone: 'red' as const };
  if (d < 0) return { label: `Grace (${7 + d}d left)`, tone: 'orange' as const };
  if (d <= 7) return { label: `Expires in ${d}d`, tone: 'orange' as const };
  return { label: 'Active', tone: 'green' as const };
}
