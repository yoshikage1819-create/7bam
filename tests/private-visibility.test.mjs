import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import {
  authorizePrivateVisibility,
  validatePrivateVisibilityRequest,
  validatePrivateVisibilityResult,
} from '../src/auth/privateVisibility.ts';

const resourceKinds = [
  'group',
  'group-post',
  'private-zine',
  'private-asset',
];
const notFound = {
  code: 'NOT_FOUND',
  decision: 'deny',
};

function membership(overrides = {}) {
  return {
    groupIdentity: 'group:alpha/v1',
    status: 'active',
    userIdentity: 'user+member@example.invalid',
    ...overrides,
  };
}

function resource(kind, overrides = {}) {
  return {
    exists: true,
    groupIdentity: 'group:alpha/v1',
    identityMatched: true,
    kind,
    privateParentReferenceConfirmed:
      kind === 'private-asset' ? true : null,
    ...overrides,
  };
}

function request(kind = 'group', overrides = {}) {
  return {
    actorIdentity: 'user+member@example.invalid',
    membership: membership(),
    resource: resource(kind),
    ...overrides,
  };
}

function assertNotFound(value) {
  assert.deepEqual(value, notFound);
  assert.deepEqual(Object.keys(value).sort(), [
    'code',
    'decision',
  ]);
  assert.equal(validatePrivateVisibilityResult(value), true);

  for (const forbidden of [
    'groupName',
    'resource',
    'resourceKind',
    'targetIdentity',
    'groupIdentity',
    'membershipStatus',
    'reason',
    'exists',
  ]) {
    assert.equal(forbidden in value, false);
  }
}

test('TST-004: all four Private resource kinds allow only from complete authoritative evidence', () => {
  for (const kind of resourceKinds) {
    const input = request(kind);
    assert.equal(validatePrivateVisibilityRequest(input), true);
    assert.deepEqual(authorizePrivateVisibility(input), {
      decision: 'allow',
    });
    assert.equal(
      validatePrivateVisibilityResult(
        authorizePrivateVisibility(input),
      ),
      true,
    );
  }
});

test('TST-004: unauthenticated and missing Membership evidence return the same NOT_FOUND', () => {
  for (const input of [
    request('group', { actorIdentity: null }),
    request('group-post', { membership: null }),
  ]) {
    assert.equal(validatePrivateVisibilityRequest(input), true);
    assertNotFound(authorizePrivateVisibility(input));
  }
});

test('TST-004: Membership User mismatch and another Group active Membership are denied', () => {
  for (const input of [
    request('private-zine', {
      membership: membership({ userIdentity: 'user:other' }),
    }),
    request('group-post', {
      membership: membership({ groupIdentity: 'group:other' }),
    }),
  ]) {
    assertNotFound(authorizePrivateVisibility(input));
  }
});

test('TST-004: only the exact active Membership status permits read', () => {
  for (const status of [
    'inactive',
    'unknown',
    'revoked',
    'ACTIVE',
    'pending',
  ]) {
    const input = request('group', {
      membership: membership({ status }),
    });
    assert.equal(validatePrivateVisibilityRequest(input), true);
    assertNotFound(authorizePrivateVisibility(input));
  }
});

test('TST-004: nonexistent, substituted, unresolved, and mismatched Group evidence fail closed', () => {
  const missingGroup = request('group-post');
  delete missingGroup.resource.groupIdentity;

  for (const input of [
    request('group', {
      resource: resource('group', {
        exists: false,
        groupIdentity: null,
        identityMatched: false,
      }),
    }),
    request('private-zine', {
      resource: resource('private-zine', {
        identityMatched: false,
      }),
    }),
    missingGroup,
    request('group-post', {
      resource: resource('group-post', {
        groupIdentity: 'group:other',
      }),
    }),
  ]) {
    assertNotFound(authorizePrivateVisibility(input));
  }
});

test('TST-004: Private Asset requires the requested private parent reference path', () => {
  const input = request('private-asset', {
    resource: resource('private-asset', {
      privateParentReferenceConfirmed: false,
    }),
  });

  assert.equal(validatePrivateVisibilityRequest(input), true);
  assertNotFound(authorizePrivateVisibility(input));
});

test('non-Asset kinds reject Asset parent evidence and nonexistent evidence rejects contradictions', () => {
  for (const kind of ['group', 'group-post', 'private-zine']) {
    const input = request(kind, {
      resource: resource(kind, {
        privateParentReferenceConfirmed: true,
      }),
    });
    assert.equal(validatePrivateVisibilityRequest(input), false);
    assertNotFound(authorizePrivateVisibility(input));
  }

  for (const resourceEvidence of [
    resource('group', {
      exists: false,
      groupIdentity: null,
      identityMatched: true,
    }),
    resource('private-asset', {
      exists: false,
      groupIdentity: null,
      identityMatched: false,
      privateParentReferenceConfirmed: true,
    }),
    resource('private-zine', {
      exists: false,
      groupIdentity: 'group:alpha/v1',
      identityMatched: false,
    }),
  ]) {
    const input = request(resourceEvidence.kind, {
      resource: resourceEvidence,
    });
    assert.equal(validatePrivateVisibilityRequest(input), false);
    assertNotFound(authorizePrivateVisibility(input));
  }
});

