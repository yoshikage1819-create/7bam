export type InviteLifecycleStatus =
  | 'issued'
  | 'opened'
  | 'claimed'
  | 'expired'
  | 'revoked'
  | 'invalid';

export type InviteMembership = {
  createdAtMs: number;
  groupIdentity: string;
  identity: string;
  status: 'active';
  userIdentity: string;
};

export type ResolvedInviteIdentity = {
  claimedAtMs: number | null;
  expiresAtMs: number;
  groupIdentity: string;
  identity: string;
  invitedUserIdentity: string;
  issuedAtMs: number;
  membershipIdentity: string | null;
  openedAtMs: number | null;
  status: InviteLifecycleStatus;
};

export type InviteClaimFailureReason =
  | 'already-claimed'
  | 'duplicate-membership-identity'
  | 'duplicate-membership-relation'
  | 'expired'
  | 'idempotency-conflict'
  | 'invalid'
  | 'invalid-event'
  | 'invalid-state'
  | 'revoked'
  | 'timestamp-regression';

type StoredClaimOutcome =
  | {
      kind: 'success';
      membershipIdentity: string;
    }
  | {
      kind: 'failure';
      reason: Exclude<
        InviteClaimFailureReason,
        | 'idempotency-conflict'
        | 'invalid-event'
        | 'invalid-state'
        | 'timestamp-regression'
      >;
    };

type ClaimReceipt = {
  fingerprint: string;
  key: string;
  outcome: StoredClaimOutcome;
};

export type InviteClaimState = {
  claimReceipts: readonly ClaimReceipt[];
  invite: ResolvedInviteIdentity;
  lastEventAtMs: number;
  m4Ds04Status: 'hold-unpassed';
  m4Ds05Status: 'not-started';
  m5Passed: false;
  memberships: readonly InviteMembership[];
  videoFeatureEnabled: false;
};

export type InviteClaimEvent = {
  authenticatedUserIdentity: string;
  idempotencyKey: string;
  inviteIdentity: string;
  membershipIdentity: string;
  occurredAtMs: number;
  type: 'claim-invite';
};

export type InviteClaimSuccess = {
  groupIdentity: string;
  membershipCreated: true;
  membershipIdentity: string;
  ok: true;
  reason: 'claimed';
};

export type InviteClaimFailure = {
  membershipCreated: false;
  ok: false;
  reason: InviteClaimFailureReason;
};

export type InviteClaimResult =
  | InviteClaimSuccess
  | InviteClaimFailure;

export type InviteClaimTransition = {
  result: InviteClaimResult;
  state: InviteClaimState | null;
};

const membershipKeys = [
  'createdAtMs',
  'groupIdentity',
  'identity',
  'status',
  'userIdentity',
] as const;
const inviteKeys = [
  'claimedAtMs',
  'expiresAtMs',
  'groupIdentity',
  'identity',
  'invitedUserIdentity',
  'issuedAtMs',
  'membershipIdentity',
  'openedAtMs',
  'status',
] as const;
const successOutcomeKeys = ['kind', 'membershipIdentity'] as const;
const failureOutcomeKeys = ['kind', 'reason'] as const;
const receiptKeys = ['fingerprint', 'key', 'outcome'] as const;
const stateKeys = [
  'claimReceipts',
  'invite',
  'lastEventAtMs',
  'm4Ds04Status',
  'm4Ds05Status',
  'm5Passed',
  'memberships',
  'videoFeatureEnabled',
] as const;
const eventKeys = [
  'authenticatedUserIdentity',
  'idempotencyKey',
  'inviteIdentity',
  'membershipIdentity',
  'occurredAtMs',
  'type',
] as const;
const successResultKeys = [
  'groupIdentity',
  'membershipCreated',
  'membershipIdentity',
  'ok',
  'reason',
] as const;
const failureResultKeys = [
  'membershipCreated',
  'ok',
  'reason',
] as const;

const terminalFailureReasons = [
  'already-claimed',
  'duplicate-membership-identity',
  'duplicate-membership-relation',
  'expired',
  'invalid',
  'revoked',
] as const;
const allFailureReasons = [
  ...terminalFailureReasons,
  'idempotency-conflict',
  'invalid-event',
  'invalid-state',
  'timestamp-regression',
] as const;

