import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import {
  authorizeInviteCreation,
  validateInviteCreationAuthorizationRequest,
  validateInviteCreationAuthorizationResult,
} from '../src/auth/inviteCreationAuthorization.ts';

const notFound = {
  code: 'NOT_FOUND',
  decision: 'deny',
};

function group(overrides = {}) {
  return {
    exists: true,
    identity: 'group:alpha/v1',
    lifecycleStatus: 'active',
    ...overrides,
  };
}

function membership(overrides = {}) {
  return {
    groupIdentity: 'group:alpha/v1',
    status: 'active',
    userIdentity: 'user+member@example.invalid',
    ...overrides,
  };
}

function request(overrides = {}) {
  return {
    actorIdentity: 'user+member@example.invalid',
    group: group(),
    memberships: [membership()],
    requestedGroupIdentity: 'group:alpha/v1',
    ...overrides,
  };
}

function assertNotFound(value) {
  assert.deepEqual(value, notFound);
  assert.deepEqual(Object.keys(value).sort(), [
    'code',
    'decision',
  ]);
  assert.equal(
    validateInviteCreationAuthorizationResult(value),
    true,
  );

  for (const forbidden of [
    'groupName',
    'groupIdentity',
    'actorIdentity',
    'membershipStatus',
    'memberships',
    'reason',
    'exists',
  ]) {
    assert.equal(forbidden in value, false);
  }
}

test('TST-058: different active Members have the same Invite creation authorization', () => {
  for (const actorIdentity of [
    'user:member-one',
    'user:member-two',
    'platform-admin:member-three',
  ]) {
    const input = request({
      actorIdentity,
      memberships: [membership({ userIdentity: actorIdentity })],
    });

    assert.equal(
      validateInviteCreationAuthorizationRequest(input),
      true,
    );
    const result = authorizeInviteCreation(input);
    assert.deepEqual(result, { decision: 'allow' });
    assert.equal(
      validateInviteCreationAuthorizationResult(result),
      true,
    );
    assert.equal('role' in input, false);
    assert.equal('creator' in input, false);
  }
});

test('TST-058: the negative actor matrix shares one NOT_FOUND', () => {
  const denied = [
    request({ actorIdentity: null }),
    request({ memberships: [] }),
    request({
      memberships: [
        membership({ groupIdentity: 'group:other' }),
      ],
    }),
    ...['inactive', 'revoked', 'unknown'].map((status) =>
      request({ memberships: [membership({ status })] }),
    ),
    request({
      actorIdentity: 'user:group-creator',
      memberships: [],
    }),
    request({
      actorIdentity: 'platform-admin:without-membership',
      memberships: [],
    }),
  ].map((input) => authorizeInviteCreation(input));

  for (const result of denied) {
    assertNotFound(result);
    assert.strictEqual(result, denied[0]);
  }
});

test('TST-058: nonexistent, mismatched, and non-active Group evidence fails closed', () => {
  const inputs = [
    request({
      group: group({
        exists: false,
        identity: null,
        lifecycleStatus: null,
      }),
    }),
    request({ group: group({ identity: 'group:other' }) }),
    ...[
      'missing',
      'unknown',
      'inactive',
      'deleted',
      'archived',
      'ACTIVE',
    ].map((lifecycleStatus) =>
      request({ group: group({ lifecycleStatus }) }),
    ),
  ];

  for (const input of inputs) {
    assert.equal(
      validateInviteCreationAuthorizationRequest(input),
      true,
    );
    assertNotFound(authorizeInviteCreation(input));
  }

  for (const contradictoryGroup of [
    group({
      exists: false,
      identity: 'group:alpha/v1',
      lifecycleStatus: null,
    }),
    group({
      exists: false,
      identity: null,
      lifecycleStatus: 'active',
    }),
    group({
      exists: false,
      identity: 'group:alpha/v1',
      lifecycleStatus: 'active',
    }),
  ]) {
    const input = request({ group: contradictoryGroup });
    assert.equal(
      validateInviteCreationAuthorizationRequest(input),
      false,
    );
    assertNotFound(authorizeInviteCreation(input));
  }
});

