import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { DemoButton, DemoNotice, demoStyles } from '../demo/demoUi';
import {
  createSamplePhoto,
  cropSquareJpeg,
  isPhotoSourceAvailable,
  pickPhoto,
} from '../demo/photoSource';
import { prototypeTokens } from '../theme/tokens';
import { Icon } from '../ui/icons';
import { Avatar, FadeInView, PressableScale, Skeleton, ui } from '../ui/kit';
import { EmailCodeForm } from './GroupAuth';
import type { GroupScreenContext } from './GroupScreens';
import { avatarUriOf, errorMessage, memberAvatarPaths } from './groupLogic';
import { ErrorView, LabeledInput, errorCodeOf, useLiveData } from './groupUi';
import {
  disablePush,
  enablePush,
  getPushStatus,
  syncPushSubscription,
  type PushStatus,
} from './pushClient';

const { space } = prototypeTokens;

function useMountedRef() {
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  return mountedRef;
}

// The signed-in part of the Account section.
function SignedInAccount({ email }: { email: string | undefined }) {
  return (
    <View testID="group-profile-account-email">
      <Text style={styles.accountStatus}>ログイン中</Text>
      {email ? (
        <Text selectable style={styles.accountEmail}>
          {email}
        </Text>
      ) : null}
      <Text style={styles.note}>
        このメールアドレスでログインすれば、ほかのスマホやブラウザでも使えます。
      </Text>
    </View>
  );
}

// Notifications for this browser. Shows nothing when push is not offered in
// this build or browser.
function PushSection({ api, signedIn }: { api: GroupScreenContext['api']; signedIn: boolean }) {
  const mountedRef = useMountedRef();
  const [status, setStatus] = useState<PushStatus | undefined>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const syncedRef = useRef(false);

  useEffect(() => {
    void getPushStatus().then((found) => {
      if (mountedRef.current) setStatus(found);
    });
  }, [mountedRef]);

  // Once per visit, after sign-in: keeps the Server in step with a browser
  // that was subscribed before this sign-in.
  useEffect(() => {
    if (!signedIn || syncedRef.current) return;
    syncedRef.current = true;
    void syncPushSubscription(api);
  }, [api, signedIn]);

  if (!status || status === 'unavailable') return null;

  const turnOn = () => {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    enablePush(api).then((result) => {
      if (!mountedRef.current) return;
      setBusy(false);
      if (result === 'failed') setFailed(true);
      else setStatus(result);
    });
  };

  const turnOff = () => {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    disablePush(api).then((result) => {
      if (!mountedRef.current) return;
      setBusy(false);
      if (result === 'failed') setFailed(true);
      else setStatus('off');
    });
  };

  return (
    <View style={[styles.section, styles.ruled]} testID="group-profile-push">
      <Text style={styles.sectionLabel}>通知</Text>
      {status === 'off' ? (
        <View>
          <Text style={styles.pushText}>
            アプリを閉じていても、投稿やZINEの完成をお知らせします。
          </Text>
          <View style={styles.stack}>
            <DemoButton
              disabled={busy}
              label={busy ? '設定しています' : '通知をオンにする'}
              onPress={turnOn}
              testID="group-profile-push-on"
              variant="primary"
            />
          </View>
        </View>
      ) : status === 'on' ? (
        <View>
          <View accessible style={styles.pushOnRow}>
            <Icon color={ui.color.ink} name="check" size={20} />
            <Text style={styles.pushOn}>通知はオンです</Text>
          </View>
          <View style={styles.stack}>
            <DemoButton
              disabled={busy}
              label={busy ? '設定しています' : '通知をオフにする'}
              onPress={turnOff}
              testID="group-profile-push-off"
              variant="quiet"
            />
          </View>
        </View>
      ) : status === 'blocked' ? (
        <Text style={styles.pushText}>
          このブラウザでは通知がブロックされています。ブラウザやスマホの設定で、このサイトの通知を許可してください。
        </Text>
      ) : (
        <Text style={styles.pushText}>
          iPhoneでは、このページを「ホーム画面に追加」してから開くと、通知を受け取れます。共有ボタン →「ホーム画面に追加」の順に進んでください。追加したあとは、同じメールアドレスでログインしてください。
        </Text>
      )}
      {failed ? (
        <DemoNotice role="alert" testID="group-profile-push-error">
          通知を設定できませんでした。少し時間をおいて、もう一度ためしてください。
        </DemoNotice>
      ) : null}
    </View>
  );
}

