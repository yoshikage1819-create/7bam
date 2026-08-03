import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import {
  transitionInviteClaim,
  validateInviteClaimEvent,
  validateInviteClaimResult,
  validateInviteClaimState,
} from '../src/auth/inviteClaim.ts';

const issuedAtMs = 1_000;
const openedAtMs = 1_100;
const expiresAtMs = 2_000;

function invite(overrides = {}) {
  return {
    claimedAtMs: null,
    expiresAtMs,
    groupIdentity: 'group_alpha',
    identity: 'invite_alpha',
    invitedUserIdentity: 'user_invited',
    issuedAtMs,
    membershipIdentity: null,
    openedAtMs,
    status: 'opened',
    ...overrides,
  };
}

function membership(overrides = {}) {
  return {
    createdAtMs: 1_050,
    groupIdentity: 'group_other',
    identity: 'membership_existing',
    status: 'active',
    userIdentity: 'user_other',
    ...overrides,
  };
}

function openedState(overrides = {}) {
  return {
    claimReceipts: [],
    invite: invite(),
    lastEventAtMs: openedAtMs,
    memberships: [],
    ...overrides,
  };
}

function claimEvent(overrides = {}) {
  return {
    authenticatedUserIdentity: 'user_invited',
    idempotencyKey: 'claim_request_alpha',
    inviteIdentity: 'invite_alpha',
    membershipIdentity: 'membership_alpha',
    occurredAtMs: 1_500,
    type: 'claim-invite',
    ...overrides,
  };
}

function terminalState(status) {
  const lastEventAtMs =
    status === 'expired' ? expiresAtMs : 1_300;
  return openedState({
    invite: invite({ status }),
    lastEventAtMs,
  });
}

function usedState() {
  const claimedAtMs = 1_400;
  return openedState({
    invite: invite({
      claimedAtMs,
      membershipIdentity: 'membership_used',
      status: 'claimed',
    }),
    lastEventAtMs: claimedAtMs,
    memberships: [
      membership({
        createdAtMs: claimedAtMs,
        groupIdentity: 'group_alpha',
        identity: 'membership_used',
        userIdentity: 'user_invited',
      }),
    ],
  });
}

function assertRedactedFailure(result, reason) {
  assert.equal(result.ok, false);
  assert.equal(result.reason, reason);
  assert.equal(result.membershipCreated, false);
  assert.deepEqual(Object.keys(result).sort(), [
    'membershipCreated',
    'ok',
    'reason',
  ]);
  assert.equal('groupIdentity' in result, false);
  assert.equal('groupName' in result, false);
  assert.equal('groupContent' in result, false);
  assert.equal('membershipIdentity' in result, false);
  assert.equal('membership' in result, false);
  assert.equal(validateInviteClaimResult(result), true);
}

test('TST-001: one valid opened Invite creates one active Membership for the authenticated target', () => {
  const state = openedState();
  const event = claimEvent();
  const stateBefore = structuredClone(state);
  const eventBefore = structuredClone(event);
  const transition = transitionInviteClaim(state, event);

  assert.equal(transition.result.ok, true);
  assert.deepEqual(transition.result, {
    groupIdentity: 'group_alpha',
    membershipCreated: true,
    membershipIdentity: 'membership_alpha',
    ok: true,
    reason: 'claimed',
  });
  assert.equal(transition.state.invite.status, 'claimed');
  assert.equal(transition.state.memberships.length, 1);
  assert.deepEqual(transition.state.memberships[0], {
    createdAtMs: event.occurredAtMs,
    groupIdentity: 'group_alpha',
    identity: 'membership_alpha',
    status: 'active',
    userIdentity: 'user_invited',
  });
  assert.equal('role' in transition.state.memberships[0], false);
  assert.equal('admin' in transition.state.memberships[0], false);
  assert.equal(Object.isFrozen(transition.state), true);
  assert.equal(validateInviteClaimState(transition.state), true);
  assert.equal(validateInviteClaimEvent(event), true);
  assert.equal(validateInviteClaimResult(transition.result), true);
  assert.deepEqual(state, stateBefore);
  assert.deepEqual(event, eventBefore);
});

