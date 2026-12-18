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
}
export interface OperatorLoginResult { accessToken: string; expiresAt: string; operator: OperatorProfile }
export interface CreateOperatorInput { email: string; name: string; role: OperatorRole; password?: string }
export interface CreateOperatorResult { operator: OperatorProfile; temporaryPassword?: string }
export interface UpdateOperatorInput { role?: OperatorRole; status?: 'active' | 'disabled' }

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
