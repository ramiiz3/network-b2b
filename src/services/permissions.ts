/**
 * V2.3 permission policy helpers.
 *
 * These functions make client-side intent and test scenarios consistent. They
 * are NOT a security boundary: a future server must repeat every decision
 * using the authenticated session and authoritative database records.
 */
export type ResourceVisibility = 'public' | 'connections' | 'only_me';
export type MemberRole = 'member' | 'company_admin' | 'event_organiser' | 'admin';

export type PermissionViewer = {
  accountId: string;
  role?: MemberRole;
  connectedAccountIds?: string[];
  blockedAccountIds?: string[];
  blockedByAccountIds?: string[];
  managedCompanyIds?: string[];
  managedEventIds?: string[];
};

export type OwnedResource = {
  id: string;
  ownerAccountId: string;
  visibility?: ResourceVisibility;
};

export type CompanyResource = OwnedResource & { companyId?: string };
export type EventResource = OwnedResource & { eventId?: string };

export type AccessDecision = {
  allowed: boolean;
  reason:
    | 'owner'
    | 'public'
    | 'connected'
    | 'admin'
    | 'company-manager'
    | 'event-organiser'
    | 'not-authenticated'
    | 'blocked'
    | 'private'
    | 'not-connected'
    | 'not-owner'
    | 'not-authorised';
};

function isSignedIn(viewer: PermissionViewer | null | undefined): viewer is PermissionViewer {
  return Boolean(viewer && viewer.accountId.trim());
}

function isBlocked(resourceOwnerId: string, viewer: PermissionViewer): boolean {
  return Boolean(
    viewer.blockedAccountIds?.includes(resourceOwnerId)
    || viewer.blockedByAccountIds?.includes(resourceOwnerId),
  );
}

export function canViewResource(
  resource: OwnedResource,
  viewer: PermissionViewer | null | undefined,
  visibility: ResourceVisibility = resource.visibility ?? 'public',
): AccessDecision {
  if (!isSignedIn(viewer)) return { allowed: false, reason: 'not-authenticated' };
  if (resource.ownerAccountId === viewer.accountId) return { allowed: true, reason: 'owner' };
  if (isBlocked(resource.ownerAccountId, viewer)) return { allowed: false, reason: 'blocked' };
  if (viewer.role === 'admin') return { allowed: true, reason: 'admin' };
  if (visibility === 'only_me') return { allowed: false, reason: 'private' };
  if (visibility === 'public') return { allowed: true, reason: 'public' };
  if (viewer.connectedAccountIds?.includes(resource.ownerAccountId)) return { allowed: true, reason: 'connected' };
  return { allowed: false, reason: 'not-connected' };
}

export function canEditResource(
  resource: OwnedResource,
  viewer: PermissionViewer | null | undefined,
): AccessDecision {
  if (!isSignedIn(viewer)) return { allowed: false, reason: 'not-authenticated' };
  if (viewer.role === 'admin') return { allowed: true, reason: 'admin' };
  if (resource.ownerAccountId === viewer.accountId) return { allowed: true, reason: 'owner' };
  return { allowed: false, reason: 'not-owner' };
}

export function canDeleteResource(
  resource: OwnedResource,
  viewer: PermissionViewer | null | undefined,
): AccessDecision {
  return canEditResource(resource, viewer);
}

export function canManageCompany(
  company: CompanyResource,
  viewer: PermissionViewer | null | undefined,
): AccessDecision {
  if (!isSignedIn(viewer)) return { allowed: false, reason: 'not-authenticated' };
  if (viewer.role === 'admin') return { allowed: true, reason: 'admin' };
  if (company.ownerAccountId === viewer.accountId) return { allowed: true, reason: 'owner' };
  if (company.companyId && viewer.managedCompanyIds?.includes(company.companyId)) {
    return { allowed: true, reason: 'company-manager' };
  }
  return { allowed: false, reason: 'not-authorised' };
}

export function canManageEvent(
  event: EventResource,
  viewer: PermissionViewer | null | undefined,
): AccessDecision {
  if (!isSignedIn(viewer)) return { allowed: false, reason: 'not-authenticated' };
  if (viewer.role === 'admin') return { allowed: true, reason: 'admin' };
  if (event.ownerAccountId === viewer.accountId) return { allowed: true, reason: 'owner' };
  if (event.eventId && viewer.managedEventIds?.includes(event.eventId)) {
    return { allowed: true, reason: 'event-organiser' };
  }
  return { allowed: false, reason: 'not-authorised' };
}

export function canPromoteContent(
  post: OwnedResource,
  viewer: PermissionViewer | null | undefined,
  canManageOwningCompany = false,
): AccessDecision {
  if (!isSignedIn(viewer)) return { allowed: false, reason: 'not-authenticated' };
  if (post.visibility !== 'public') return { allowed: false, reason: 'private' };
  if (viewer.role === 'admin') return { allowed: true, reason: 'admin' };
  if (post.ownerAccountId === viewer.accountId) return { allowed: true, reason: 'owner' };
  if (canManageOwningCompany) return { allowed: true, reason: 'company-manager' };
  return { allowed: false, reason: 'not-owner' };
}