test('TST-002: expired, revoked, invalid, used, and identity mismatch cannot join and reveal no Group details', () => {
  for (const [state, event, reason] of [
    [
      terminalState('expired'),
      claimEvent({ occurredAtMs: 2_100 }),
      'expired',
    ],
    [terminalState('revoked'), claimEvent(), 'revoked'],
    [terminalState('invalid'), claimEvent(), 'invalid'],
    [usedState(), claimEvent(), 'already-claimed'],
    [
      openedState(),
      claimEvent({
        authenticatedUserIdentity: 'user_not_invited',
      }),
      'invalid',
    ],
  ]) {
    const transition = transitionInviteClaim(state, event);
    assertRedactedFailure(transition.result, reason);
    assert.equal(
      transition.state.memberships.length,
      state.memberships.length,
    );
    assert.equal(validateInviteClaimState(transition.state), true);
  }
});

test('TST-002: the last instant before expiry is valid and the exact deadline is expired', () => {
  const before = transitionInviteClaim(
    openedState(),
    claimEvent({ occurredAtMs: expiresAtMs - 1 }),
  );
  assert.equal(before.result.ok, true);
  assert.equal(before.state.memberships.length, 1);

  const atDeadline = transitionInviteClaim(
    openedState(),
    claimEvent({
      idempotencyKey: 'claim_at_deadline',
      occurredAtMs: expiresAtMs,
    }),
  );
  assertRedactedFailure(atDeadline.result, 'expired');
  assert.equal(atDeadline.state.invite.status, 'expired');
  assert.equal(atDeadline.state.memberships.length, 0);
});

test('TST-002: an authenticated User mismatch is redacted and idempotent without invalidating a later valid claim', () => {
  const wrongUser = claimEvent({
    authenticatedUserIdentity: 'user_wrong',
    idempotencyKey: 'claim_wrong_user',
    occurredAtMs: 1_300,
  });
  const rejected = transitionInviteClaim(openedState(), wrongUser);

  assertRedactedFailure(rejected.result, 'invalid');
  assert.equal(rejected.state.invite.status, 'opened');
  assert.equal(rejected.state.memberships.length, 0);
  assert.equal(rejected.state.claimReceipts.length, 1);

  const replay = transitionInviteClaim(
    rejected.state,
    structuredClone(wrongUser),
  );
  assert.deepEqual(replay.result, rejected.result);
  assert.strictEqual(replay.state, rejected.state);
  assert.equal(replay.state.claimReceipts.length, 1);

  const accepted = transitionInviteClaim(
    rejected.state,
    claimEvent({
      idempotencyKey: 'claim_after_wrong_user',
      occurredAtMs: 1_400,
    }),
  );
  assert.equal(accepted.result.ok, true);
  assert.equal(accepted.state.invite.status, 'claimed');
  assert.equal(accepted.state.memberships.length, 1);
  assert.equal(validateInviteClaimState(accepted.state), true);
});

test('TST-002: a wrong Invite identity leaves the opened Invite available for a later correct claim', () => {
  const wrongInvite = claimEvent({
    idempotencyKey: 'claim_wrong_invite',
    inviteIdentity: 'invite_wrong',
    occurredAtMs: 1_300,
  });
  const rejected = transitionInviteClaim(
    openedState(),
    wrongInvite,
  );

  assertRedactedFailure(rejected.result, 'invalid');
  assert.equal(rejected.state.invite.status, 'opened');
  assert.equal(rejected.state.memberships.length, 0);
  const replay = transitionInviteClaim(
    rejected.state,
    structuredClone(wrongInvite),
  );
  assert.deepEqual(replay.result, rejected.result);
  assert.strictEqual(replay.state, rejected.state);

  const accepted = transitionInviteClaim(
    rejected.state,
    claimEvent({
      idempotencyKey: 'claim_after_wrong_invite',
      occurredAtMs: 1_400,
    }),
  );
  assert.equal(accepted.result.ok, true);
  assert.equal(accepted.state.memberships.length, 1);
  assert.equal(validateInviteClaimState(accepted.state), true);
});

test('TST-003: exact replay returns the first result without adding a Membership, while changed content conflicts', () => {
  const event = claimEvent();
  const first = transitionInviteClaim(openedState(), event);
  const replay = transitionInviteClaim(
    first.state,
    structuredClone(event),
  );

  assert.deepEqual(replay.result, first.result);
  assert.strictEqual(replay.state, first.state);
  assert.equal(replay.state.memberships.length, 1);
  assert.equal(replay.state.claimReceipts.length, 1);

  const conflict = transitionInviteClaim(first.state, {
    ...event,
    membershipIdentity: 'membership_changed',
  });
  assertRedactedFailure(
    conflict.result,
    'idempotency-conflict',
  );
  assert.strictEqual(conflict.state, first.state);
  assert.equal(conflict.state.memberships.length, 1);

  const differentKey = transitionInviteClaim(
    first.state,
    claimEvent({
      idempotencyKey: 'claim_request_second',
    }),
  );
  assertRedactedFailure(
    differentKey.result,
    'already-claimed',
  );
  assert.equal(differentKey.state.memberships.length, 1);
});

