import type { DoodleAccess } from '../mocks/doodleHistory.ts';
import type { EditorLockPage, EditorLockStatus } from '../mocks/editor.ts';

// The Doodle access state is the single source of truth for the current Page lock.
// Anything that cannot be confirmed as the caller's own lock fails closed to a read-only status.
export function resolveLockStatusFromAccess(access: DoodleAccess): EditorLockStatus {
  if (access.zineStatus === 'completed') return 'completed';
  if (access.leaseStatus !== 'confirmed') return 'expired';
  if (access.lockStatus === 'unknown') return 'expired';
  return access.lockStatus;
}

export function deriveCurrentPageLock(
  page: EditorLockPage,
  pages: readonly EditorLockPage[],
  access: DoodleAccess,
): EditorLockPage {
  const lockStatus = resolveLockStatusFromAccess(access);
  if (lockStatus === page.lockStatus) return page;

  // Reuse the existing copy for that lock status; member name and remaining time
  // belong to another Page's fixture and are never carried over.
  const copySource = pages.find((candidate) => candidate.lockStatus === lockStatus);
  if (!copySource) {
    return {
      id: page.id,
      lockAccessibilityLabel: `${page.pageLabel}。read-onlyです。`,
      lockLabel: 'read-only',
      lockStatus,
      pageLabel: page.pageLabel,
      readOnlyDescription: 'read-onlyです。',
    };
  }

  return {
    id: page.id,
    lockAccessibilityLabel: `${page.pageLabel}。${copySource.lockLabel}。${copySource.readOnlyDescription}`,
    lockLabel: copySource.lockLabel,
    lockStatus,
    pageLabel: page.pageLabel,
    readOnlyDescription: copySource.readOnlyDescription,
  };
}