export function transitionInviteClaim(
  current: unknown,
  event: unknown,
): InviteClaimTransition {
  if (!validateInviteClaimState(current)) {
    return transition(null, failure('invalid-state'));
  }
  if (!validateInviteClaimEvent(event)) {
    return transition(current, failure('invalid-event'));
  }

  const fingerprint = canonicalize(event, new Set());
  if (fingerprint === null) {
    return transition(current, failure('invalid-event'));
  }
  const existing = current.claimReceipts.find(
    (receipt) => receipt.key === event.idempotencyKey,
  );
  if (existing !== undefined) {
    return existing.fingerprint === fingerprint
      ? transition(current, resultFromOutcome(current, existing.outcome))
      : transition(current, failure('idempotency-conflict'));
  }
  if (event.occurredAtMs < current.lastEventAtMs) {
    return transition(current, failure('timestamp-regression'));
  }

  if (current.invite.status === 'claimed') {
    return recordedFailure(
      current,
      event,
      fingerprint,
      'already-claimed',
    );
  }
  if (current.invite.status === 'expired') {
    return recordedFailure(current, event, fingerprint, 'expired');
  }
  if (current.invite.status === 'revoked') {
    return recordedFailure(current, event, fingerprint, 'revoked');
  }
  if (current.invite.status === 'invalid') {
    return recordedFailure(current, event, fingerprint, 'invalid');
  }
  if (event.occurredAtMs >= current.invite.expiresAtMs) {
    return recordedFailure(
      current,
      event,
      fingerprint,
      'expired',
      {
        ...current.invite,
        status: 'expired',
      },
    );
  }
  if (
    current.invite.status !== 'opened' ||
    event.inviteIdentity !== current.invite.identity ||
    event.authenticatedUserIdentity !==
      current.invite.invitedUserIdentity
  ) {
    return recordedFailure(
      current,
      event,
      fingerprint,
      'invalid',
      {
        ...current.invite,
        status: 'invalid',
      },
    );
  }
  if (
    current.memberships.some(
      (membership) =>
        membership.identity === event.membershipIdentity,
    )
  ) {
    return recordedFailure(
      current,
      event,
      fingerprint,
      'duplicate-membership-identity',
    );
  }
  if (
    current.memberships.some(
      (membership) =>
        membership.groupIdentity === current.invite.groupIdentity &&
        membership.userIdentity === event.authenticatedUserIdentity,
    )
  ) {
    return recordedFailure(
      current,
      event,
      fingerprint,
      'duplicate-membership-relation',
    );
  }

  const membership: InviteMembership = {
    createdAtMs: event.occurredAtMs,
    groupIdentity: current.invite.groupIdentity,
    identity: event.membershipIdentity,
    status: 'active',
    userIdentity: event.authenticatedUserIdentity,
  };
  const outcome: StoredClaimOutcome = {
    kind: 'success',
    membershipIdentity: membership.identity,
  };
  const state = makeState({
    ...current,
    claimReceipts: [
      ...current.claimReceipts,
      makeReceipt(event.idempotencyKey, fingerprint, outcome),
    ],
    invite: {
      ...current.invite,
      claimedAtMs: event.occurredAtMs,
      membershipIdentity: membership.identity,
      status: 'claimed',
    },
    lastEventAtMs: event.occurredAtMs,
    memberships: [...current.memberships, membership],
  });
  return transition(state, success(state, membership.identity));
}

export function validateInviteClaimState(
  value: unknown,
): value is InviteClaimState {
  if (
    !hasExactKeys(value, stateKeys) ||
    !validateResolvedInvite(value.invite) ||
    !isTimestamp(value.lastEventAtMs) ||
    value.lastEventAtMs < value.invite.issuedAtMs ||
    value.m4Ds04Status !== 'hold-unpassed' ||
    value.m4Ds05Status !== 'not-started' ||
    value.m5Passed !== false ||
    value.videoFeatureEnabled !== false ||
    !validateMemberships(value.memberships, value.lastEventAtMs) ||
    !validateClaimReceipts(value.claimReceipts)
  ) {
    return false;
  }

  const candidate = value as unknown as InviteClaimState;
  if (!validateInviteTimeline(candidate.invite, candidate.lastEventAtMs)) {
    return false;
  }
  if (candidate.invite.status === 'claimed') {
    const claimedMembership = candidate.memberships.find(
      (membership) =>
        membership.identity ===
        candidate.invite.membershipIdentity,
    );
    if (
      claimedMembership === undefined ||
      claimedMembership.groupIdentity !==
        candidate.invite.groupIdentity ||
      claimedMembership.userIdentity !==
        candidate.invite.invitedUserIdentity
    ) {
      return false;
    }
  }

  for (const receipt of candidate.claimReceipts) {
    if (
      receipt.outcome.kind === 'success' &&
      (candidate.invite.status !== 'claimed' ||
        receipt.outcome.membershipIdentity !==
          candidate.invite.membershipIdentity)
    ) {
      return false;
    }
  }
  return true;
}

