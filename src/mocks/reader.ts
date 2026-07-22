export type LocalMockPreview =
  | 'today'
  | 'group'
  | 'reader'
  | 'editor'
  | 'vision-cutout';
export type ReaderZineStatus = 'editing' | 'reviewing' | 'completed';
export type ReaderPresentationState =
  | 'loading'
  | 'ready'
  | 'error'
  | 'retrying';

export type ReaderPhotoPage = {
  id: string;
  placeholderLabel: string;
  accessibilityLabel: string;
};

export type ReaderZine = {
  title: string;
  status: ReaderZineStatus;
  pages: readonly ReaderPhotoPage[];
};

export const readerMock = {
  initialPreview: 'group' as LocalMockPreview,
  initialPresentationState: 'ready' as ReaderPresentationState,
  completedZine: {
    title: '午後の窓辺',
    status: 'completed' as ReaderZineStatus,
    pages: [
      {
        id: 'reader-photo-1',
        placeholderLabel: 'Photo placeholder',
        accessibilityLabel:
          '実AssetではないPhoto placeholder。窓辺に置かれたノートを表す仮の写真です。',
      },
      {
        id: 'reader-photo-2',
        placeholderLabel: 'Photo placeholder',
        accessibilityLabel:
          '実AssetではないPhoto placeholder。午後の光を表す仮の写真です。',
      },
      {
        id: 'reader-photo-3',
        placeholderLabel: 'Photo placeholder',
        accessibilityLabel:
          '実AssetではないPhoto placeholder。机の上の紙片を表す仮の写真です。',
      },
    ],
  } satisfies ReaderZine,
  unavailableZine: {
    title: '確認中のZINE',
    status: 'reviewing' as ReaderZineStatus,
    pages: [],
  } satisfies ReaderZine,
  unavailable: {
    title: 'このZINEはまだReaderで開けません',
    description:
      'completedではないため、作品の内容とPhoto placeholderは表示しません。',
  },
  presentation: {
    loading: {
      title: 'ZINEを開く準備をしています',
      description: '少しお待ちください。まだページは表示していません。',
      accessibilityLabel:
        'ZINEを開く準備をしています。まだページは表示していません。',
    },
    error: {
      title: 'ZINEを表示できませんでした',
      description:
        'ページやデータは変更されていません。もう一度試すことができます。',
      retryLabel: 'もう一度試す',
      retryAccessibilityLabel: 'ZINEの表示をもう一度試す',
      retryAccessibilityHint:
        'local mockの表示状態を再試行します。ページやデータは変更されません。',
    },
    retrying: {
      title: 'もう一度試しています',
      description:
        '重複した再試行はできません。ページやデータは変更されていません。',
      retryLabel: '再試行中',
      retryAccessibilityLabel: 'ZINEの表示を再試行中',
      retryAccessibilityHint: '再試行中のため、この操作は利用できません。',
    },
  },
  controls: {
    backLabel: 'Todayへ戻る',
    backHint: 'local mockのToday画面へ戻ります',
    previousLabel: '前の写真へ',
    previousHint: '一つ前のPhoto placeholderを表示します',
    previousDisabledHint: '最初の写真のため、これより前には移動できません',
    nextLabel: '次の写真へ',
    nextHint: '一つ後のPhoto placeholderを表示します',
    nextDisabledHint: '最後の写真のため、これより後には移動できません',
    firstPageNotice: '最初の写真です',
    lastPageNotice: '最後の写真です',
  },
} as const;
