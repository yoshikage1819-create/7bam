export type TodayThemeStatus = 'loading' | 'ready' | 'error';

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
