import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { demoProfileNameMaxLength } from '../demo/demoState';
import { DemoButton, DemoNotice, demoStyles } from '../demo/demoUi';
import { Icon, type IconName } from '../ui/icons';
import { FadeInView, PressableScale, ui } from '../ui/kit';
import type { GroupApi } from './groupApi';
import {
  errorMessage,
  groupNameMaxLength,
  privacyNoticeText,
  type ErrorContext,
} from './groupLogic';
import { LabeledInput, errorCodeOf, groupStyles } from './groupUi';
import { parseInviteInput } from './homeScreenGuideLogic';

function defaultTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Tokyo';
  } catch {
    return 'Asia/Tokyo';
  }
}

function Wordmark({ caption }: { caption: string }) {
  return (
    <View>
      <View style={onboardStyles.wordmarkRow}>
        <Text accessibilityLabel="7bam" style={onboardStyles.wordmark}>
          7bam
        </Text>
        <View style={onboardStyles.wordmarkDot} />
      </View>
      <Text style={groupStyles.onboardCaption}>{caption}</Text>
    </View>
  );
}

const howItWorksSteps: readonly { icon: IconName; text: string }[] = [
  { icon: 'camera', text: 'シャッターを押すと、短いループGIFに。' },
  { icon: 'pen', text: '友だちのGIFに、落書きやステッカーを重ねる。' },
  { icon: 'lock', text: '見られるのは、グループの友だちだけ。' },
];

// Three short lines under the intro. The icons are decoration only.
function HowItWorks() {
  return (
    <View style={onboardStyles.steps} testID="group-onboarding-steps">
      {howItWorksSteps.map((step, index) => (
        <FadeInView delay={90 + index * 30} key={step.icon}>
          <View style={onboardStyles.step}>
            <View accessible={false} style={onboardStyles.stepIcon}>
              <Icon color={ui.color.ink} name={step.icon} size={20} />
            </View>
            <Text style={onboardStyles.stepText}>{step.text}</Text>
          </View>
        </FadeInView>
      ))}
    </View>
  );
}

// Identity lives in this browser's storage, so a Home Screen copy or an
// in-app browser would look like a new person.
function BrowserNote() {
  return (
    <Text style={onboardStyles.browserNote} testID="group-onboarding-browser-note">
      同じメールアドレスでログインすれば、ほかのスマホやブラウザでも同じグループをひらけます。
    </Text>
  );
}

function useSubmit(context: ErrorContext) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | undefined>();
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const submit = (run: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setMessage(undefined);
    run().then(
      () => {
        if (mountedRef.current) setBusy(false);
      },
      (error: unknown) => {
        if (!mountedRef.current) return;
        setBusy(false);
        setMessage(errorMessage(errorCodeOf(error), context));
      },
    );
  };

  return { busy, message, submit };
}

// The name the person already uses in their other Groups, if any. A person
// who has one is not asked again: the Server keeps one name per person.
function useKnownName(api: GroupApi) {
  const [known, setKnown] = useState<{ name: string | undefined } | undefined>();
  useEffect(() => {
    let active = true;
    api.getProfile().then(
      (profile) => {
        if (active) setKnown({ name: profile?.displayName });
      },
      () => {
        if (active) setKnown({ name: undefined });
      },
    );
    return () => {
      active = false;
    };
  }, [api]);
  return known;
}

function KnownName({ name, verb }: { name: string; verb: string }) {
  return (
    <Text style={onboardStyles.knownName} testID="group-known-name">
      「{name}」として{verb}。名前はプロフィールで変えられます。
    </Text>
  );
}