test('TST-058: Membership count, relation, and exact active status fail closed', () => {
  const duplicate = membership();
  const inputs = [
    request({ memberships: [] }),
    request({
      memberships: [
        duplicate,
        structuredClone(duplicate),
      ],
    }),
    request({
      memberships: [
        membership(),
        membership({
          groupIdentity: 'group:other',
          status: 'inactive',
        }),
      ],
    }),
    request({
      memberships: [
        membership({ userIdentity: 'user:other' }),
      ],
    }),
    request({
      memberships: [
        membership({ groupIdentity: 'group:other' }),
      ],
    }),
    ...[
      'inactive',
      'unknown',
      'revoked',
      'pending',
      'ACTIVE',
      'deleted',
    ].map((status) =>
      request({ memberships: [membership({ status })] }),
    ),
  ];

  for (const input of inputs) {
    assert.equal(
      validateInviteCreationAuthorizationRequest(input),
      true,
    );
    assertNotFound(authorizeInviteCreation(input));
  }
});

test('request schema rejects missing, extra, unknown, and wrong-type fields', () => {
  const missingActor = request();
  delete missingActor.actorIdentity;
  const missingRequestedGroup = request();
  delete missingRequestedGroup.requestedGroupIdentity;

  for (const input of [
    missingActor,
    missingRequestedGroup,
    { ...request(), extra: true },
    { ...request(), actorIdentity: 42 },
    { ...request(), requestedGroupIdentity: 42 },
    { ...request(), memberships: null },
    { ...request(), memberships: {} },
    null,
    undefined,
    false,
    0,
    '',
    [],
  ]) {
    assert.equal(
      validateInviteCreationAuthorizationRequest(input),
      false,
    );
    assertNotFound(authorizeInviteCreation(input));
  }
});

test('Group and Membership schemas reject missing, extra, unknown, and wrong-type fields', () => {
  const missingGroupField = group();
  delete missingGroupField.lifecycleStatus;
  const missingMembershipField = membership();
  delete missingMembershipField.status;

  const invalidInputs = [
    request({ group: missingGroupField }),
    request({ group: { ...group(), extra: true } }),
    request({ group: { ...group(), unknown: 'value' } }),
    request({ group: group({ exists: 'true' }) }),
    request({ group: group({ identity: 42 }) }),
    request({ group: group({ lifecycleStatus: false }) }),
    request({ memberships: [missingMembershipField] }),
    request({
      memberships: [{ ...membership(), extra: true }],
    }),
    request({
      memberships: [{ ...membership(), unknown: 'value' }],
    }),
    request({
      memberships: [membership({ userIdentity: 42 })],
    }),
    request({
      memberships: [membership({ groupIdentity: false })],
    }),
    request({ memberships: [membership({ status: 42 })] }),
  ];

  for (const input of invalidInputs) {
    assert.equal(
      validateInviteCreationAuthorizationRequest(input),
      false,
    );
    assertNotFound(authorizeInviteCreation(input));
  }
});

test('Role and Invite issuance fields are rejected instead of becoming authorization evidence', () => {
  const requestExtras = [
    { role: 'group-admin' },
    { creator: true },
    { platformRole: 'Platform Admin' },
    { researcher: true },
    { token: 'secret' },
    { recipient: 'someone' },
    { email: 'private@example.invalid' },
    { idempotencyKey: 'request:one' },
    { auditEvent: {} },
    { rateLimit: 10 },
    { timeoutMs: 1_000 },
    { inviteIdentity: 'invite:one' },
    { inviteRecord: {} },
  ];

  for (const extra of requestExtras) {
    const input = { ...request(), ...extra };
    assert.equal(
      validateInviteCreationAuthorizationRequest(input),
      false,
    );
    assertNotFound(authorizeInviteCreation(input));
  }

  for (const input of [
    request({ group: { ...group(), creatorIdentity: 'user:one' } }),
    request({
      memberships: [
        { ...membership(), role: 'group-admin' },
      ],
    }),
  ]) {
    assert.equal(
      validateInviteCreationAuthorizationRequest(input),
      false,
    );
    assertNotFound(authorizeInviteCreation(input));
  }
});