export function validateInviteClaimEvent(
  value: unknown,
): value is InviteClaimEvent {
  return (
    hasExactKeys(value, eventKeys) &&
    value.type === 'claim-invite' &&
    isOpaqueIdentity(value.authenticatedUserIdentity) &&
    isOpaqueIdentity(value.idempotencyKey) &&
    isOpaqueIdentity(value.inviteIdentity) &&
    isOpaqueIdentity(value.membershipIdentity) &&
    isTimestamp(value.occurredAtMs)
  );
}

export function validateInviteClaimResult(
  value: unknown,
): value is InviteClaimResult {
  if (hasExactKeys(value, successResultKeys)) {
    return (
      value.ok === true &&
      value.reason === 'claimed' &&
      value.membershipCreated === true &&
      isOpaqueIdentity(value.membershipIdentity) &&
      isOpaqueIdentity(value.groupIdentity)
    );
  }
  return (
    hasExactKeys(value, failureResultKeys) &&
    value.ok === false &&
    value.membershipCreated === false &&
    allFailureReasons.includes(
      value.reason as (typeof allFailureReasons)[number],
    )
  );
}

function validateResolvedInvite(
  value: unknown,
): value is ResolvedInviteIdentity {
  return (
    hasExactKeys(value, inviteKeys) &&
    isNullableTimestamp(value.claimedAtMs) &&
    isTimestamp(value.expiresAtMs) &&
    isOpaqueIdentity(value.groupIdentity) &&
    isOpaqueIdentity(value.identity) &&
    isOpaqueIdentity(value.invitedUserIdentity) &&
    isTimestamp(value.issuedAtMs) &&
    isNullableOpaqueIdentity(value.membershipIdentity) &&
    isNullableTimestamp(value.openedAtMs) &&
    [
      'issued',
      'opened',
      'claimed',
      'expired',
      'revoked',
      'invalid',
    ].includes(
      typeof value.status === 'string' ? value.status : '',
    ) &&
    value.expiresAtMs >= value.issuedAtMs
  );
}

function validateInviteTimeline(
  invite: ResolvedInviteIdentity,
  lastEventAtMs: number,
): boolean {
  const openedIsValid =
    invite.openedAtMs !== null &&
    invite.openedAtMs >= invite.issuedAtMs &&
    invite.openedAtMs <= lastEventAtMs;
  const hasNoClaim =
    invite.claimedAtMs === null &&
    invite.membershipIdentity === null;

  switch (invite.status) {
    case 'issued':
      return (
        invite.openedAtMs === null &&
        hasNoClaim &&
        lastEventAtMs < invite.expiresAtMs
      );
    case 'opened':
      return (
        openedIsValid &&
        hasNoClaim &&
        lastEventAtMs < invite.expiresAtMs
      );
    case 'claimed':
      return (
        openedIsValid &&
        invite.claimedAtMs !== null &&
        invite.claimedAtMs >= invite.openedAtMs! &&
        invite.claimedAtMs <= lastEventAtMs &&
        invite.claimedAtMs < invite.expiresAtMs &&
        invite.membershipIdentity !== null
      );
    case 'expired':
      return (
        hasNoClaim &&
        lastEventAtMs >= invite.expiresAtMs
      );
    case 'revoked':
    case 'invalid':
      return hasNoClaim;
  }
}

function validateMemberships(
  value: unknown,
  lastEventAtMs: number,
): value is readonly InviteMembership[] {
  if (!Array.isArray(value)) return false;
  const identities = new Set<string>();
  const relations = new Set<string>();
  for (const membership of value) {
    if (
      !hasExactKeys(membership, membershipKeys) ||
      !isTimestamp(membership.createdAtMs) ||
      membership.createdAtMs > lastEventAtMs ||
      !isOpaqueIdentity(membership.groupIdentity) ||
      !isOpaqueIdentity(membership.identity) ||
      membership.status !== 'active' ||
      !isOpaqueIdentity(membership.userIdentity)
    ) {
      return false;
    }
    const relation = `${membership.groupIdentity}\u0000${membership.userIdentity}`;
    if (
      identities.has(membership.identity) ||
      relations.has(relation)
    ) {
      return false;
    }
    identities.add(membership.identity);
    relations.add(relation);
  }
  return true;
}

function validateClaimReceipts(
  value: unknown,
): value is readonly ClaimReceipt[] {
  if (!Array.isArray(value)) return false;
  const keys = new Set<string>();
  for (const receipt of value) {
    if (
      !hasExactKeys(receipt, receiptKeys) ||
      typeof receipt.fingerprint !== 'string' ||
      receipt.fingerprint.length === 0 ||
      !isOpaqueIdentity(receipt.key) ||
      !validateStoredOutcome(receipt.outcome) ||
      keys.has(receipt.key)
    ) {
      return false;
    }
    keys.add(receipt.key);
  }
  return true;
}

