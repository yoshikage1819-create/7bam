import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import {
  authorizeSoloResource,
  validateSoloAuthorizationRequest,
  validateSoloAuthorizationResult,
} from '../src/auth/soloAuthorization.ts';

const resourceKinds = [
  'solo-workspace',
  'solo-post',
  'solo-zine',
  'solo-asset',
];
const operations = ['read', 'create', 'update', 'remove'];
const notFound = {
  code: 'NOT_FOUND',
  decision: 'deny',
};

function workspace(overrides = {}) {
  return {
    identity: 'solo:workspace/alpha',
    lifecycleStatus: 'active',
    ownerIdentity: 'user+owner@example.invalid',
    ...overrides,
  };
}

function parentContext(overrides = {}) {
  return {
    referenceConfirmed: true,
    resolvedWorkspaceIdentity: 'solo:workspace/alpha',
    ...overrides,
  };
}

function existingResource(kind, overrides = {}) {
  const resourceIdentity =
    kind === 'solo-workspace'
      ? 'solo:workspace/alpha'
      : `${kind}:requested/alpha`;
  const base = {
    exists: true,
    kind,
    requestedIdentity: resourceIdentity,
    resolvedWorkspaceIdentity: 'solo:workspace/alpha',
    resourceIdentity,
  };
  if (kind === 'solo-asset') {
    return {
      ...base,
      privateParentContext: parentContext(),
      ...overrides,
    };
  }
  return { ...base, ...overrides };
}

function createResource(kind, overrides = {}) {
  if (kind === 'solo-workspace') {
    return {
      kind,
      ownerBindingConfirmed: true,
      proposedInitialAccessStatus: 'active',
      proposedOwnerIdentity: 'user+owner@example.invalid',
      proposedWorkspaceIdentity: 'solo:workspace/new',
      ...overrides,
    };
  }

  const base = {
    kind,
    proposedIdentity: `${kind}:proposed/alpha`,
    targetWorkspaceIdentity: 'solo:workspace/alpha',
    workspaceBinding: {
      bindingConfirmed: true,
      workspaceIdentity: 'solo:workspace/alpha',
    },
  };
  if (kind === 'solo-asset') {
    return {
      ...base,
      privateParentContext: parentContext(),
      ...overrides,
    };
  }
  return { ...base, ...overrides };
}

function request(kind = 'solo-workspace', operation = 'read', overrides = {}) {
  return {
    actorIdentity: 'user+owner@example.invalid',
    operation,
    resource:
      operation === 'create'
        ? createResource(kind)
        : existingResource(kind),
    workspace:
      operation === 'create' && kind === 'solo-workspace'
        ? null
        : workspace(),
    ...overrides,
  };
}

function assertNotFound(value) {
  assert.deepEqual(value, notFound);
  assert.deepEqual(Object.keys(value).sort(), [
    'code',
    'decision',
  ]);
  assert.equal(validateSoloAuthorizationResult(value), true);

  for (const forbidden of [
    'resource',
    'resourceKind',
    'targetIdentity',
    'soloIdentity',
    'workspaceIdentity',
    'ownerIdentity',
    'actorIdentity',
    'lifecycleStatus',
    'reason',
    'exists',
    'privateParentContext',
  ]) {
    assert.equal(forbidden in value, false);
  }
}

test('TST-033: all four resources and four operations allow only from complete owner evidence', () => {
  for (const kind of resourceKinds) {
    for (const operation of operations) {
      const input = request(kind, operation);
      assert.equal(validateSoloAuthorizationRequest(input), true);
      const result = authorizeSoloResource(input);
      assert.deepEqual(result, { decision: 'allow' });
      assert.equal(validateSoloAuthorizationResult(result), true);
    }
  }
});

test('TST-033: read, update, and remove require existing requested resource evidence', () => {
  for (const kind of resourceKinds) {
    for (const operation of ['read', 'update', 'remove']) {
      const nonexistent = request(kind, operation, {
        resource:
          kind === 'solo-asset'
            ? existingResource(kind, {
                exists: false,
                privateParentContext: null,
                resolvedWorkspaceIdentity: null,
                resourceIdentity: null,
              })
            : existingResource(kind, {
                exists: false,
                resolvedWorkspaceIdentity: null,
                resourceIdentity: null,
              }),
      });
      assert.equal(
        validateSoloAuthorizationRequest(nonexistent),
        true,
      );
      assertNotFound(authorizeSoloResource(nonexistent));
    }
  }
});

