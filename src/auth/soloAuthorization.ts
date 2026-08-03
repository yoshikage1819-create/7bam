export type SoloResourceKind =
  | 'solo-workspace'
  | 'solo-post'
  | 'solo-zine'
  | 'solo-asset';

export type SoloAuthorizationOperation =
  | 'read'
  | 'create'
  | 'update'
  | 'remove';

export type SoloWorkspaceEvidence = {
  identity: string;
  lifecycleStatus: string;
  ownerIdentity: string;
};

export type SoloPrivateParentContext = {
  referenceConfirmed: boolean;
  resolvedWorkspaceIdentity: string;
};

export type ExistingSoloResourceEvidence = {
  exists: boolean;
  kind: Exclude<SoloResourceKind, 'solo-asset'>;
  requestedIdentity: string;
  resolvedWorkspaceIdentity: string | null;
  resourceIdentity: string | null;
};

export type ExistingSoloAssetEvidence = {
  exists: boolean;
  kind: 'solo-asset';
  privateParentContext: SoloPrivateParentContext | null;
  requestedIdentity: string;
  resolvedWorkspaceIdentity: string | null;
  resourceIdentity: string | null;
};

export type SoloResourceWorkspaceBinding = {
  bindingConfirmed: boolean;
  workspaceIdentity: string;
};

export type CreateSoloRelatedResourceEvidence = {
  kind: 'solo-post' | 'solo-zine';
  proposedIdentity: string;
  targetWorkspaceIdentity: string;
  workspaceBinding: SoloResourceWorkspaceBinding;
};

export type CreateSoloAssetEvidence = {
  kind: 'solo-asset';
  privateParentContext: SoloPrivateParentContext | null;
  proposedIdentity: string;
  targetWorkspaceIdentity: string;
  workspaceBinding: SoloResourceWorkspaceBinding;
};

export type CreateSoloWorkspaceEvidence = {
  kind: 'solo-workspace';
  ownerBindingConfirmed: boolean;
  proposedInitialAccessStatus: string;
  proposedOwnerIdentity: string;
  proposedWorkspaceIdentity: string;
};

export type SoloAuthorizationResourceEvidence =
  | ExistingSoloResourceEvidence
  | ExistingSoloAssetEvidence
  | CreateSoloRelatedResourceEvidence
  | CreateSoloAssetEvidence
  | CreateSoloWorkspaceEvidence;

export type SoloAuthorizationRequest =
  | {
      actorIdentity: string | null;
      operation: 'create';
      resource:
        | CreateSoloRelatedResourceEvidence
        | CreateSoloAssetEvidence
        | CreateSoloWorkspaceEvidence;
      workspace: SoloWorkspaceEvidence | null;
    }
  | {
      actorIdentity: string | null;
      operation: Exclude<SoloAuthorizationOperation, 'create'>;
      resource:
        | ExistingSoloResourceEvidence
        | ExistingSoloAssetEvidence;
      workspace: SoloWorkspaceEvidence | null;
    };

export type SoloAuthorizationAllow = {
  decision: 'allow';
};

export type SoloAuthorizationNotFound = {
  code: 'NOT_FOUND';
  decision: 'deny';
};

export type SoloAuthorizationResult =
  | SoloAuthorizationAllow
  | SoloAuthorizationNotFound;

const requestKeys = [
  'actorIdentity',
  'operation',
  'resource',
  'workspace',
] as const;
const workspaceKeys = [
  'identity',
  'lifecycleStatus',
  'ownerIdentity',
] as const;
const existingResourceKeys = [
  'exists',
  'kind',
  'requestedIdentity',
  'resolvedWorkspaceIdentity',
  'resourceIdentity',
] as const;
const existingAssetKeys = [
  'exists',
  'kind',
  'privateParentContext',
  'requestedIdentity',
  'resolvedWorkspaceIdentity',
  'resourceIdentity',
] as const;
const parentContextKeys = [
  'referenceConfirmed',
  'resolvedWorkspaceIdentity',
] as const;
const workspaceBindingKeys = [
  'bindingConfirmed',
  'workspaceIdentity',
] as const;
const createRelatedKeys = [
  'kind',
  'proposedIdentity',
  'targetWorkspaceIdentity',
  'workspaceBinding',
] as const;
const createAssetKeys = [
  'kind',
  'privateParentContext',
  'proposedIdentity',
  'targetWorkspaceIdentity',
  'workspaceBinding',
] as const;
const createWorkspaceKeys = [
  'kind',
  'ownerBindingConfirmed',
  'proposedInitialAccessStatus',
  'proposedOwnerIdentity',
  'proposedWorkspaceIdentity',
] as const;
const allowKeys = ['decision'] as const;
const notFoundKeys = ['code', 'decision'] as const;
const resourceKinds = [
  'solo-workspace',
  'solo-post',
  'solo-zine',
  'solo-asset',
] as const;
const operations = [
  'read',
  'create',
  'update',
  'remove',
] as const;