test('request and result schemas reject missing, extra, unknown, and contradictory fields', () => {
  const missing = request();
  delete missing.actorIdentity;

  for (const input of [
    missing,
    { ...request(), extra: true },
    request('group', {
      membership: { ...membership(), role: 'admin' },
    }),
    request('group', {
      resource: { ...resource('group'), unknown: true },
    }),
    request('group', {
      resource: resource('group', { groupIdentity: null }),
    }),
    request('group', { actorIdentity: '' }),
    request('group', {
      membership: membership({ status: '' }),
    }),
  ]) {
    assert.equal(validatePrivateVisibilityRequest(input), false);
    assertNotFound(authorizePrivateVisibility(input));
  }

  for (const result of [
    {},
    { decision: 'unknown' },
    { code: 'NOT_FOUND', decision: 'allow' },
    { code: 'OTHER', decision: 'deny' },
    { decision: 'allow', resource: {} },
    { code: 'NOT_FOUND', decision: 'deny', reason: 'hidden' },
  ]) {
    assert.equal(validatePrivateVisibilityResult(result), false);
  }
});

test('Public kinds, derivative flags, and bare Asset grant paths are rejected as unknown schema', () => {
  for (const input of [
    request('public-resource'),
    request('public-derivative'),
    {
      ...request(),
      publicDerivative: false,
    },
    request('private-asset', {
      resource: {
        ...resource('private-asset'),
        ownerIdentity: 'user:owner',
      },
    }),
    request('private-asset', {
      resource: {
        ...resource('private-asset'),
        objectKey: 'private/object',
      },
    }),
    request('private-asset', {
      resource: {
        ...resource('private-asset'),
        alternateGroupIdentity: 'group:other',
      },
    }),
  ]) {
    assert.equal(validatePrivateVisibilityRequest(input), false);
    assertNotFound(authorizePrivateVisibility(input));
  }
});

test('all invalid inputs and denied evidence deep-equal one metadata-free NOT_FOUND', () => {
  const cyclic = {};
  cyclic.actorIdentity = cyclic;
  const inaccessible = new Proxy(
    {},
    {
      ownKeys() {
        throw new Error('inaccessible evidence');
      },
    },
  );

  const denied = [
    null,
    undefined,
    false,
    0,
    '',
    [],
    cyclic,
    inaccessible,
    request('group', { actorIdentity: null }),
    request('group', { membership: null }),
    request('group', {
      membership: membership({ status: 'inactive' }),
    }),
    request('group', {
      resource: resource('group', { identityMatched: false }),
    }),
    request('private-asset', {
      resource: resource('private-asset', {
        privateParentReferenceConfirmed: false,
      }),
    }),
  ].map((input) => authorizePrivateVisibility(input));

  for (const result of denied) {
    assertNotFound(result);
    assert.deepEqual(result, denied[0]);
  }
});

test('success and failure are deterministic and never mutate input evidence', () => {
  const allowedInput = request('private-asset');
  const deniedInput = request('group-post', {
    membership: membership({ groupIdentity: 'group:other' }),
  });
  const allowedBefore = structuredClone(allowedInput);
  const deniedBefore = structuredClone(deniedInput);

  const allowed = authorizePrivateVisibility(allowedInput);
  const allowedAgain = authorizePrivateVisibility(
    structuredClone(allowedInput),
  );
  const denied = authorizePrivateVisibility(deniedInput);
  const deniedAgain = authorizePrivateVisibility(
    structuredClone(deniedInput),
  );

  assert.deepEqual(allowedAgain, allowed);
  assert.deepEqual(deniedAgain, denied);
  assert.strictEqual(allowedAgain, allowed);
  assert.strictEqual(deniedAgain, denied);
  assert.deepEqual(allowedInput, allowedBefore);
  assert.deepEqual(deniedInput, deniedBefore);
  assert.equal(Object.isFrozen(allowed), true);
  assert.equal(Object.isFrozen(denied), true);
});

test('source is dependency-free and contains no external, persistence, Public, UI, or runtime implementation', async () => {
  const source = await readFile(
    new URL('../src/auth/privateVisibility.ts', import.meta.url),
    'utf8',
  );

  assert.doesNotMatch(source, /^\s*import\s/m);
  assert.doesNotMatch(source, /inviteClaim/);
  assert.doesNotMatch(
    source,
    /\brequire\s*\(|\bfetch\s*\(|XMLHttpRequest|WebSocket/,
  );
  assert.doesNotMatch(
    source,
    /Supabase|RLS|\bSQL\b|PostgreSQL|database|node:fs|FileSystem|Storage|react-native|expo-|React|Public derivative/i,
  );
  assert.doesNotMatch(
    source,
    /\b(?:insert|update|delete|writeFile|readFile|setItem|render|navigate)\s*\(/,
  );
});