test('TST-033: create requires target Workspace binding and cannot reuse existing resource evidence', () => {
  for (const kind of ['solo-post', 'solo-zine', 'solo-asset']) {
    const unbound = request(kind, 'create', {
      resource: createResource(kind, {
        workspaceBinding: {
          bindingConfirmed: false,
          workspaceIdentity: 'solo:workspace/alpha',
        },
      }),
    });
    const wrongTarget = request(kind, 'create', {
      resource: createResource(kind, {
        targetWorkspaceIdentity: 'solo:workspace/other',
      }),
    });
    const existingReadShape = request(kind, 'create', {
      resource: existingResource(kind),
    });

    assert.equal(validateSoloAuthorizationRequest(unbound), true);
    assertNotFound(authorizeSoloResource(unbound));
    assertNotFound(authorizeSoloResource(wrongTarget));
    assert.equal(
      validateSoloAuthorizationRequest(existingReadShape),
      false,
    );
    assertNotFound(authorizeSoloResource(existingReadShape));
  }
});

test('TST-033: SoloWorkspace create requires proposed actor owner, exact active, and owner binding', () => {
  assert.deepEqual(
    authorizeSoloResource(request('solo-workspace', 'create')),
    { decision: 'allow' },
  );

  for (const resource of [
    createResource('solo-workspace', {
      proposedOwnerIdentity: 'user:other',
    }),
    createResource('solo-workspace', {
      proposedInitialAccessStatus: 'ACTIVE',
    }),
    createResource('solo-workspace', {
      ownerBindingConfirmed: false,
    }),
  ]) {
    assertNotFound(
      authorizeSoloResource(
        request('solo-workspace', 'create', { resource }),
      ),
    );
  }

  const contradictoryExistingWorkspace = request(
    'solo-workspace',
    'create',
    { workspace: workspace() },
  );
  assert.equal(
    validateSoloAuthorizationRequest(
      contradictoryExistingWorkspace,
    ),
    false,
  );
  assertNotFound(
    authorizeSoloResource(contradictoryExistingWorkspace),
  );
});

test('TST-033: unauthenticated and actor-owner mismatch return the same NOT_FOUND', () => {
  for (const input of [
    request('solo-workspace', 'read', { actorIdentity: null }),
    request('solo-post', 'create', { actorIdentity: null }),
    request('solo-zine', 'update', {
      workspace: workspace({ ownerIdentity: 'user:other' }),
    }),
    request('solo-asset', 'remove', {
      actorIdentity: 'user:other',
    }),
  ]) {
    assert.equal(validateSoloAuthorizationRequest(input), true);
    assertNotFound(authorizeSoloResource(input));
  }
});

test('TST-033: only exact active lifecycle permits access', () => {
  for (const lifecycleStatus of [
    'missing',
    'unknown',
    'inactive',
    'deleted',
    'archived',
    'ACTIVE',
    'pending',
  ]) {
    for (const operation of operations) {
      if (operation === 'create') {
        const input = request('solo-post', operation, {
          workspace: workspace({ lifecycleStatus }),
        });
        assert.equal(validateSoloAuthorizationRequest(input), true);
        assertNotFound(authorizeSoloResource(input));
      } else {
        const input = request('solo-workspace', operation, {
          workspace: workspace({ lifecycleStatus }),
        });
        assert.equal(validateSoloAuthorizationRequest(input), true);
        assertNotFound(authorizeSoloResource(input));
      }
    }
  }

  assertNotFound(
    authorizeSoloResource(
      request('solo-post', 'read', { workspace: null }),
    ),
  );
});

test('TST-033: nonexistent, object substitution, and Workspace mismatch fail closed', () => {
  const substituted = request('solo-post', 'read', {
    resource: existingResource('solo-post', {
      resourceIdentity: 'solo-post:other',
    }),
  });
  const unresolvedElsewhere = request('solo-zine', 'update', {
    resource: existingResource('solo-zine', {
      resolvedWorkspaceIdentity: 'solo:workspace/other',
    }),
  });
  const workspaceTargetMismatch = request('solo-workspace', 'remove', {
    resource: existingResource('solo-workspace', {
      requestedIdentity: 'solo:workspace/other',
      resourceIdentity: 'solo:workspace/other',
    }),
  });

  for (const input of [
    substituted,
    unresolvedElsewhere,
    workspaceTargetMismatch,
  ]) {
    assert.equal(validateSoloAuthorizationRequest(input), true);
    assertNotFound(authorizeSoloResource(input));
  }
});