const allowResult: SoloAuthorizationAllow = Object.freeze({
  decision: 'allow',
});
const notFoundResult: SoloAuthorizationNotFound = Object.freeze({
  code: 'NOT_FOUND',
  decision: 'deny',
});

export function authorizeSoloResource(
  value: unknown,
): SoloAuthorizationResult {
  try {
    if (!validateSoloAuthorizationRequest(value)) {
      return notFoundResult;
    }

    if (value.operation === 'create') {
      return authorizeCreate(value);
    }
    return authorizeExisting(value);
  } catch {
    return notFoundResult;
  }
}

export function validateSoloAuthorizationRequest(
  value: unknown,
): value is SoloAuthorizationRequest {
  try {
    if (
      !hasExactKeys(value, requestKeys) ||
      !isNullableOpaqueIdentity(value.actorIdentity) ||
      !operations.includes(
        value.operation as (typeof operations)[number],
      ) ||
      !validateWorkspaceEvidence(value.workspace)
    ) {
      return false;
    }

    if (value.operation === 'create') {
      if (!validateCreateResourceEvidence(value.resource)) {
        return false;
      }
      return value.resource.kind === 'solo-workspace'
        ? value.workspace === null
        : true;
    }

    return validateExistingResourceEvidence(value.resource);
  } catch {
    return false;
  }
}