test('all denial paths return the same metadata-free NOT_FOUND', () => {
  const cyclic = {};
  cyclic.self = cyclic;
  const denied = [
    null,
    cyclic,
    request({ actorIdentity: null }),
    request({ memberships: [] }),
    request({ group: group({ lifecycleStatus: 'inactive' }) }),
    request({
      memberships: [
        membership({ userIdentity: 'user:private' }),
      ],
    }),
    { ...request(), reason: 'private' },
  ].map((input) => authorizeInviteCreation(input));

  for (const result of denied) {
    assertNotFound(result);
    assert.deepEqual(result, denied[0]);
    assert.strictEqual(result, denied[0]);
  }
});

test('authorization and validators fail closed on property access exceptions', () => {
  const topLevelProxy = new Proxy(
    {},
    {
      ownKeys() {
        throw new Error('inaccessible keys');
      },
    },
  );
  const prototypeProxy = new Proxy(
    {},
    {
      getPrototypeOf() {
        throw new Error('inaccessible prototype');
      },
    },
  );
  const nestedGroupProxy = new Proxy(group(), {
    get(target, property, receiver) {
      if (property === 'lifecycleStatus') {
        throw new Error('inaccessible lifecycle');
      }
      return Reflect.get(target, property, receiver);
    },
  });
  const membershipProxy = new Proxy(membership(), {
    get(target, property, receiver) {
      if (property === 'status') {
        throw new Error('inaccessible membership');
      }
      return Reflect.get(target, property, receiver);
    },
  });

  for (const input of [
    topLevelProxy,
    prototypeProxy,
    request({ group: nestedGroupProxy }),
    request({ memberships: [membershipProxy] }),
  ]) {
    assert.doesNotThrow(() => authorizeInviteCreation(input));
    assertNotFound(authorizeInviteCreation(input));
    assert.equal(
      validateInviteCreationAuthorizationRequest(input),
      false,
    );
  }

  assert.equal(
    validateInviteCreationAuthorizationResult(topLevelProxy),
    false,
  );
});

test('authorization is deterministic, input preserving, and returns frozen shared results', () => {
  const allowedInput = request();
  const deniedInput = request({
    memberships: [membership({ status: 'inactive' })],
  });
  const allowedBefore = structuredClone(allowedInput);
  const deniedBefore = structuredClone(deniedInput);

  const allowed = authorizeInviteCreation(allowedInput);
  const allowedAgain = authorizeInviteCreation(
    structuredClone(allowedInput),
  );
  const denied = authorizeInviteCreation(deniedInput);
  const deniedAgain = authorizeInviteCreation(
    structuredClone(deniedInput),
  );

  assert.deepEqual(allowed, allowedAgain);
  assert.deepEqual(denied, deniedAgain);
  assert.strictEqual(allowed, allowedAgain);
  assert.strictEqual(denied, deniedAgain);
  assert.deepEqual(allowedInput, allowedBefore);
  assert.deepEqual(deniedInput, deniedBefore);
  assert.equal(Object.isFrozen(allowed), true);
  assert.equal(Object.isFrozen(denied), true);
  assert.throws(() => {
    allowed.decision = 'deny';
  }, TypeError);
  assert.throws(() => {
    denied.reason = 'private';
  }, TypeError);
});