test('TST-033: Solo Asset requires the requested private parent context for every operation', () => {
  for (const operation of operations) {
    for (const privateParentContext of [
      null,
      parentContext({ referenceConfirmed: false }),
      parentContext({
        resolvedWorkspaceIdentity: 'solo:workspace/other',
      }),
    ]) {
      const input = request('solo-asset', operation, {
        resource:
          operation === 'create'
            ? createResource('solo-asset', {
                privateParentContext,
              })
            : existingResource('solo-asset', {
                privateParentContext,
              }),
      });
      assert.equal(validateSoloAuthorizationRequest(input), true);
      assertNotFound(authorizeSoloResource(input));
    }
  }
});

test('TST-033: bare owner, author, object key, and alternate Workspace grant fields are rejected', () => {
  for (const extra of [
    { ownerIdentity: 'user+owner@example.invalid' },
    { authorIdentity: 'user+owner@example.invalid' },
    { objectKey: 'private/object' },
    { alternateWorkspaceIdentity: 'solo:workspace/alpha' },
    { authorized: true },
  ]) {
    for (const operation of ['read', 'create']) {
      const base =
        operation === 'create'
          ? createResource('solo-asset')
          : existingResource('solo-asset');
      const input = request('solo-asset', operation, {
        resource: { ...base, ...extra },
      });
      assert.equal(validateSoloAuthorizationRequest(input), false);
      assertNotFound(authorizeSoloResource(input));
    }
  }
});

test('TST-033: unknown kind or operation and missing, extra, or contradictory fields are rejected', () => {
  const missingActor = request();
  delete missingActor.actorIdentity;
  const missingResourceIdentity = request('solo-post', 'read');
  delete missingResourceIdentity.resource.resourceIdentity;

  const invalidInputs = [
    request('solo-unknown', 'read'),
    request('solo-post', 'publish'),
    missingActor,
    missingResourceIdentity,
    { ...request(), extra: true },
    request('solo-post', 'read', {
      workspace: { ...workspace(), role: 'owner' },
    }),
    request('solo-post', 'read', {
      workspace: {
        identity: 'solo:workspace/alpha',
        ownerIdentity: 'user+owner@example.invalid',
      },
    }),
    request('solo-post', 'read', {
      resource: existingResource('solo-post', {
        exists: false,
        resolvedWorkspaceIdentity: 'solo:workspace/alpha',
        resourceIdentity: null,
      }),
    }),
    request('solo-asset', 'read', {
      resource: existingResource('solo-asset', {
        exists: false,
        privateParentContext: parentContext(),
        resolvedWorkspaceIdentity: null,
        resourceIdentity: null,
      }),
    }),
  ];

  for (const input of invalidInputs) {
    assert.equal(validateSoloAuthorizationRequest(input), false);
    assertNotFound(authorizeSoloResource(input));
  }
});

