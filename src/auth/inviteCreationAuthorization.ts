export type InviteCreationGroupEvidence = {
  exists: boolean;
  identity: string | null;
  lifecycleStatus: string | null;
};

export type InviteCreationMembershipEvidence = {
  groupIdentity: string;
  status: string;
  userIdentity: string;
};

export type InviteCreationAuthorizationRequest = {
  actorIdentity: string | null;
  group: InviteCreationGroupEvidence;
  memberships: readonly InviteCreationMembershipEvidence[];
  requestedGroupIdentity: string;
};

export type InviteCreationAuthorizationAllow = {
  decision: 'allow';
};

export type InviteCreationAuthorizationNotFound = {
  code: 'NOT_FOUND';
  decision: 'deny';
};

export type InviteCreationAuthorizationResult =
  | InviteCreationAuthorizationAllow
  | InviteCreationAuthorizationNotFound;

const requestKeys = [
  'actorIdentity',
  'group',
  'memberships',
  'requestedGroupIdentity',
] as const;
const groupKeys = [
  'exists',
  'identity',
  'lifecycleStatus',
] as const;
const membershipKeys = [
  'groupIdentity',
  'status',
  'userIdentity',
] as const;
const allowKeys = ['decision'] as const;
const notFoundKeys = ['code', 'decision'] as const;

const allowResult: InviteCreationAuthorizationAllow = Object.freeze({
  decision: 'allow',
});
const notFoundResult: InviteCreationAuthorizationNotFound = Object.freeze({
  code: 'NOT_FOUND',
  decision: 'deny',
});

export function authorizeInviteCreation(
  value: unknown,
): InviteCreationAuthorizationResult {
  try {
    if (!validateInviteCreationAuthorizationRequest(value)) {
      return notFoundResult;
    }

    const {
      actorIdentity,
      group,
      memberships,
      requestedGroupIdentity,
    } = value;
    if (
      actorIdentity === null ||
      !group.exists ||
      group.identity !== requestedGroupIdentity ||
      group.lifecycleStatus !== 'active' ||
      memberships.length !== 1
    ) {
      return notFoundResult;
    }

    const membership = memberships[0];
    return membership.userIdentity === actorIdentity &&
      membership.groupIdentity === requestedGroupIdentity &&
      membership.status === 'active'
      ? allowResult
      : notFoundResult;
  } catch {
    return notFoundResult;
  }
}

export function validateInviteCreationAuthorizationRequest(
  value: unknown,
): value is InviteCreationAuthorizationRequest {
  try {
    return (
      hasExactKeys(value, requestKeys) &&
      isNullableOpaqueIdentity(value.actorIdentity) &&
      validateGroupEvidence(value.group) &&
      validateMembershipEvidenceCollection(value.memberships) &&
      isOpaqueIdentity(value.requestedGroupIdentity)
    );
  } catch {
    return false;
  }
}

export function validateInviteCreationAuthorizationResult(
  value: unknown,
): value is InviteCreationAuthorizationResult {
  try {
    if (hasExactKeys(value, allowKeys)) {
      return value.decision === 'allow';
    }
    return (
      hasExactKeys(value, notFoundKeys) &&
      value.code === 'NOT_FOUND' &&
      value.decision === 'deny'
    );
  } catch {
    return false;
  }
}

function validateGroupEvidence(
  value: unknown,
): value is InviteCreationGroupEvidence {
  if (
    !hasExactKeys(value, groupKeys) ||
    typeof value.exists !== 'boolean' ||
    !isNullableOpaqueIdentity(value.identity) ||
    !isNullableOpaqueIdentity(value.lifecycleStatus)
  ) {
    return false;
  }

  return value.exists
    ? value.identity !== null && value.lifecycleStatus !== null
    : value.identity === null && value.lifecycleStatus === null;
}

function validateMembershipEvidenceCollection(
  value: unknown,
): value is readonly InviteCreationMembershipEvidence[] {
  return (
    Array.isArray(value) &&
    value.every((membership) =>
      validateMembershipEvidence(membership),
    )
  );
}

function validateMembershipEvidence(
  value: unknown,
): value is InviteCreationMembershipEvidence {
  return (
    hasExactKeys(value, membershipKeys) &&
    isOpaqueIdentity(value.groupIdentity) &&
    isOpaqueIdentity(value.status) &&
    isOpaqueIdentity(value.userIdentity)
  );
}

function isOpaqueIdentity(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function isNullableOpaqueIdentity(
  value: unknown,
): value is string | null {
  return value === null || isOpaqueIdentity(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  if (
    typeof value !== 'object' ||
    value === null ||
    Array.isArray(value)
  ) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function hasExactKeys<const Keys extends readonly string[]>(
  value: unknown,
  expected: Keys,
): value is Record<Keys[number], unknown> {
  if (!isRecord(value)) return false;
  const actual = Object.keys(value).sort();
  const wanted = [...expected].sort();
  return (
    actual.length === wanted.length &&
    actual.every((key, index) => key === wanted[index])
  );
}
