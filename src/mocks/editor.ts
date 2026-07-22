import type { LocalMockPreview } from './reader';

export type EditorLockStatus =
  | 'free'
  | 'mine'
  | 'other'
  | 'expired'
  | 'completed';

export type EditorScreenStatus = 'loading' | 'ready' | 'error' | 'retrying';

export const editorScreenStateMock = {
  initialStatus: 'ready' as EditorScreenStatus,
  loading: {
    accessibilityLabel: 'Editor を準備しています',
    label: 'Editor を準備しています',
  },
  error: {
    accessibilityLabel: 'Editor を表示できません',
    label: 'Editor を表示できません',
    description:
      'データは変更されていません。もう一度試すことができます。',
    retryAccessibilityHint: 'Editor の表示をもう一度試します',
    retryAccessibilityLabel: 'Editor を再試行する',
    retryingAccessibilityLabel: 'Editor の再試行中です',
    retryingLabel: '再試行中です',
  },
} as const;

export type EditorLockPage = {
  id: string;
  lockAccessibilityLabel: string;
  lockLabel: string;
  lockStatus: EditorLockStatus;
  memberName?: string;
  pageLabel: string;
  readOnlyDescription: string;
  remainingTimeLabel?: string;
};

export const editorMock = {
  initialPreview: 'editor' as LocalMockPreview,
  title: 'Page lock',
  currentPageId: 'editor-page-mine',
  currentPageDescription:
    '現在PageはPage 1です。local mockでは編集、保存、lock取得はできません。',
  pages: [
    {
      id: 'editor-page-mine',
      pageLabel: 'Page 1',
      lockStatus: 'mine',
      lockLabel: 'あなたがlock中',
      lockAccessibilityLabel:
        'Page 1。あなたがlock中。残り時間は00:42。local mockはread-onlyです。',
      remainingTimeLabel: '残り 00:42（静的表示）',
      readOnlyDescription: 'local mockでは編集・保存はできません。',
    },
    {
      id: 'editor-page-free',
      pageLabel: 'Page 2',
      lockStatus: 'free',
      lockLabel: 'lockなし',
      lockAccessibilityLabel: 'Page 2。lockなし。local mockではread-onlyです。',
      readOnlyDescription: 'lock取得は未実装のため、read-onlyです。',
    },
    {
      id: 'editor-page-other',
      pageLabel: 'Page 3',
      lockStatus: 'other',
      lockLabel: '他Memberがlock中',
      lockAccessibilityLabel: 'Page 3。みのりがlock中。read-onlyです。',
      memberName: 'みのり',
      readOnlyDescription: '他Memberのlockは利用できないため、read-onlyです。',
    },
    {
      id: 'editor-page-expired',
      pageLabel: 'Page 4',
      lockStatus: 'expired',
      lockLabel: 'lock期限切れ',
      lockAccessibilityLabel:
        'Page 4。lock期限切れ、接続確認ができない、または状態不明です。read-onlyです。',
      readOnlyDescription:
        'lock期限切れ、接続確認ができない、または状態不明のため、read-onlyです。',
    },
    {
      id: 'editor-page-completed',
      pageLabel: 'Page 5',
      lockStatus: 'completed',
      lockLabel: 'Completed ZINE',
      lockAccessibilityLabel:
        'Page 5。Completed ZINEのpermanently locked。read-onlyです。',
      readOnlyDescription:
        'Completed ZINEはpermanently lockedのため、read-onlyです。',
    },
  ] satisfies readonly EditorLockPage[],
} as const;