test('duplicate Membership identity and duplicate Group/User relation fail closed', () => {
  const identityCollisionState = openedState({
    memberships: [
      membership({ identity: 'membership_alpha' }),
    ],
  });
  const identityCollision = transitionInviteClaim(
    identityCollisionState,
    claimEvent(),
  );
  assertRedactedFailure(
    identityCollision.result,
    'duplicate-membership-identity',
  );
  assert.equal(identityCollision.state.memberships.length, 1);

  const relationCollisionState = openedState({
    memberships: [
      membership({
        groupIdentity: 'group_alpha',
        userIdentity: 'user_invited',
      }),
    ],
  });
  const relationCollision = transitionInviteClaim(
    relationCollisionState,
    claimEvent({
      idempotencyKey: 'claim_relation_collision',
    }),
  );
  assertRedactedFailure(
    relationCollision.result,
    'duplicate-membership-relation',
  );
  assert.equal(relationCollision.state.memberships.length, 1);

  const duplicateIdentityState = openedState({
    memberships: [
      membership(),
      membership({
        groupIdentity: 'group_third',
        userIdentity: 'user_third',
      }),
    ],
  });
  assert.equal(
    validateInviteClaimState(duplicateIdentityState),
    false,
  );

  const duplicateRelationState = openedState({
    memberships: [
      membership(),
      membership({
        identity: 'membership_second',
      }),
    ],
  });
  assert.equal(
    validateInviteClaimState(duplicateRelationState),
    false,
  );
});

test('state, event, and result schemas reject missing, extra, unknown, and contradictory fields', () => {
  const validState = openedState();
  const missingState = structuredClone(validState);
  delete missingState.invite.groupIdentity;

  for (const invalidState of [
    { ...validState, extra: true },
    missingState,
    {
      ...validState,
      invite: { ...validState.invite, status: 'unknown' },
    },
  ]) {
    assert.equal(validateInviteClaimState(invalidState), false);
    assertRedactedFailure(
      transitionInviteClaim(invalidState, claimEvent()).result,
      'invalid-state',
    );
  }

  for (const invalidEvent of [
    { ...claimEvent(), extra: true },
    { ...claimEvent(), type: 'unknown' },
    {
      authenticatedUserIdentity: 'user_invited',
      idempotencyKey: 'claim_missing_identity',
      inviteIdentity: 'invite_alpha',
      occurredAtMs: 1_500,
      type: 'claim-invite',
    },
    {
      ...claimEvent(),
      email: 'private@example.invalid',
    },
    {
      ...claimEvent(),
      rawInviteToken: 'secret',
    },
  ]) {
    assert.equal(validateInviteClaimEvent(invalidEvent), false);
    assertRedactedFailure(
      transitionInviteClaim(validState, invalidEvent).result,
      'invalid-event',
    );
  }

  for (const invalidResult of [
    {
      membershipCreated: false,
      ok: false,
      reason: 'expired',
      groupIdentity: 'group_alpha',
    },
    {
      membershipCreated: false,
      ok: false,
    },
    {
      membershipCreated: true,
      ok: true,
      reason: 'claimed',
      membershipIdentity: 'membership_alpha',
    },
  ]) {
    assert.equal(validateInviteClaimResult(invalidResult), false);
  }
});

test('timestamps reject NaN, Infinity, negatives, and regression', () => {
  for (const occurredAtMs of [
    Number.NaN,
    Number.POSITIVE_INFINITY,
    -1,
  ]) {
    const result = transitionInviteClaim(
      openedState(),
      claimEvent({ occurredAtMs }),
    ).result;
    assertRedactedFailure(result, 'invalid-event');
  }

  const regression = transitionInviteClaim(
    openedState(),
    claimEvent({ occurredAtMs: openedAtMs - 1 }),
  );
  assertRedactedFailure(
    regression.result,
    'timestamp-regression',
  );
  assert.equal(regression.state.memberships.length, 0);

  for (const invalidState of [
    openedState({ lastEventAtMs: Number.NaN }),
    openedState({
      invite: invite({ expiresAtMs: Number.POSITIVE_INFINITY }),
    }),
    openedState({
      invite: invite({ issuedAtMs: -1 }),
    }),
  ]) {
    assert.equal(validateInviteClaimState(invalidState), false);
  }
});

