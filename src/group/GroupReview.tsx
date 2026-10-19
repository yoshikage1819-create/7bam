import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { DemoPageCanvas } from '../demo/DemoPageCanvas';
import { DemoButton, DemoNotice, demoStyles, fittedReaderWidth } from '../demo/demoUi';
import { Icon } from '../ui/icons';
import { Avatar, FadeInView, PressableScale, ProgressBar, ui } from '../ui/kit';
import { loadZineBundle, pagePhotoPaths } from './groupData';
import { approvalRows, avatarUriOf, errorMessage, memberAvatarPaths } from './groupLogic';
import type { GroupScreenContext } from './GroupScreens';
import {
  ErrorView,
  LiveStatus,
  LoadingView,
  PhotoPlaceholder,
  errorCodeOf,
  groupStyles,
  useLiveData,
} from './groupUi';

const pollIntervalMs = 10_000;

// Final review before a ZINE is completed (SCR-REV-001, demo form): every
// Page in order, who has approved the version shown, and the Member's own
// approval. Nothing is locked while looking, so Members who are only
// reviewing never hold a Page.
export function GroupReview({
  context,
  onBack,
  onCompleted,
  zineId,
}: {
  context: GroupScreenContext;
  onBack: () => void;
  onCompleted: () => void;
  zineId: string;
}) {
  const { api, ensureUrls, groupId, memberId, urls } = context;
  const live = useLiveData(async () => {
    const bundle = await loadZineBundle(api, groupId, zineId);
    ensureUrls([...pagePhotoPaths(bundle), ...memberAvatarPaths(bundle.members)]);
    return bundle;
  }, pollIntervalMs);

  const mountedRef = useRef(true);
  const [approving, setApproving] = useState(false);
  const [notice, setNotice] = useState<{ alert: boolean; text: string } | undefined>();
  const pageWidth = fittedReaderWidth(useWindowDimensions());

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const completed = live.data?.zine.status === 'completed';
  useEffect(() => {
    if (completed) onCompleted();
  }, [completed, onCompleted]);

  if (live.status === 'loading') {
    return <LoadingView label="ZINEを読みこんでいます" testID="group-review-loading" />;
  }
  if (!live.data) {
    return (
      <View style={demoStyles.screen}>
        <ErrorView
          message={errorMessage(live.errorCode, 'load')}
          onRetry={live.refresh}
          testID="group-review-error"
        />
        <View style={demoStyles.row}>
          <DemoButton label="もどる" onPress={onBack} testID="group-review-back" variant="quiet" />
        </View>
      </View>
    );
  }
  if (completed) {
    return <LoadingView label="完成したZINEを開いています" testID="group-review-completed" />;
  }

  const { approvals, members, pages, posts, zine } = live.data;
  const rows = approvalRows(approvals, members, zine.revision);
  const approvedCount = rows.filter((row) => row.approved).length;
  const iApproved = rows.some((row) => row.approved && row.member.memberId === memberId);

  const approve = async () => {
    if (approving) return;
    setApproving(true);
    setNotice(undefined);
    try {
      // Approve only the version shown here: if the ZINE changed in the
      // meantime, show the new version first.
      const zines = await api.listZines(groupId);
      if (!mountedRef.current) return;
      const fresh = zines.find((candidate) => candidate.id === zineId);
      if (!fresh) {
        setNotice({ alert: true, text: errorMessage('NOT_FOUND', 'approve') });
        return;
      }
      if (fresh.status === 'completed') {
        onCompleted();
        return;
      }
      if (fresh.revision !== zine.revision) {
        setNotice({
          alert: true,
          text: 'ZINEが更新されました。最新の内容を確認してから、もう一度承認してください。',
        });
        await live.reload();
        return;
      }
      const result = await api.approveZine(fresh.id, fresh.revision);
      if (!mountedRef.current) return;
      if (result.status === 'completed' || result.reason === 'completed') {
        onCompleted();
        return;
      }
      if (result.reason) {
        setNotice({
          alert: true,
          text: 'ZINEが更新されたため、もう一度確認してから承認してください。',
        });
      } else {
        setNotice({
          alert: false,
          text: `承認しました。${result.required}人中${result.approved}人が承認しています。`,
        });
      }
      await live.reload();
    } catch (error) {
      if (mountedRef.current) {
        setNotice({ alert: true, text: errorMessage(errorCodeOf(error), 'approve') });
      }
    } finally {
      if (mountedRef.current) setApproving(false);
    }
  };

  return (
    <View style={groupStyles.readerScreen}>
      <StatusBar style="dark" />
      <View style={groupStyles.readerHead}>
        <View style={groupStyles.readerBar}>
          <PressableScale
            accessibilityLabel="編集にもどる"
            accessibilityRole="button"
            onPress={onBack}
            style={groupStyles.readerBack}
            testID="group-review-back"
          >
            <Icon color={ui.color.ink} name="back" size={24} />
          </PressableScale>
          <Text accessibilityRole="header" numberOfLines={2} style={groupStyles.readerTitle}>
            完成の確認
          </Text>
        </View>
      </View>
      <ScrollView
        contentContainerStyle={groupStyles.readerContent}
        style={groupStyles.readerScreen}
        testID="group-review"
      >
        <Text style={styles.zineTitle}>{zine.title}</Text>
        <Text style={styles.lead}>
          全ページを見て、この内容でよければ承認してください。全員が承認すると完成し、編集できなくなります。
        </Text>

        {pages.map((page, index) => {
          const post = posts.find((candidate) => candidate.id === page.postId);
          const url = post ? urls[post.objectPath] : undefined;
          return (
            <FadeInView
              delay={Math.min(index * 40, 160)}
              key={page.id}
              style={styles.page}
              testID="group-review-page"
            >
              <Text style={styles.pageLabel}>
                {index + 1} / {pages.length}
              </Text>
              <View style={{ alignSelf: 'center', width: pageWidth }}>
                {url ? (
                  <DemoPageCanvas
                    accessibilityLabel={`${zine.title}、${pages.length}ページ中${index + 1}ページ目`}
                    photoUri={url}
                    snapshot={page.decoration}
                    testID={`group-review-canvas-${index + 1}`}
                  />
                ) : (
                  <PhotoPlaceholder />
                )}
              </View>
            </FadeInView>
          );
        })}

        <View style={styles.section} testID="group-review-approvals">
          <Text accessibilityRole="header" style={styles.sectionTitle}>
            承認
          </Text>
          <Text accessibilityLiveRegion="polite" style={styles.count} testID="group-review-count">
            {members.length}人中{approvedCount}人が承認
          </Text>
          <View style={styles.bar}>
            <ProgressBar ratio={members.length > 0 ? approvedCount / members.length : 0} />
          </View>
          {rows.map((row) => (
            <View key={row.member.memberId} style={styles.memberRow} testID="group-review-member">
              <Avatar
                name={row.member.displayName}
                seed={row.member.memberId}
                size={32}
                uri={avatarUriOf(row.member, urls)}
              />
              <Text numberOfLines={1} style={styles.memberName}>
                {row.member.displayName}
              </Text>
              {/* The state is written out; the mark only repeats it. */}
              {row.approved ? <Icon color={ui.color.ink} name="check" size={16} /> : null}
              <Text style={row.approved ? styles.stateApproved : styles.statePending}>
                {row.approved ? '承認済み' : 'まだ'}
              </Text>
            </View>
          ))}
          <Text style={styles.note}>ページが変更されると、それまでの承認は取り消されます。</Text>
          {notice ? (
            <DemoNotice role={notice.alert ? 'alert' : 'text'} testID="group-review-notice">
              {notice.text}
            </DemoNotice>
          ) : null}
        </View>

        <LiveStatus live={live} testID="group-review-live" />
      </ScrollView>

      {/* The decision stays in reach under the scrolling pages. */}
      <View style={demoStyles.dock}>
        <View style={demoStyles.dockInner}>
          <DemoButton
            disabled={approving || iApproved}
            icon={iApproved ? 'check' : 'sparkle'}
            label={
              iApproved ? '承認しました' : approving ? '承認しています' : 'この内容で完成を承認する'
            }
            onPress={() => {
              void approve();
            }}
            testID="group-review-approve"
            variant="primary"
          />
          <DemoButton
            icon="pen"
            label="編集にもどる"
            onPress={onBack}
            testID="group-review-edit"
            variant="quiet"
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { marginBottom: 8, marginTop: 8 },
  count: { color: ui.color.inkMuted, marginTop: 4, ...ui.type.captionStrong },
  lead: { color: ui.color.inkMuted, marginTop: 8, ...ui.type.body },
  memberName: { color: ui.color.ink, flex: 1, minWidth: 0, ...ui.type.bodyStrong },
  memberRow: {
    alignItems: 'center',
    borderTopColor: ui.color.hairline,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: 10,
    minHeight: 52,
  },
  note: { color: ui.color.inkMuted, marginTop: 12, ...ui.type.caption },
  page: { marginTop: 24 },
  pageLabel: {
    color: ui.color.inkMuted,
    marginBottom: 8,
    textAlign: 'center',
    ...ui.type.captionStrong,
  },
  section: {
    borderTopColor: ui.color.hairline,
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 32,
    paddingTop: 20,
  },
  sectionTitle: { color: ui.color.ink, ...ui.type.title },
  stateApproved: { color: ui.color.ink, ...ui.type.captionStrong },
  statePending: { color: ui.color.inkMuted, ...ui.type.caption },
  zineTitle: { color: ui.color.ink, ...ui.type.largeTitle },
});