export function JoinScreen({
  api,
  onJoined,
  onSkip,
  token,
}: {
  api: GroupApi;
  onJoined: (groupId: string) => Promise<void>;
  onSkip: () => void;
  token: string;
}) {
  const [typedName, setName] = useState('');
  const known = useKnownName(api);
  const name = known?.name ?? typedName;
  const { busy, message, submit } = useSubmit('join');
  const canJoin = known !== undefined && name.trim().length > 0 && !busy;

  const join = () => {
    if (!canJoin) return;
    submit(async () => {
      const groupId = await api.claimInvite(token, name);
      await onJoined(groupId);
    });
  };

  return (
    <ScrollView
      contentContainerStyle={groupStyles.onboardContent}
      keyboardShouldPersistTaps="handled"
      style={demoStyles.screen}
      testID="group-join"
    >
      <StatusBar style="dark" />
      <FadeInView>
        <Wordmark caption="デモ版" />
      </FadeInView>
      <FadeInView delay={60}>
        <Text accessibilityRole="header" style={groupStyles.onboardHeadline}>
          招待が届いています
        </Text>
        <Text style={groupStyles.onboardBody}>
          {known?.name ? 'グループに参加しましょう。' : 'ニックネームを決めて、参加してください。'}
        </Text>
      </FadeInView>
      {/* The notice stays above the form: it is read before joining. */}
      <FadeInView delay={120}>
        <DemoNotice>{privacyNoticeText}</DemoNotice>
      </FadeInView>
      <FadeInView delay={180}>
        {known?.name ? (
          <KnownName name={known.name} verb="参加します" />
        ) : known ? (
          <LabeledInput
            label="よびかた"
            maxLength={demoProfileNameMaxLength}
            onChangeText={setName}
            onSubmitEditing={join}
            placeholder="ニックネーム"
            testID="group-join-name"
            value={typedName}
          />
        ) : null}
        {message ? (
          <DemoNotice role="alert" testID="group-join-error">
            {message}
          </DemoNotice>
        ) : null}
      </FadeInView>
      <FadeInView delay={240}>
        <View style={groupStyles.onboardSubmit}>
          <DemoButton
            disabled={!canJoin}
            icon="check"
            label={busy ? '参加しています' : 'グループに参加する'}
            onPress={join}
            testID="group-join-submit"
            variant="primary"
          />
        </View>
        {message ? (
          <View style={groupStyles.onboardSkip}>
            <DemoButton
              disabled={busy}
              label="招待なしではじめる"
              onPress={onSkip}
              testID="group-join-skip"
            />
          </View>
        ) : null}
        <BrowserNote />
      </FadeInView>
      <HowItWorks />
    </ScrollView>
  );
}

// First run (no onBack): the wordmark, the pitch and the three steps. A person
// who already has a group (onBack) gets just the form and a way back.
// For a Home Screen app that opened without the invite: paste the link here.
function PasteInvite({ onInvite }: { onInvite: (token: string) => void }) {
  const [text, setText] = useState('');
  const [wrong, setWrong] = useState(false);
  const open = () => {
    const token = parseInviteInput(text);
    if (token) onInvite(token);
    else setWrong(true);
  };
  return (
    <View style={onboardStyles.paste} testID="group-start-paste">
      <Text style={onboardStyles.pasteTitle}>招待リンクをもらった人へ</Text>
      <Text style={onboardStyles.browserNote}>
        招待されたグループが出ないときは、招待リンクをここに貼りつけてください。
      </Text>
      <LabeledInput
        label="招待リンク"
        maxLength={500}
        onChangeText={(value) => {
          setText(value);
          setWrong(false);
        }}
        onSubmitEditing={open}
        placeholder="https://…?invite=…"
        testID="group-start-paste-input"
        value={text}
      />
      {wrong ? (
        <DemoNotice role="alert" testID="group-start-paste-error">
          招待リンクとして読めませんでした。リンクをそのまま貼りつけてください。
        </DemoNotice>
      ) : null}
      <View style={groupStyles.onboardSkip}>
        <DemoButton
          disabled={text.trim().length === 0}
          icon="link"
          label="招待をひらく"
          onPress={open}
          testID="group-start-paste-open"
        />
      </View>
    </View>
  );
}

