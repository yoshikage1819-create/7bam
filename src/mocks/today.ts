export type TodayThemeStatus = 'loading' | 'ready' | 'error';
export type TodayTimezoneStatus = 'checking' | 'valid' | 'error';
export type TodayCameraPermissionStatus = 'checking' | 'granted' | 'denied';
export type TodayOwnThemePostStatus =
  | 'none'
  | 'pending'
  | 'uploading'
  | 'failed'
  | 'completed';
export type TodayGroupProgressStatus = 'empty' | 'partial' | 'complete';

export const todayPrePostMock = {
  groupName: 'いつもの3人',
  dayLabel: '7月21日',
  themeTitle: '影のかたち',
  themeDescription: 'いつもの道で、気になった影を一枚。',
  deadlineLabel: '今日 23:59まで',
} as const;

export const todayThemeMock = {
  initialStatus: 'ready' as TodayThemeStatus,
  retryDelayMs: 600,
  loading: {
    title: '今日のテーマを読み込んでいます',
    description: '少しだけお待ちください。',
  },
  error: {
    label: '読み込みエラー',
    title: '今日のテーマを取得できませんでした',
    savedPostImpact: '保存済みの投稿には影響ありません。',
    guidance: '通信状況を確認して、もう一度お試しください。',
    retryLabel: 'もう一度試す',
    retryAccessibilityLabel: '今日のテーマを再読み込みする',
    retryAccessibilityHint: '今日のテーマをもう一度読み込みます',
  },
} as const;

export const todayTimezoneMock = {
  initialStatus: 'valid' as TodayTimezoneStatus,
  retryDelayMs: 600,
  checking: {
    title: 'Groupの日付設定を確認しています',
    description: '確認が終わるまで、Themeと投稿は利用できません。',
  },
  error: {
    label: '日付設定エラー',
    title: 'Groupの日付設定を確認できませんでした',
    impact: '安全のため、今日のThemeと投稿は利用できません。',
    guidance: 'もう一度確認してください。',
    retryLabel: 'もう一度確認する',
    retryAccessibilityLabel: 'Groupの日付設定を再確認する',
    retryAccessibilityHint: 'Groupの日付設定をもう一度確認します',
  },
} as const;

export const todayCameraPermissionMock = {
  initialStatus: 'granted' as TodayCameraPermissionStatus,
  retryDelayMs: 600,
  checking: {
    title: 'Cameraの利用状態を確認しています',
    description: '確認が終わるまで、写真を撮る操作は利用できません。',
  },
  denied: {
    label: 'Camera利用許可エラー',
    title: '写真を撮るにはCameraの利用許可が必要です',
    impact: '現在は写真を撮る操作を利用できません。',
    guidance: 'この画面でもう一度確認できます。',
    retryLabel: 'もう一度確認する',
    retryAccessibilityLabel: 'Cameraの利用状態を再確認する',
    retryAccessibilityHint: 'Cameraの利用状態をlocal mockでもう一度確認します',
  },
} as const;

export const todayPostMock = {
  initialOwnThemePostStatus: 'completed' as TodayOwnThemePostStatus,
  initialGroupProgressStatus: 'partial' as TodayGroupProgressStatus,
  currentUserLabel: 'あなた',
  postLabel: '今日のTheme Post',
  postStatusLabel: '投稿済み',
  thumbnailAccessibilityLabel: '今日のTheme Postの写真、local mock placeholder',
  thumbnailPlaceholderLabel: 'Photo placeholder',
  groupProgress: {
    memberCount: 3,
    otherMemberCount: 2,
    empty: {
      otherCompletedCount: 0,
      stateLabel: 'ほかのMemberはまだ投稿前です',
      summary: '3人中1人がTheme Postを完了',
    },
    partial: {
      otherCompletedCount: 1,
      stateLabel: 'GroupのTheme Postが集まっています',
      summary: '3人中2人がTheme Postを完了',
    },
    complete: {
      otherCompletedCount: 2,
      stateLabel: 'Group全員のTheme Postが揃いました',
      summary: '3人全員がTheme Postを完了',
    },
  },
  other: {
    availableLabel: 'Otherを追加できます',
    availableDescription: '自分の今日のTheme Postが完了したため利用できます。',
    lockedLabel: 'Otherはまだ利用できません',
    lockedDescription: '自分の今日のTheme Postが完了すると利用できます。',
    actionLabel: 'Otherを追加',
    accessibilityHint:
      'このlocal mockでは投稿画面を開かず、未接続であることを表示します',
  },
  secondaryAction: {
    label: 'もう一枚撮る',
    accessibilityLabel: '今日のThemeの写真をもう一枚撮る',
    accessibilityHint:
      'このlocal mockではCameraを開かず、未接続であることを表示します',
  },
  notices: {
    other: 'Other投稿はこのlocal mockではまだ接続されていません。',
    secondaryAction: 'Cameraはこのlocal mockではまだ接続されていません。',
  },
} as const;