export function validateSoloAuthorizationResult(
  value: unknown,
): value is SoloAuthorizationResult {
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

function authorizeCreate(
  request: Extract<
    SoloAuthorizationRequest,
    { operation: 'create' }
  >,
): SoloAuthorizationResult {
  const { actorIdentity, resource, workspace } = request;
  if (resource.kind === 'solo-workspace') {
    return actorIdentity !== null &&
      workspace === null &&
      resource.proposedOwnerIdentity === actorIdentity &&
      resource.proposedInitialAccessStatus === 'active' &&
      resource.ownerBindingConfirmed
      ? allowResult
      : notFoundResult;
  }

  if (
    !ownerCanAccessWorkspace(actorIdentity, workspace) ||
    workspace === null ||
    resource.targetWorkspaceIdentity !== workspace.identity ||
    !resource.workspaceBinding.bindingConfirmed ||
    resource.workspaceBinding.workspaceIdentity !== workspace.identity
  ) {
    return notFoundResult;
  }

  if (
    resource.kind === 'solo-asset' &&
    !isConfirmedParentForWorkspace(
      resource.privateParentContext,
      workspace.identity,
    )
  ) {
    return notFoundResult;
  }

  return allowResult;
}

function authorizeExisting(
  request: Exclude<
    SoloAuthorizationRequest,
    { operation: 'create' }
  >,
): SoloAuthorizationResult {
  const { actorIdentity, resource, workspace } = request;
  if (
    !ownerCanAccessWorkspace(actorIdentity, workspace) ||
    workspace === null ||
    !('exists' in resource) ||
    !resource.exists ||
    resource.resourceIdentity !== resource.requestedIdentity ||
    resource.resolvedWorkspaceIdentity !== workspace.identity
  ) {
    return notFoundResult;
  }

  if (
    resource.kind === 'solo-workspace' &&
    resource.resourceIdentity !== workspace.identity
  ) {
    return notFoundResult;
  }

  if (
    resource.kind === 'solo-asset' &&
    !isConfirmedParentForWorkspace(
      resource.privateParentContext,
      workspace.identity,
    )
  ) {
    return notFoundResult;
  }

  return allowResult;
}

function ownerCanAccessWorkspace(
  actorIdentity: string | null,
  workspace: SoloWorkspaceEvidence | null,
): boolean {
  return (
    actorIdentity !== null &&
    workspace !== null &&
    workspace.ownerIdentity === actorIdentity &&
    workspace.lifecycleStatus === 'active'
  );
}

function isConfirmedParentForWorkspace(
  context: SoloPrivateParentContext | null,
  workspaceIdentity: string,
): boolean {
  return (
    context !== null &&
    context.referenceConfirmed &&
    context.resolvedWorkspaceIdentity === workspaceIdentity
  );
}

function validateWorkspaceEvidence(
  value: unknown,
): value is SoloWorkspaceEvidence | null {
  return (
    value === null ||
    (hasExactKeys(value, workspaceKeys) &&
      isOpaqueIdentity(value.identity) &&
      isOpaqueIdentity(value.lifecycleStatus) &&
      isOpaqueIdentity(value.ownerIdentity))
  );
}

function validateExistingResourceEvidence(
  value: unknown,
): value is ExistingSoloResourceEvidence | ExistingSoloAssetEvidence {
  if (!isRecord(value) || !isResourceKind(value.kind)) {
    return false;
  }

  if (value.kind === 'solo-asset') {
    if (
      !hasExactKeys(value, existingAssetKeys) ||
      typeof value.exists !== 'boolean' ||
      !isOpaqueIdentity(value.requestedIdentity) ||
      !isNullableOpaqueIdentity(value.resourceIdentity) ||
      !isNullableOpaqueIdentity(value.resolvedWorkspaceIdentity) ||
      !validateNullableParentContext(value.privateParentContext)
    ) {
      return false;
    }
    return value.exists
      ? value.resourceIdentity !== null &&
          value.resolvedWorkspaceIdentity !== null
      : value.resourceIdentity === null &&
          value.resolvedWorkspaceIdentity === null &&
          value.privateParentContext === null;
  }

  if (
    !hasExactKeys(value, existingResourceKeys) ||
    typeof value.exists !== 'boolean' ||
    !isOpaqueIdentity(value.requestedIdentity) ||
    !isNullableOpaqueIdentity(value.resourceIdentity) ||
    !isNullableOpaqueIdentity(value.resolvedWorkspaceIdentity)
  ) {
    return false;
  }
  return value.exists
    ? value.resourceIdentity !== null &&
        value.resolvedWorkspaceIdentity !== null
    : value.resourceIdentity === null &&
        value.resolvedWorkspaceIdentity === null;
}

function validateCreateResourceEvidence(
  value: unknown,
): value is
  | CreateSoloRelatedResourceEvidence
  | CreateSoloAssetEvidence
  | CreateSoloWorkspaceEvidence {
  if (!isRecord(value) || !isResourceKind(value.kind)) {
    return false;
  }

  if (value.kind === 'solo-workspace') {
    return (
      hasExactKeys(value, createWorkspaceKeys) &&
      typeof value.ownerBindingConfirmed === 'boolean' &&
      isOpaqueIdentity(value.proposedInitialAccessStatus) &&
      isOpaqueIdentity(value.proposedOwnerIdentity) &&
      isOpaqueIdentity(value.proposedWorkspaceIdentity)
    );
  }

  if (value.kind === 'solo-asset') {
    return (
      hasExactKeys(value, createAssetKeys) &&
      validateNullableParentContext(value.privateParentContext) &&
      isOpaqueIdentity(value.proposedIdentity) &&
      isOpaqueIdentity(value.targetWorkspaceIdentity) &&
      validateWorkspaceBinding(value.workspaceBinding)
    );
  }

  return (
    hasExactKeys(value, createRelatedKeys) &&
    isOpaqueIdentity(value.proposedIdentity) &&
    isOpaqueIdentity(value.targetWorkspaceIdentity) &&
    validateWorkspaceBinding(value.workspaceBinding)
  );
}

function validateNullableParentContext(
  value: unknown,
): value is SoloPrivateParentContext | null {
  return (
    value === null ||
    (hasExactKeys(value, parentContextKeys) &&
      typeof value.referenceConfirmed === 'boolean' &&
      isOpaqueIdentity(value.resolvedWorkspaceIdentity))
  );
}

function validateWorkspaceBinding(
  value: unknown,
): value is SoloResourceWorkspaceBinding {
  return (
    hasExactKeys(value, workspaceBindingKeys) &&
    typeof value.bindingConfirmed === 'boolean' &&
    isOpaqueIdentity(value.workspaceIdentity)
  );
}

function isResourceKind(value: unknown): value is SoloResourceKind {
  return resourceKinds.includes(
    value as (typeof resourceKinds)[number],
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