export function StartScreen({
  api,
  onBack,
  onCreated,
  onInvite,
}: {
  api: GroupApi;
  onBack?: () => void;
  onCreated: (groupId: string) => Promise<void>;
  // First run only: an invite pasted by hand.
  onInvite?: (token: string) => void;
}) {
  const returning = onBack !== undefined;
  const [typedName, setName] = useState('');
  const known = useKnownName(api);
  const name = known?.name ?? typedName;
  const [groupName, setGroupName] = useState('');
  const { busy, message, submit } = useSubmit('create-group');
  const canCreate =
    known !== undefined && name.trim().length > 0 && groupName.trim().length > 0 && !busy;

  const create = () => {
    if (!canCreate) return;
    submit(async () => {
      const groupId = await api.createGroup({
        displayName: name,
        name: groupName,
        timezone: defaultTimezone(),
      });
      await onCreated(groupId);
    });
  };

  return (
    <ScrollView
      contentContainerStyle={[groupStyles.onboardContent, returning ? onboardStyles.top : null]}
      keyboardShouldPersistTaps="handled"
      style={demoStyles.screen}
      testID="group-start"
    >
      <StatusBar style="dark" />
      {onBack ? (
        <PressableScale
          accessibilityLabel="もどる"
          accessibilityRole="button"
          onPress={onBack}
          style={onboardStyles.back}
          testID="group-create-back"
        >
          <Icon color={ui.color.ink} name="back" size={24} />
        </PressableScale>
      ) : (
        <FadeInView>
          <Wordmark caption="デモ版" />
        </FadeInView>
      )}
      <FadeInView delay={60}>
        <Text
          accessibilityRole="header"
          style={returning ? onboardStyles.returningHeadline : groupStyles.onboardHeadline}
        >
          {returning ? 'あたらしいグループ' : '撮って、動かして、描き足す。'}
        </Text>
        <Text style={groupStyles.onboardBody}>
          小さなグループをつくって、友だちを招待しましょう。
        </Text>
      </FadeInView>
      <FadeInView delay={120}>
        <DemoNotice>{privacyNoticeText}</DemoNotice>
      </FadeInView>
      <FadeInView delay={180}>
        {known?.name ? (
          <KnownName name={known.name} verb="つくります" />
        ) : known ? (
          <LabeledInput
            label="よびかた"
            maxLength={demoProfileNameMaxLength}
            onChangeText={setName}
            placeholder="ニックネーム"
            testID="group-start-name"
            value={typedName}
          />
        ) : null}
        <LabeledInput
          label="グループの名前"
          maxLength={groupNameMaxLength}
          onChangeText={setGroupName}
          onSubmitEditing={create}
          placeholder="例：週末の散歩部"
          testID="group-start-group-name"
          value={groupName}
        />
        {message ? (
          <DemoNotice role="alert" testID="group-start-error">
            {message}
          </DemoNotice>
        ) : null}
      </FadeInView>
      <FadeInView delay={240}>
        <View style={groupStyles.onboardSubmit}>
          <DemoButton
            disabled={!canCreate}
            icon="plus"
            label={busy ? '作っています' : 'グループをつくる'}
            onPress={create}
            testID="group-start-submit"
            variant="primary"
          />
        </View>
        {returning ? null : (
          <>
            <BrowserNote />
            {onInvite ? null : (
              <Text style={onboardStyles.browserNote} testID="group-start-invited-note">
                招待されたグループが出ないときは、招待リンクをもう一度ひらいてください。
              </Text>
            )}
          </>
        )}
      </FadeInView>
      {!returning && onInvite ? <PasteInvite onInvite={onInvite} /> : null}
      {returning ? null : <HowItWorks />}
    </ScrollView>
  );
}

const onboardStyles = StyleSheet.create({
  knownName: { color: ui.color.inkMuted, marginTop: 16, ...ui.type.body },
  back: {
    alignItems: 'center',
    height: 44,
    justifyContent: 'center',
    marginLeft: -10,
    width: 44,
  },
  browserNote: {
    ...ui.type.callout,
    color: ui.color.inkMuted,
    marginTop: 10,
  },
  // The three steps are plain lines between hairlines.
  step: {
    alignItems: 'center',
    borderTopColor: ui.color.hairline,
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: 12,
    minHeight: 48,
  },
  stepIcon: { alignItems: 'center', justifyContent: 'center', width: 24 },
  paste: {
    borderTopColor: ui.color.hairline,
    borderTopWidth: 1,
    marginTop: 28,
    paddingTop: 16,
  },
  pasteTitle: { ...ui.type.bodyStrong, color: ui.color.ink },
  returningHeadline: { ...ui.type.largeTitle, color: ui.color.ink, marginTop: 8 },
  steps: { marginTop: 24 },
  top: { justifyContent: 'flex-start', paddingTop: 12 },
  stepText: {
    ...ui.type.bodyStrong,
    color: ui.color.ink,
    flex: 1,
  },
  wordmark: {
    ...ui.type.largeTitle,
    color: ui.color.ink,
    // The wordmark is a mark, not the hero: heavier than a title, below the Theme.
    fontSize: 34,
    lineHeight: 38,
  },
  wordmarkDot: {
    backgroundColor: ui.color.accent,
    borderRadius: 2,
    height: 9,
    marginBottom: 9,
    marginLeft: 3,
    width: 9,
  },
  wordmarkRow: { alignItems: 'flex-end', flexDirection: 'row' },
});