test('revoked and invalid states reject non-null opened timestamps outside the Invite timeline', () => {
  for (const status of ['revoked', 'invalid']) {
    for (const invalidOpenedAtMs of [
      issuedAtMs - 1,
      1_301,
      expiresAtMs,
    ]) {
      const state = terminalState(status);
      assert.equal(
        validateInviteClaimState({
          ...state,
          invite: invite({
            openedAtMs: invalidOpenedAtMs,
            status,
          }),
        }),
        false,
      );
    }
  }
});

test('opaque identities and idempotency keys accept non-empty punctuation without a character allowlist', () => {
  const state = openedState({
    invite: invite({
      groupIdentity: 'group:alpha/v1',
      identity: 'invite.alpha?opaque=1',
      invitedUserIdentity: 'user+invited@example.invalid',
    }),
  });
  const event = claimEvent({
    authenticatedUserIdentity: 'user+invited@example.invalid',
    idempotencyKey: 'claim/request:alpha?retry=0',
    inviteIdentity: 'invite.alpha?opaque=1',
    membershipIdentity: 'membership#alpha@group',
  });

  assert.equal(validateInviteClaimState(state), true);
  assert.equal(validateInviteClaimEvent(event), true);
  const transition = transitionInviteClaim(state, event);
  assert.equal(transition.result.ok, true);
  assert.equal(
    transition.result.groupIdentity,
    'group:alpha/v1',
  );
  assert.equal(
    transition.result.membershipIdentity,
    'membership#alpha@group',
  );

  for (const field of [
    'authenticatedUserIdentity',
    'idempotencyKey',
    'inviteIdentity',
    'membershipIdentity',
  ]) {
    assert.equal(
      validateInviteClaimEvent({
        ...event,
        [field]: '',
      }),
      false,
    );
  }
});

test('success, failure, and replay are deterministic and never mutate inputs', () => {
  const successState = openedState();
  const successEvent = claimEvent();
  const successStateBefore = structuredClone(successState);
  const successEventBefore = structuredClone(successEvent);
  const first = transitionInviteClaim(successState, successEvent);
  const same = transitionInviteClaim(
    structuredClone(successState),
    structuredClone(successEvent),
  );
  assert.deepEqual(same, first);
  assert.deepEqual(successState, successStateBefore);
  assert.deepEqual(successEvent, successEventBefore);

  const failureState = terminalState('revoked');
  const failureEvent = claimEvent({
    idempotencyKey: 'claim_revoked_deterministic',
  });
  const failureStateBefore = structuredClone(failureState);
  const failureEventBefore = structuredClone(failureEvent);
  const failed = transitionInviteClaim(failureState, failureEvent);
  const failedAgain = transitionInviteClaim(
    structuredClone(failureState),
    structuredClone(failureEvent),
  );
  assert.deepEqual(failedAgain, failed);
  assert.deepEqual(failureState, failureStateBefore);
  assert.deepEqual(failureEvent, failureEventBefore);

  const replay = transitionInviteClaim(
    first.state,
    successEvent,
  );
  assert.deepEqual(replay.result, first.result);
  assert.strictEqual(replay.state, first.state);
});

test('source remains dependency-free and contains no external or side-effect implementation', async () => {
  const source = await readFile(
    new URL('../src/auth/inviteClaim.ts', import.meta.url),
    'utf8',
  );

  assert.doesNotMatch(source, /^\s*import\s/m);
  assert.doesNotMatch(
    source,
    /\brequire\s*\(|\bfetch\s*\(|XMLHttpRequest|WebSocket/,
  );
  assert.doesNotMatch(
    source,
    /Supabase|Email OTP|Resend|RLS|PostgreSQL|database|node:fs|FileSystem|Storage|react-native|expo-|schema migration/i,
  );
  assert.doesNotMatch(
    source,
    /\b(?:createUser|authenticate|issueInvite|insert|writeFile|readFile)\s*\(/,
  );
  assert.doesNotMatch(
    source,
    /\b(?:screen|component|render|button|route|navigation)\b/i,
  );
});