test('TST-033: invalid and exceptional unknown inputs share exactly one NOT_FOUND', () => {
  const cyclic = {};
  cyclic.self = cyclic;
  const ownKeysProxy = new Proxy(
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

  const denied = [
    null,
    undefined,
    false,
    0,
    '',
    [],
    cyclic,
    ownKeysProxy,
    prototypeProxy,
    request('solo-post', 'read', { actorIdentity: null }),
    request('solo-asset', 'read', {
      resource: existingResource('solo-asset', {
        privateParentContext: null,
      }),
    }),
  ].map((input) => authorizeSoloResource(input));

  for (const result of denied) {
    assertNotFound(result);
    assert.deepEqual(result, denied[0]);
    assert.strictEqual(result, denied[0]);
  }
});

test('TST-033: authorization is deterministic, input preserving, and returns frozen shared results', () => {
  const allowedInput = request('solo-asset', 'update');
  const deniedInput = request('solo-post', 'remove', {
    workspace: workspace({ ownerIdentity: 'user:other' }),
  });
  const allowedBefore = structuredClone(allowedInput);
  const deniedBefore = structuredClone(deniedInput);

  const allowed = authorizeSoloResource(allowedInput);
  const allowedAgain = authorizeSoloResource(
    structuredClone(allowedInput),
  );
  const denied = authorizeSoloResource(deniedInput);
  const deniedAgain = authorizeSoloResource(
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

test('TST-033: opaque identities accept non-empty punctuation without an inferred upper bound', () => {
  const longOpaqueIdentity = `opaque:${'x'.repeat(20_000)}`;
  const input = request('solo-post', 'create', {
    actorIdentity: longOpaqueIdentity,
    resource: createResource('solo-post', {
      proposedIdentity: 'post:?opaque#identity',
      targetWorkspaceIdentity: 'workspace:?opaque#identity',
      workspaceBinding: {
        bindingConfirmed: true,
        workspaceIdentity: 'workspace:?opaque#identity',
      },
    }),
    workspace: workspace({
      identity: 'workspace:?opaque#identity',
      ownerIdentity: longOpaqueIdentity,
    }),
  });

  assert.equal(validateSoloAuthorizationRequest(input), true);
  assert.deepEqual(authorizeSoloResource(input), {
    decision: 'allow',
  });

  for (const invalid of [
    request('solo-post', 'read', { actorIdentity: '' }),
    request('solo-post', 'read', {
      workspace: workspace({ identity: '' }),
    }),
    request('solo-workspace', 'create', {
      resource: createResource('solo-workspace', {
        proposedOwnerIdentity: '',
      }),
    }),
  ]) {
    assert.equal(validateSoloAuthorizationRequest(invalid), false);
    assertNotFound(authorizeSoloResource(invalid));
  }
});

test('TST-033: result validator accepts only exact allow and NOT_FOUND schemas', () => {
  for (const result of [
    { decision: 'allow' },
    { code: 'NOT_FOUND', decision: 'deny' },
  ]) {
    assert.equal(validateSoloAuthorizationResult(result), true);
  }

  for (const result of [
    {},
    { decision: 'unknown' },
    { decision: 'allow', code: 'NOT_FOUND' },
    { code: 'OTHER', decision: 'deny' },
    { code: 'NOT_FOUND', decision: 'allow' },
    { code: 'NOT_FOUND', decision: 'deny', reason: 'hidden' },
  ]) {
    assert.equal(validateSoloAuthorizationResult(result), false);
  }

  const inaccessible = new Proxy(
    {},
    {
      ownKeys() {
        throw new Error('inaccessible result');
      },
    },
  );
  assert.equal(validateSoloAuthorizationResult(inaccessible), false);
});

test('TST-033: remove authorizes only and does not mutate resource state', () => {
  for (const kind of resourceKinds) {
    const input = request(kind, 'remove');
    const before = structuredClone(input);
    assert.deepEqual(authorizeSoloResource(input), {
      decision: 'allow',
    });
    assert.deepEqual(input, before);
    assert.equal('deleted' in input.resource, false);
    assert.equal('status' in input.resource, false);
  }
});

test('source is dependency-free and contains no Group, Invite, external, persistence, runtime, or UI implementation', async () => {
  const source = await readFile(
    new URL('../src/auth/soloAuthorization.ts', import.meta.url),
    'utf8',
  );

  assert.doesNotMatch(source, /^\s*import\s/m);
  assert.doesNotMatch(
    source,
    /privateVisibility|inviteClaim|Membership|groupIdentity|invite|idempotency|DEC-032|\bM[245]\b|\bGate\b/i,
  );
  assert.doesNotMatch(
    source,
    /\b(?:assetOwnerIdentity|authorIdentity|objectKey|alternateWorkspaceIdentity|authorized|revision|quota|daily)\b/i,
  );
  assert.doesNotMatch(
    source,
    /\brequire\s*\(|\bfetch\s*\(|XMLHttpRequest|WebSocket/,
  );
  assert.doesNotMatch(
    source,
    /Supabase|\bRLS\b|\bSQL\b|PostgreSQL|database|node:fs|FileSystem|Storage|react-native|expo-|React|Public|Video/i,
  );
  assert.doesNotMatch(
    source,
    /\b(?:insert|delete|writeFile|readFile|setItem|render|navigate)\s*\(/,
  );
  assert.doesNotMatch(
    source,
    /\b(?:screen|component|button|route|navigation|runtime)\b/i,
  );
});
