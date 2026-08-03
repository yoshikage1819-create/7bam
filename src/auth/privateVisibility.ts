export type PrivateResourceKind =
  | 'group'
  | 'group-post'
  | 'private-zine'
  | 'private-asset';

export type PrivateVisibilityMembershipEvidence = {
  groupIdentity: string;
  status: string;
  userIdentity: string;
};

export type PrivateVisibilityResourceEvidence = {
  exists: boolean;
  groupIdentity: string | null;
  identityMatched: boolean;
  kind: PrivateResourceKind;
  privateParentReferenceConfirmed: boolean | null;
};

export type PrivateVisibilityRequest = {
  actorIdentity: string | null;
  membership: PrivateVisibilityMembershipEvidence | null;
  resource: PrivateVisibilityResourceEvidence;
};

export type PrivateVisibilityAllow = {
  decision: 'allow';
};

export type PrivateVisibilityNotFound = {
  code: 'NOT_FOUND';
  decision: 'deny';
};

export type PrivateVisibilityResult =
  | PrivateVisibilityAllow
  | PrivateVisibilityNotFound;

const requestKeys = [
  'actorIdentity',
  'membership',
  'resource',
] as const;
const membershipKeys = [
  'groupIdentity',
  'status',
  'userIdentity',
] as const;
const resourceKeys = [
  'exists',
  'groupIdentity',
  'identityMatched',
  'kind',
  'privateParentReferenceConfirmed',
] as const;
const allowKeys = ['decision'] as const;
const notFoundKeys = ['code', 'decision'] as const;
const resourceKinds = [
  'group',
  'group-post',
  'private-zine',
  'private-asset',
] as const;

const allowResult: PrivateVisibilityAllow = Object.freeze({
  decision: 'allow',
});
const notFoundResult: PrivateVisibilityNotFound = Object.freeze({
  code: 'NOT_FOUND',
  decision: 'deny',
});

export function authorizePrivateVisibility(
  value: unknown,
): PrivateVisibilityResult {
  try {
    if (!validatePrivateVisibilityRequest(value)) {
      return notFoundResult;
    }

    const { actorIdentity, membership, resource } = value;
    if (
      actorIdentity === null ||
      membership === null ||
      membership.userIdentity !== actorIdentity ||
      membership.status !== 'active' ||
      !resource.exists ||
      !resource.identityMatched ||
      resource.groupIdentity !== membership.groupIdentity ||
      (resource.kind === 'private-asset' &&
        resource.privateParentReferenceConfirmed !== true)
    ) {
      return notFoundResult;
    }

    return allowResult;
  } catch {
    return notFoundResult;
  }
}

export function validatePrivateVisibilityRequest(
  value: unknown,
): value is PrivateVisibilityRequest {
  try {
    return (
      hasExactKeys(value, requestKeys) &&
      isNullableOpaqueIdentity(value.actorIdentity) &&
      validateMembershipEvidence(value.membership) &&
      validateResourceEvidence(value.resource)
    );
  } catch {
    return false;
  }
}

export function validatePrivateVisibilityResult(
  value: unknown,
): value is PrivateVisibilityResult {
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

function validateMembershipEvidence(
  value: unknown,
): value is PrivateVisibilityMembershipEvidence | null {
  return (
    value === null ||
    (hasExactKeys(value, membershipKeys) &&
      isOpaqueIdentity(value.groupIdentity) &&
      isOpaqueIdentity(value.status) &&
      isOpaqueIdentity(value.userIdentity))
  );
}

function validateResourceEvidence(
  value: unknown,
): value is PrivateVisibilityResourceEvidence {
  if (
    !hasExactKeys(value, resourceKeys) ||
    typeof value.exists !== 'boolean' ||
    !isNullableOpaqueIdentity(value.groupIdentity) ||
    typeof value.identityMatched !== 'boolean' ||
    !resourceKinds.includes(
      value.kind as (typeof resourceKinds)[number],
    )
  ) {
    return false;
  }

  const isPrivateAsset = value.kind === 'private-asset';
  if (
    isPrivateAsset
      ? typeof value.privateParentReferenceConfirmed !== 'boolean'
      : value.privateParentReferenceConfirmed !== null
  ) {
    return false;
  }

  if (!value.exists) {
    return (
      value.groupIdentity === null &&
      value.identityMatched === false &&
      (!isPrivateAsset ||
        value.privateParentReferenceConfirmed === false)
    );
  }

  return isOpaqueIdentity(value.groupIdentity);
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