test('opaque identities accept punctuation and long values without trimming or an inferred cap', () => {
  const longIdentity = `actor:${'x'.repeat(20_000)}`;
  const groupIdentity = 'group:/?#[]@!$&\'()*+,;=:opaque';
  const input = request({
    actorIdentity: longIdentity,
    group: group({ identity: groupIdentity }),
    memberships: [
      membership({
        groupIdentity,
        userIdentity: longIdentity,
      }),
    ],
    requestedGroupIdentity: groupIdentity,
  });

  assert.equal(
    validateInviteCreationAuthorizationRequest(input),
    true,
  );
  assert.deepEqual(authorizeInviteCreation(input), {
    decision: 'allow',
  });

  for (const invalid of [
    request({ actorIdentity: '' }),
    request({ requestedGroupIdentity: '' }),
    request({ group: group({ identity: '' }) }),
    request({
      memberships: [membership({ userIdentity: '' })],
    }),
    request({
      memberships: [membership({ groupIdentity: '' })],
    }),
    request({ memberships: [membership({ status: '' })] }),
  ]) {
    assert.equal(
      validateInviteCreationAuthorizationRequest(invalid),
      false,
    );
    assertNotFound(authorizeInviteCreation(invalid));
  }

  const whitespaceIdentity = '  ';
  const whitespaceInput = request({
    actorIdentity: whitespaceIdentity,
    group: group({ identity: whitespaceIdentity }),
    memberships: [
      membership({
        groupIdentity: whitespaceIdentity,
        userIdentity: whitespaceIdentity,
      }),
    ],
    requestedGroupIdentity: whitespaceIdentity,
  });
  assert.equal(
    validateInviteCreationAuthorizationRequest(whitespaceInput),
    true,
  );
  assert.deepEqual(authorizeInviteCreation(whitespaceInput), {
    decision: 'allow',
  });
});

test('result validator accepts only exact allow and NOT_FOUND schemas', () => {
  for (const result of [
    { decision: 'allow' },
    { code: 'NOT_FOUND', decision: 'deny' },
  ]) {
    assert.equal(
      validateInviteCreationAuthorizationResult(result),
      true,
    );
  }

  for (const result of [
    {},
    { decision: 'unknown' },
    { decision: 'allow', code: 'NOT_FOUND' },
    { code: 'OTHER', decision: 'deny' },
    { code: 'NOT_FOUND', decision: 'allow' },
    { code: 404, decision: 'deny' },
    { code: 'NOT_FOUND', decision: 42 },
    { code: 'NOT_FOUND', decision: 'deny', reason: 'hidden' },
    { decision: 'allow', groupIdentity: 'group:private' },
  ]) {
    assert.equal(
      validateInviteCreationAuthorizationResult(result),
      false,
    );
  }
});

test('source is dependency-free authorization only with no external or Invite creation behavior', async () => {
  const source = await readFile(
    new URL(
      '../src/auth/inviteCreationAuthorization.ts',
      import.meta.url,
    ),
    'utf8',
  );

  assert.doesNotMatch(source, /^\s*import\s/m);
  assert.doesNotMatch(
    source,
    /privateVisibility|soloAuthorization|inviteClaim/,
  );
  assert.doesNotMatch(
    source,
    /\brequire\s*\(|\bfetch\s*\(|XMLHttpRequest|WebSocket/,
  );
  assert.doesNotMatch(
    source,
    /Supabase|\bRLS\b|\bSQL\b|PostgreSQL|database|node:fs|FileSystem|Storage|react-native|expo-|Resend/i,
  );
  assert.doesNotMatch(
    source,
    /\b(?:Date|setTimeout|setInterval|queueMicrotask|randomUUID)\b|Math\.random|crypto|process\.env|Deno\.env|Bun\.env/,
  );
  assert.doesNotMatch(
    source,
    /\b(?:issueInvite|createInvite|createMembership|claimInvite|sendEmail|insert|update|delete|writeFile|readFile)\s*\(/i,
  );
  assert.doesNotMatch(
    source,
    /\b(?:token|recipient|email|expiry|expiresAt|idempotency|audit|rateLimit|timeout)\b/i,
  );
  assert.doesNotMatch(
    source,
    /\b(?:role|creator|admin|researcher|receipt|transition|server|runtime)\b/i,
  );
});
