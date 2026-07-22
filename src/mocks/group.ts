export type GroupZineStatus = 'editing' | 'reviewing' | 'completed';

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

export const groupMock = {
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
  progress: {
    title: '今日の進捗',
    summary: '4人中3人がTheme Postを完了',
    accessibilityLabel: '今日の進捗。4人中3人がTheme Postを完了。',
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
