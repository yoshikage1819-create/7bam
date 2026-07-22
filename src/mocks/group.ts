export type GroupZineStatus = 'editing' | 'reviewing' | 'completed';
export type GroupScreenStatus = 'loading' | 'ready' | 'error' | 'retrying';
export type GroupProgressStatus = 'empty' | 'partial' | 'complete';

export type GroupMember = {
  active: true;
  id: string;
  name: string;
};

export type GroupPhotoPost = {
  id: string;
  accessibilityLabel: string;
};

export type GroupZine = {
  id: string;
  title: string;
  status: GroupZineStatus;
  statusLabel: string;
  readerAvailabilityLabel: string;
  readerAvailabilityHint: string;
};

export type GroupProgress = {
  accessibilityLabel: string;
  description: string;
  stateLabel: string;
  summary: string;
};

export const groupMock = {
  initialScreenStatus: 'ready' as GroupScreenStatus,
  name: '午後の3人',
  // Group identity is deliberately independent from the Today theme surface.
  groupColor: '#315A74',
  groupColorAccessibilityLabel: 'Group Color: deep blue',
  members: [
    { active: true, id: 'member-1', name: 'あない' },
    { active: true, id: 'member-2', name: 'みのり' },
    { active: true, id: 'member-3', name: 'レイ' },
    { active: true, id: 'member-4', name: 'ユウ' },
  ] satisfies readonly GroupMember[],
  defaultProgressStatus: 'partial' as GroupProgressStatus,
  progress: {
    title: '今日のTheme Post',
    empty: {
      stateLabel: 'まだTheme Postがない',
      summary: '今日のTheme Postはまだありません。',
      description: 'MemberやGroupの状態を示すものではありません。',
      accessibilityLabel:
        '今日のTheme Post。まだTheme Postがありません。MemberやGroupの状態を示すものではありません。',
    },
    partial: {
      stateLabel: 'Theme Postがそろいつつあります',
      summary: '4人中3人がTheme Postを完了',
      description: 'Theme Postの状況だけを伝えます。',
      accessibilityLabel:
        '今日のTheme Post。Theme Postがそろいつつあります。4人中3人がTheme Postを完了。Theme Postの状況だけを伝えます。',
    },
    complete: {
      stateLabel: '全員のTheme Postがそろいました',
      summary: '4人全員がTheme Postを完了',
      description: 'Theme Postの状況だけを伝えます。',
      accessibilityLabel:
        '今日のTheme Post。全員のTheme Postがそろいました。4人全員がTheme Postを完了。Theme Postの状況だけを伝えます。',
    },
  },
  screenStates: {
    loading: {
      accessibilityLabel: 'Groupを読み込み中です。',
      label: 'Groupを読み込み中です',
    },
    error: {
      accessibilityLabel:
        'Groupを表示できません。保存済みのデータは変更されていません。もう一度試すことができます。',
      message: 'Groupを表示できません。保存済みのデータは変更されていません。',
      retryAccessibilityHint: 'local mockでGroupの表示をもう一度試します。',
      retryAccessibilityLabel: 'Groupの表示をもう一度試す',
      retryLabel: 'Retry',
    },
    retrying: {
      accessibilityLabel: 'Groupの表示をもう一度試しています。Retryは完了するまで利用できません。',
      label: 'Groupの表示をもう一度試しています',
      retryAccessibilityHint: '再試行中のため、完了するまで利用できません。',
      retryAccessibilityLabel: 'Groupを再試行中',
      retryLabel: 'Retry中',
    },
  },
  photoPosts: [
    { id: 'group-photo-1', accessibilityLabel: 'Photo placeholder。今日のPost 1。' },
    { id: 'group-photo-2', accessibilityLabel: 'Photo placeholder。今日のPost 2。' },
    { id: 'group-photo-3', accessibilityLabel: 'Photo placeholder。今日のPost 3。' },
    { id: 'group-photo-4', accessibilityLabel: 'Photo placeholder。今日のPost 4。' },
    { id: 'group-photo-5', accessibilityLabel: 'Photo placeholder。今日のPost 5。' },
    { id: 'group-photo-6', accessibilityLabel: 'Photo placeholder。今日のPost 6。' },
  ] satisfies readonly GroupPhotoPost[],
  zines: [
    {
      id: 'group-zine-editing',
      title: '窓辺のメモ',
      status: 'editing',
      statusLabel: '編集中',
      readerAvailabilityLabel: 'ReaderはCompleted後に利用できます',
      readerAvailabilityHint: 'このZINEは編集中のため、Readerでは開けません。',
    },
    {
      id: 'group-zine-reviewing',
      title: '雨のあと',
      status: 'reviewing',
      statusLabel: '最終確認中',
      readerAvailabilityLabel: 'ReaderはCompleted後に利用できます',
      readerAvailabilityHint: 'このZINEは最終確認中のため、Readerでは開けません。',
    },
    {
      id: 'group-zine-completed',
      title: '街角の温度',
      status: 'completed',
      statusLabel: 'Completed',
      readerAvailabilityLabel: 'Readerで開く',
      readerAvailabilityHint: 'Completed ZINEをlocal mockのReaderで開きます。',
    },
  ] satisfies readonly GroupZine[],
} as const;
