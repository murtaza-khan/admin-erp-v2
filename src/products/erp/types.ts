/**
 * Copied from erp-ecom/packages/contracts/src/{operator/operator,saas/saas}.contract.ts.
 * Keep in step with those files by hand: this repo does not import across repos.
 */

export type PlanId = 'starter' | 'growth' | 'professional' | 'enterprise';
export const PLAN_IDS: PlanId[] = ['starter', 'growth', 'professional', 'enterprise'];
export const PLAN_LABELS: Record<PlanId, string> = {
  starter: 'Starter',
  growth: 'Growth',
  professional: 'Professional',
  enterprise: 'Enterprise',
};

export type BillingInterval = 'month' | 'year';
export type SubscriptionStatus = 'active' | 'past_due' | 'cancelled' | 'expired';
export const SUBSCRIPTION_STATUSES: SubscriptionStatus[] = ['active', 'past_due', 'cancelled', 'expired'];
export type LicenceState = 'no_expiry' | 'active' | 'expiring' | 'grace' | 'expired' | 'inactive';
export const LICENCE_GRACE_DAYS = 7;

export type SaasLimitKey =
  | 'orders_per_month' | 'users' | 'products' | 'warehouses' | 'stores' | 'channels' | 'storage_locations' | 'courier_connections';
export const LIMIT_LABELS: Record<SaasLimitKey, string> = {
  orders_per_month: 'Orders this month',
  users: 'Users',
  products: 'Products',
  warehouses: 'Warehouses',
  stores: 'Stores',
  channels: 'Channels',
  storage_locations: 'Storage locations',
  courier_connections: 'Courier connections',
};
export type LimitValue = number | 'unlimited' | 'custom';
export interface UsageMetricSnapshot { limitKey: SaasLimitKey; used: number; limit: LimitValue }
export interface WorkspaceUsageSnapshot { metrics: UsageMetricSnapshot[]; countedAt: string }

export type UpgradeRequestStatus = 'pending' | 'approved' | 'rejected' | 'withdrawn';
export interface UpgradeRequest {
  id: string;
  workspaceId: string;
  fromPlanId: PlanId;
  toPlanId: PlanId;
  billingInterval: BillingInterval;
  note?: string;
  status: UpgradeRequestStatus;
  requestedAt: string;
  requestedByUserId?: string;
  decidedAt?: string;
  decisionNote?: string;
}

export type OperatorRole = 'owner' | 'support';
export interface OperatorProfile {
  id: string;
  email: string;
  name: string;
  role: OperatorRole;
  status: 'active' | 'disabled';
  lastLoginAt: string | null;
  createdAt: string;
  /** Signs in with an authenticator-app code as well as the password. */
  twoFactorEnabled: boolean;
}
export interface OperatorLoginResult { accessToken: string; expiresAt: string; operator: OperatorProfile }
export interface CreateOperatorInput { email: string; name: string; role: OperatorRole; password?: string }
export interface CreateOperatorResult { operator: OperatorProfile; temporaryPassword?: string }
export interface UpdateOperatorInput { role?: OperatorRole; status?: 'active' | 'disabled'; resetTwoFactor?: true }

export interface Paged<T> { items: T[]; meta: { page: number; limit: number; total: number; totalPages: number } }

export type AppRole = 'owner_admin' | 'operations' | 'warehouse' | 'finance' | 'procurement' | 'viewer';