function validateStoredOutcome(
  value: unknown,
): value is StoredClaimOutcome {
  if (hasExactKeys(value, successOutcomeKeys)) {
    return (
      value.kind === 'success' &&
      isOpaqueIdentity(value.membershipIdentity)
    );
  }
  return (
    hasExactKeys(value, failureOutcomeKeys) &&
    value.kind === 'failure' &&
    terminalFailureReasons.includes(
      value.reason as (typeof terminalFailureReasons)[number],
    )
  );
}

function recordedFailure(
  state: InviteClaimState,
  event: InviteClaimEvent,
  fingerprint: string,
  reason: Extract<
    StoredClaimOutcome,
    { kind: 'failure' }
  >['reason'],
  invite = state.invite,
): InviteClaimTransition {
  const outcome: StoredClaimOutcome = {
    kind: 'failure',
    reason,
  };
  const next = makeState({
    ...state,
    claimReceipts: [
      ...state.claimReceipts,
      makeReceipt(event.idempotencyKey, fingerprint, outcome),
    ],
    invite,
    lastEventAtMs: event.occurredAtMs,
  });
  return transition(next, failure(reason));
}

function makeReceipt(
  key: string,
  fingerprint: string,
  outcome: StoredClaimOutcome,
): ClaimReceipt {
  return {
    fingerprint,
    key,
    outcome:
      outcome.kind === 'success'
        ? {
            kind: 'success',
            membershipIdentity: outcome.membershipIdentity,
          }
        : {
            kind: 'failure',
            reason: outcome.reason,
          },
  };
}

function resultFromOutcome(
  state: InviteClaimState,
  outcome: StoredClaimOutcome,
): InviteClaimResult {
  return outcome.kind === 'success'
    ? success(state, outcome.membershipIdentity)
    : failure(outcome.reason);
}

function success(
  state: InviteClaimState,
  membershipIdentity: string,
): InviteClaimSuccess {
  return Object.freeze({
    groupIdentity: state.invite.groupIdentity,
    membershipCreated: true,
    membershipIdentity,
    ok: true,
    reason: 'claimed',
  });
}

function failure(
  reason: InviteClaimFailureReason,
): InviteClaimFailure {
  return Object.freeze({
    membershipCreated: false,
    ok: false,
    reason,
  });
}

function transition(
  state: InviteClaimState | null,
  result: InviteClaimResult,
): InviteClaimTransition {
  return Object.freeze({ result, state });
}

function makeState(value: InviteClaimState): InviteClaimState {
  return deepFreeze({
    claimReceipts: value.claimReceipts.map((receipt) =>
      makeReceipt(receipt.key, receipt.fingerprint, receipt.outcome),
    ),
    invite: { ...value.invite },
    lastEventAtMs: value.lastEventAtMs,
    m4Ds04Status: 'hold-unpassed',
    m4Ds05Status: 'not-started',
    m5Passed: false,
    memberships: value.memberships.map((membership) => ({
      ...membership,
    })),
    videoFeatureEnabled: false,
  });
}

function canonicalize(
  value: unknown,
  ancestors: Set<object>,
): string | null {
  if (value === null) return 'null';
  if (typeof value === 'string') return `s:${JSON.stringify(value)}`;
  if (typeof value === 'boolean') return value ? 'b:1' : 'b:0';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? `n:${String(value)}` : null;
  }
  if (typeof value !== 'object' || ancestors.has(value)) return null;
  ancestors.add(value);

  let result: string | null;
  if (Array.isArray(value)) {
    const items = value.map((item) => canonicalize(item, ancestors));
    result = items.some((item) => item === null)
      ? null
      : `a:[${items.join(',')}]`;
  } else if (isRecord(value)) {
    const entries: string[] = [];
    for (const key of Object.keys(value).sort()) {
      const item = canonicalize(value[key], ancestors);
      if (item === null) {
        ancestors.delete(value);
        return null;
      }
      entries.push(`${JSON.stringify(key)}:${item}`);
    }
    result = `o:{${entries.join(',')}}`;
  } else {
    result = null;
  }
  ancestors.delete(value);
  return result;
}

function isOpaqueIdentity(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(value)
  );
}

function isNullableOpaqueIdentity(
  value: unknown,
): value is string | null {
  return value === null || isOpaqueIdentity(value);
}

function isTimestamp(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= 0
  );
}

function isNullableTimestamp(
  value: unknown,
): value is number | null {
  return value === null || isTimestamp(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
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

function deepFreeze<T>(value: T): T {
  if (typeof value !== 'object' || value === null || Object.isFrozen(value)) {
    return value;
  }
  Object.freeze(value);
  for (const child of Object.values(value)) deepFreeze(child);
  return value;
}