export function ProfilePage({
  context,
  onBack,
  onSignedOut,
}: {
  context: GroupScreenContext;
  // Opened from the Group page: a back button leads there.
  onBack?: () => void;
  // Called after signing out, so the app returns to the sign-in screen.
  onSignedOut: () => void;
}) {
  const { api, ensureUrls, groupId, memberId, urls } = context;
  const mountedRef = useMountedRef();

  const members = useLiveData(async () => {
    const found = await api.listMembers(groupId);
    ensureUrls(memberAvatarPaths(found));
    return found;
  }, 0);
  const auth = useLiveData(() => api.getAuthState(), 0);

  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarMessage, setAvatarMessage] = useState<string | undefined>();
  const sampleCountRef = useRef(0);
  const canPickAvatar = isPhotoSourceAvailable();
  const me = members.data?.find((member) => member.memberId === memberId);

  // undefined while the name is only shown; a string while it is being edited.
  const [nameDraft, setNameDraft] = useState<string | undefined>();
  const [nameBusy, setNameBusy] = useState(false);
  const [nameMessage, setNameMessage] = useState<string | undefined>();

  const saveName = () => {
    if (nameBusy || nameDraft === undefined) return;
    if (nameDraft.trim() === '') {
      setNameMessage(errorMessage('INVALID_INPUT', 'profile-name'));
      return;
    }
    setNameBusy(true);
    setNameMessage(undefined);
    api.setProfileName(nameDraft).then(
      () => {
        if (!mountedRef.current) return;
        setNameBusy(false);
        setNameDraft(undefined);
        void members.reload();
      },
      (error: unknown) => {
        if (!mountedRef.current) return;
        setNameBusy(false);
        setNameMessage(errorMessage(errorCodeOf(error), 'profile-name'));
      },
    );
  };

  const [addingEmail, setAddingEmail] = useState(false);
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutMessage, setSignOutMessage] = useState<string | undefined>();

  // Pick (or draw a sample), crop to a square, upload, then show the new icon.
  const changeAvatar = (sample: boolean) => {
    if (avatarBusy) return;
    setAvatarBusy(true);
    setAvatarMessage(undefined);
    let photo: Promise<string | undefined>;
    if (sample) {
      sampleCountRef.current += 1;
      photo = Promise.resolve(
        createSamplePhoto((members.data?.length ?? 0) + sampleCountRef.current),
      );
    } else {
      photo = pickPhoto();
    }
    photo
      .then(async (picked) => {
        // Closing the chooser without a photo is not an error.
        if (!picked) return undefined;
        const squared = await cropSquareJpeg(picked);
        if (!squared) throw new Error('could not crop the photo');
        return api.setProfileAvatar(squared);
      })
      .then(
        (path) => {
          if (!mountedRef.current) return;
          setAvatarBusy(false);
          if (!path) return;
          ensureUrls([path]);
          void members.reload();
        },
        (error: unknown) => {
          if (!mountedRef.current) return;
          setAvatarBusy(false);
          setAvatarMessage(errorMessage(errorCodeOf(error), 'avatar'));
        },
      );
  };

  const signOut = () => {
    if (signingOut) return;
    setSigningOut(true);
    setSignOutMessage(undefined);
    api
      .signOut()
      .then(() => {
        if (!mountedRef.current) return;
        setSigningOut(false);
        onSignedOut();
      })
      .catch(() => {
        if (!mountedRef.current) return;
        setSigningOut(false);
        setSignOutMessage('ログアウトできませんでした。もう一度ためしてください。');
      });
  };

  // Only a known non-guest skips the warning.
  const isGuest = auth.data?.status === 'signed-in' ? auth.data.guest : true;
  const signedInEmail =
    auth.data?.status === 'signed-in' && !auth.data.guest ? auth.data.email : undefined;

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      style={demoStyles.screen}
      testID="group-profile"
    >
      {onBack ? (
        <PressableScale
          accessibilityLabel="もどる"
          accessibilityRole="button"
          onPress={onBack}
          style={styles.back}
          testID="group-profile-back"
        >
          <Icon color={ui.color.ink} name="back" size={24} />
        </PressableScale>
      ) : null}
      <Text accessibilityRole="header" style={styles.title}>
        プロフィール
      </Text>

      <View style={styles.section}>
        {members.status === 'loading' ? (
          <View accessibilityLabel="読みこんでいます" accessible style={styles.meLoading}>
            <Skeleton style={styles.avatarSkeleton} />
            <Skeleton style={styles.nameSkeleton} />
          </View>
        ) : me ? (
          <FadeInView testID="group-me">
            <View style={styles.meRow}>
              <Avatar
                name={me.displayName}
                seed={me.memberId}
                size={72}
                uri={avatarUriOf(me, urls)}
              />
              <View style={styles.meText}>
                <Text numberOfLines={2} style={styles.meName} testID="group-me-name">
                  {me.displayName}
                </Text>
                <Text style={styles.note}>どのグループでも、この名前とアイコンです。</Text>
              </View>
            </View>
            {nameDraft === undefined ? (
              <View style={styles.stack}>
                <DemoButton
                  icon="pen"
                  label="名前を変える"
                  onPress={() => {
                    setNameMessage(undefined);
                    setNameDraft(me.displayName);
                  }}
                  testID="group-name-change"
                />
              </View>
            ) : (
              <View testID="group-name-form">
                <LabeledInput
                  label="名前（20文字まで）"
                  maxLength={20}
                  onChangeText={setNameDraft}
                  onSubmitEditing={saveName}
                  placeholder="ニックネーム"
                  testID="group-name-input"
                  value={nameDraft}
                />
                <View style={styles.stack}>
                  <DemoButton
                    disabled={nameBusy}
                    label={nameBusy ? '保存しています' : '保存する'}
                    onPress={saveName}
                    testID="group-name-save"
                    variant="primary"
                  />
                  <DemoButton
                    disabled={nameBusy}
                    label="やめる"
                    onPress={() => {
                      setNameDraft(undefined);
                      setNameMessage(undefined);
                    }}
                    testID="group-name-cancel"
                    variant="quiet"
                  />
                </View>
              </View>
            )}
            {nameMessage ? (
              <DemoNotice role="alert" testID="group-name-error">
                {nameMessage}
              </DemoNotice>
            ) : null}
            {canPickAvatar ? (
              <View style={styles.stack}>
                <DemoButton
                  disabled={avatarBusy}
                  icon="camera"
                  label={avatarBusy ? 'アイコンを変えています' : 'アイコンを変える'}
                  onPress={() => changeAvatar(false)}
                  testID="group-avatar-change"
                />
                <DemoButton
                  disabled={avatarBusy}
                  label="サンプルでためす"
                  onPress={() => changeAvatar(true)}
                  testID="group-avatar-sample"
                  variant="quiet"
                />
              </View>
            ) : null}
            {avatarMessage ? (
              <DemoNotice role="alert" testID="group-avatar-error">
                {avatarMessage}
              </DemoNotice>
            ) : null}
            <Text style={styles.note}>
              名前とアイコンは、同じグループにいるメンバーだけに見えます。
            </Text>
          </FadeInView>
        ) : members.status === 'error' ? (
          <ErrorView
            compact
            message={errorMessage(members.errorCode, 'load')}
            onRetry={members.refresh}
            testID="group-profile-me-error"
          />
        ) : null}
      </View>

      <PushSection api={api} signedIn={auth.data?.status === 'signed-in'} />

      <View style={[styles.section, styles.ruled]} testID="group-profile-account">
        <Text style={styles.sectionLabel}>アカウント</Text>
        {auth.status === 'loading' ? (
          <View accessibilityLabel="読みこんでいます" accessible style={styles.accountLoading}>
            <Skeleton style={styles.accountSkeleton} />
          </View>
        ) : auth.status === 'error' ? (
          <ErrorView
            compact
            message={errorMessage(auth.errorCode, 'load')}
            onRetry={auth.refresh}
            testID="group-profile-account-error"
          />
        ) : auth.data?.status === 'signed-in' && !auth.data.guest ? (
          <SignedInAccount email={signedInEmail} />
        ) : (
          <View testID="group-profile-account-guest">
            <DemoNotice>
              いまは、このブラウザだけで使える状態です。メールアドレスを登録すると、ほかのスマホやブラウザでも同じグループをひらけます。
            </DemoNotice>
            {addingEmail ? (
              <View>
                <EmailCodeForm
                  api={api}
                  onDone={() => {
                    setAddingEmail(false);
                    void auth.reload();
                  }}
                  sendLabel="コードを送る"
                  verifyLabel="登録する"
                />
                <View style={styles.stack}>
                  <DemoButton
                    label="やめる"
                    onPress={() => setAddingEmail(false)}
                    testID="group-profile-add-email-cancel"
                    variant="quiet"
                  />
                </View>
              </View>
            ) : (
              <View style={styles.stack}>
                <DemoButton
                  label="メールアドレスを登録する"
                  onPress={() => setAddingEmail(true)}
                  testID="group-profile-add-email"
                  variant="primary"
                />
              </View>
            )}
          </View>
        )}
      </View>

      <View style={[styles.section, styles.ruled]}>
        {confirmingSignOut ? (
          <FadeInView testID="group-profile-signout-confirm">
            <Text accessibilityRole="header" style={styles.confirmTitle}>
              ログアウトしますか？
            </Text>
            {isGuest ? (
              <Text style={styles.confirmBody}>
                メールアドレスを登録していないので、ログアウトするとこのグループには戻れません。
              </Text>
            ) : null}
            {signOutMessage ? (
              <DemoNotice role="alert" testID="group-profile-signout-error">
                {signOutMessage}
              </DemoNotice>
            ) : null}
            <View style={styles.stack}>
              <DemoButton
                disabled={signingOut}
                label={signingOut ? 'ログアウトしています' : 'ログアウトする'}
                onPress={signOut}
                testID="group-profile-signout-yes"
                variant="primary"
              />
              <DemoButton
                disabled={signingOut}
                label="やめる"
                onPress={() => {
                  setConfirmingSignOut(false);
                  setSignOutMessage(undefined);
                }}
                testID="group-profile-signout-no"
              />
            </View>
          </FadeInView>
        ) : (
          <DemoButton
            label="ログアウト"
            onPress={() => setConfirmingSignOut(true)}
            testID="group-profile-signout"
            variant="quiet"
          />
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  accountEmail: { ...ui.type.bodyStrong, color: ui.color.ink, marginTop: 2 },
  accountLoading: { marginTop: space.sm },
  accountSkeleton: { borderRadius: ui.radius.tile, height: 52, width: '100%' },
  back: { alignItems: 'center', height: 44, justifyContent: 'center', marginLeft: -10, width: 44 },
  accountStatus: { ...ui.type.callout, color: ui.color.inkMuted, marginTop: space.xs },
  avatarSkeleton: { borderRadius: 36, height: 72, width: 72 },
  confirmBody: { ...ui.type.body, color: ui.color.inkMuted, marginTop: space.xs },
  confirmTitle: { ...ui.type.headline, color: ui.color.ink },
  content: {
    alignSelf: 'center',
    maxWidth: 520,
    paddingBottom: space.xl,
    paddingHorizontal: 20,
    paddingTop: space.lg,
    width: '100%',
  },
  meLoading: { alignItems: 'center', flexDirection: 'row', gap: space.md },
  meName: { ...ui.type.headline, color: ui.color.ink },
  meRow: { alignItems: 'center', flexDirection: 'row', gap: space.md },
  meText: { flex: 1, gap: 2, minWidth: 0 },
  nameSkeleton: { borderRadius: 6, height: 24, width: '50%' },
  note: { ...ui.type.caption, color: ui.color.inkMuted, marginTop: space.xs },
  pushOn: { ...ui.type.bodyStrong, color: ui.color.ink },
  pushOnRow: { alignItems: 'center', flexDirection: 'row', gap: space.xs, marginTop: space.xs },
  pushText: { ...ui.type.body, color: ui.color.inkMuted, marginTop: space.xs },
  // Sections are separated by a hairline and whitespace, not boxed.
  ruled: {
    borderTopColor: ui.color.hairline,
    borderTopWidth: 1,
    paddingTop: space.md,
  },
  section: { marginTop: space.lg },
  sectionLabel: { ...ui.type.captionStrong, color: ui.color.inkMuted },
  stack: { gap: space.xs, marginTop: space.md },
  title: { ...ui.type.largeTitle, color: ui.color.ink },
});