export interface OperatorWorkspaceRow {
  id: string;
  name: string;
  slug: string;
  status: 'active' | 'suspended';
  suspendedReason?: string;
  createdAt: string;
  planId: PlanId;
  billingInterval: BillingInterval;
  subscriptionStatus: SubscriptionStatus;
  licenceExpiresAt: string | null;
  licenceState: LicenceState;
  ownerName?: string;
  ownerEmail?: string;
  activeMembers: number;
  hisabixIncluded: boolean;
}
export interface OperatorWorkspaceListParams {
  search?: string;
  status?: 'active' | 'suspended';
  planId?: PlanId;
  page?: number;
  limit?: number;
}
export interface OperatorWorkspaceMember {
  userId: string;
  name: string;
  email: string;
  role: AppRole;
  membershipStatus: 'active' | 'invited' | 'suspended';
  userStatus: 'active' | 'disabled';
  lastLoginAt: string | null;
}
export interface OperatorWorkspaceActivity { at: string; module: string; type: string; message: string }
export interface OperatorWorkspaceDetail {
  workspace: OperatorWorkspaceRow & {
    currency: string;
    timezone: string;
    supportEmail?: string;
    supportPhone?: string;
    currentPeriodStart: string;
    currentPeriodEnd: string;
  };
  usage: WorkspaceUsageSnapshot;
  members: OperatorWorkspaceMember[];
  recentActivity: OperatorWorkspaceActivity[];
  pendingUpgradeRequest?: UpgradeRequest;
  hisabixSync: HisabixSyncStatus;
}
/** The last push of this workspace's state to Hisabix (see the API's HisabixSyncService). */
export interface HisabixSyncStatus {
  state: 'not_configured' | 'never' | 'ok' | 'failed';
  blockReason: string | null;
  licenceExpiresAt: string | null;
  lastAttemptAt: string | null;
  lastSuccessAt: string | null;
  lastError: string | null;
  linked: boolean | null;
  shopCode: string | null;
  /** After a failed push: when the server sends it again by itself. */
  nextRetryAt: string | null;
}
export interface CreateOperatorWorkspaceInput {
  workspaceName: string;
  workspaceSlug: string;
  currency?: string;
  timezone?: string;
  ownerName: string;
  ownerEmail: string;
  ownerPassword?: string;
  planId?: PlanId;
  billingInterval?: BillingInterval;
  licenceExpiresAt?: string;
}
export interface CreateOperatorWorkspaceResult {
  workspace: OperatorWorkspaceRow;
  ownerCreated: boolean;
  temporaryPassword?: string;
}
export interface SetWorkspaceStatusInput { status: 'active' | 'suspended'; reason?: string }
export interface UpdateOperatorSubscriptionInput {
  planId?: PlanId;
  billingInterval?: BillingInterval;
  status?: SubscriptionStatus;
  licenceExpiresAt?: string | null;
  extendMonths?: number;
  note?: string;
}
export interface OperatorUpgradeRequest extends UpgradeRequest { workspaceName?: string; workspaceSlug?: string }
export interface DecideUpgradeRequestInput { decision: 'approved' | 'rejected'; note?: string; licenceExpiresAt?: string }

export interface OperatorOverview {
  workspaces: { total: number; active: number; suspended: number; createdLast30Days: number };
  byPlan: Partial<Record<PlanId, number>>;
  licences: { expiring: number; grace: number; expired: number };
  pendingUpgradeRequests: number;
  hisabixWorkspaces: number;
}
export interface PeriodCounts { today: number; last7Days: number; last30Days: number }
export type AttentionKind =
  | 'licence_expiring' | 'licence_grace' | 'licence_expired' | 'invoice_overdue'
  | 'hisabix_sync_failed' | 'upgrade_request' | 'inactive_workspace';
export interface OperatorAttentionItem {
  kind: AttentionKind;
  workspaceId?: string;
  workspaceName?: string;
  message: string;
  at?: string;
}
export interface OperatorDashboard {
  asOf: string;
  overview: OperatorOverview;
  signups: PeriodCounts;
  orders: PeriodCounts;
  posSales: PeriodCounts;
  activeWorkspaces: { last7Days: number; last30Days: number };
  activeUsers7Days: number;
  planValue: { monthlyMinor: number; currency: string; pricedWorkspaces: number; unpricedWorkspaces: number };
  invoices: { openCount: number; outstandingMinor: number; overdueCount: number; overdueMinor: number; receivedThisMonthMinor: number };
  hisabixSyncFailures: number;
  trend: { date: string; orders: number; posSales: number; signups: number }[];
  attention: OperatorAttentionItem[];
}
export interface OperatorWorkspaceActivityStats {
  orders30Days: number;
  posSales30Days: number;
  lastOrderAt: string | null;
  trend: { date: string; orders: number; posSales: number }[];
}
export interface OperatorNote { id: string; workspaceId: string; text: string; operatorId: string; operatorEmail: string; createdAt: string }
export interface OperatorAuditEvent {
  id: string;
  at: string;
  operatorId: string;
  operatorEmail: string;
  action: string;
  workspaceId?: string;
  workspaceName?: string;
  details: Record<string, string>;
}

