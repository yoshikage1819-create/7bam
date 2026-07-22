import type { EditorLockStatus } from './editor';

export type DoodleToolState =
  | 'idle'
  | 'drawing'
  | 'saving'
  | 'failed'
  | 'conflict'
  | 'read-only';

export type DoodleLockStatus = EditorLockStatus | 'unknown';

export type LocalMockStroke = {
  id: string;
  label: string;
};

export const doodleMock = {
  initialState: 'idle' as DoodleToolState,
  fixedPen: {
    accessibilityLabel: 'Fixed pen. This beta mock has one pen only.',
    label: 'Fixed pen',
  },
  initialSnapshot: [
    {
      id: 'local-provisional-stroke-1',
      label: 'Provisional local mock stroke',
    },
  ] satisfies readonly LocalMockStroke[],
  latestLocalFixture: [
    {
      id: 'local-fixture-latest-stroke',
      label: 'Latest local fixture stroke',
    },
  ] satisfies readonly LocalMockStroke[],
  failed: {
    accessibilityLabel: 'Local Doodle save failed. Page data has not changed.',
    description:
      'This is a local mock failure. Page data has not changed, and Retry does not report a Server save success.',
    discardAccessibilityHint:
      'Discard this local mock failure notice and return to the idle local state without changing Page data.',
    retryAccessibilityHint:
      'Retry changes this local mock to saving. It does not contact a Server or report success.',
  },
  conflict: {
    accessibilityLabel:
      'Local Doodle revision conflict. No local mock changes were saved or merged.',
    description:
      'This local mock detected a stale expected revision. It did not save or automatically merge your Doodle changes. Adopt the latest local fixture to discard unsaved changes, or retry only when the fixture revision matches.',
    discardAccessibilityHint:
      'Adopt the latest local fixture and discard unsaved local Doodle changes. No automatic merge occurs.',
    retryAccessibilityHint:
      'Retry only when the local fixture revision still matches the expected revision. This does not contact a Server.',
  },
  readOnlyDescriptions: {
    completed: 'Completed ZINE is permanently locked and read-only.',
    expired: 'The Page lock is expired, so Doodle is read-only.',
    free: 'This Page has no confirmed lock. Doodle is read-only until your lock is confirmed.',
    mine: 'This local Doodle mock is explicitly read-only.',
    other: 'Another Member holds this Page lock. Doodle is read-only.',
    unknown: 'The Page lock cannot be confirmed. Doodle is read-only.',
  } satisfies Record<DoodleLockStatus, string>,
} as const;
