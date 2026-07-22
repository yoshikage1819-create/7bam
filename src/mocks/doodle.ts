import type { EditorLockStatus } from './editor';
import { createPageDoodleLayer, type DoodleStroke } from '../doodle/strokeSchema.ts';
import { createPageDecorationSnapshot } from '../stickers/stickerSchema.ts';

export type DoodleToolState =
  | 'idle'
  | 'drawing'
  | 'saving'
  | 'failed'
  | 'conflict'
  | 'read-only';

export type DoodleLockStatus = EditorLockStatus | 'unknown';

const initialStroke: DoodleStroke = {
  strokeId: 'local-doodle-stroke-fixture-1',
  createdOrder: 0,
  points: [
    { order: 0, x: 0.2, y: 0.55 },
    { order: 1, x: 0.72, y: 0.42 },
  ],
};

const latestFixtureStroke: DoodleStroke = {
  strokeId: 'local-doodle-stroke-latest-1',
  createdOrder: 0,
  points: [
    { order: 0, x: 0.25, y: 0.38 },
    { order: 1, x: 0.68, y: 0.6 },
  ],
};

export const doodleMock = {
  initialState: 'idle' as DoodleToolState,
  fixedPen: {
    accessibilityLabel: 'Fixed pen. This beta mock has one pen only.',
    label: 'Fixed pen',
    strokeWidth: 3,
  },
  initialSnapshot: createPageDecorationSnapshot({ doodleLayer: createPageDoodleLayer([initialStroke])! })!,
  latestLocalFixture: createPageDecorationSnapshot({ doodleLayer: createPageDoodleLayer([latestFixtureStroke])! })!,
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