// --- two-step login -----------------------------------------------------------
export interface TwoFactorSetup { secret: string; otpauthUrl: string }

// --- billing ------------------------------------------------------------------
export type InvoicePaymentMethod = 'bank_transfer' | 'jazzcash' | 'easypaisa' | 'cash' | 'cheque' | 'card' | 'other';
export type InvoiceStatus = 'open' | 'paid' | 'void';
export interface InvoiceLine { description: string; amountMinor: number }
export interface OperatorInvoicePayment {
  id: string;
  amountMinor: number;
  method: InvoicePaymentMethod;
  reference?: string;
  note?: string;
  receivedAt: string;
  recordedByEmail: string;
}
export interface OperatorInvoice {
  id: string;
  number: string;
  workspaceId: string;
  workspaceName?: string;
  status: InvoiceStatus;
  currency: string;
  lines: InvoiceLine[];
  totalMinor: number;
  paidMinor: number;
  balanceMinor: number;
  periodStart: string | null;
  periodEnd: string | null;
  issuedAt: string;
  dueAt: string;
  paidAt: string | null;
  voidedAt: string | null;
  voidReason?: string;
  note?: string;
  payments: OperatorInvoicePayment[];
  createdByEmail: string;
  emailedAt: string | null;
  overdue: boolean;
}
export interface OperatorInvoiceList extends Paged<OperatorInvoice> { outstandingMinor: number }
export interface CreateOperatorInvoiceInput {
  workspaceId: string;
  idempotencyKey: string;
  lines?: InvoiceLine[];
  periodStart?: string;
  periodEnd?: string;
  dueAt?: string;
  note?: string;
  sendEmail?: boolean;
}
export interface RecordInvoicePaymentInput {
  idempotencyKey: string;
  amountMinor: number;
  method: InvoicePaymentMethod;
  reference?: string;
  note?: string;
  receivedAt?: string;
  extendLicenceMonths?: number;
}

export interface SignupPolicy { mode: 'open' | 'closed'; trialDays: number | null }

// Signup requests (2027-01) — mirrors packages/contracts operator.contract.ts.
export type SignupRequestStatus = 'pending' | 'approved' | 'rejected';
export const BUSINESS_TYPE_LABELS: Record<string, string> = {
  retail_shop: 'Retail shop',
  online_store: 'Online store',
  retail_and_online: 'Shop + online',
  wholesale: 'Wholesale / distributor',
  other: 'Other',
};
export const CATEGORY_LABELS: Record<string, string> = {
  clothing: 'Clothing & fashion',
  cosmetics: 'Cosmetics & skincare',
  electronics: 'Electronics & mobiles',
  grocery: 'Grocery & general',
  pharmacy: 'Pharmacy',
  other: 'Other',
};
export const CHANNEL_LABELS: Record<string, string> = {
  shop: 'Shop',
  shopify: 'Shopify',
  daraz: 'Daraz',
  woocommerce: 'WooCommerce',
  social: 'Instagram/Facebook',
  whatsapp: 'WhatsApp',
};
export interface SignupRequest {
  id: string;
  fullName: string;
  email: string;
  whatsapp: string;
  businessName: string;
  businessType: string;
  city: string;
  country: string;
  category?: string;
  branches?: string;
  salesChannels: string[];
  planId?: PlanId;
  message?: string;
  status: SignupRequestStatus;
  createdAt: string;
  decidedAt?: string;
  decidedByEmail?: string;
  rejectReason?: string;
  workspaceId?: string;
}
export interface SignupRequestList extends Paged<SignupRequest> { pendingCount: number }
export interface ApproveSignupRequestInput {
  workspaceName: string;
  workspaceSlug: string;
  planId: PlanId;
  billingInterval: BillingInterval;
  licenceExpiresAt?: string;
}
export interface ApproveSignupRequestResult {
  request: SignupRequest;
  workspace: OperatorWorkspaceRow;
  ownerCreated: boolean;
  welcomeSent: boolean;
}
