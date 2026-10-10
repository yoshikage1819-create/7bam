import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { demoProfileNameMaxLength } from '../demo/demoState';
import { DemoButton, DemoNotice, demoStyles } from '../demo/demoUi';
import { Icon, type IconName } from '../ui/icons';
import { FadeInView, ui } from '../ui/kit';
import type { GroupApi } from './groupApi';
import {
  errorMessage,
  groupNameMaxLength,
  privacyNoticeText,
  type ErrorContext,
} from './groupLogic';
import { LabeledInput, errorCodeOf, groupStyles } from './groupUi';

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
  { icon: 'camera', text: '毎日のテーマで、写真を一枚。' },
  { icon: 'book', text: 'たまった写真で、みんなのZINEを作る。' },
  { icon: 'sparkle', text: '全員がOKしたら、ZINEの完成。' },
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
      参加した記録は、このブラウザに保存されます。LINEなどのアプリ内でひらいた場合は、SafariやChromeでひらき直してから参加してください。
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
  const [name, setName] = useState('');
  const { busy, message, submit } = useSubmit('join');
  const canJoin = name.trim().length > 0 && !busy;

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
        <Text style={groupStyles.onboardBody}>ニックネームを決めて、参加してください。</Text>
      </FadeInView>
      {/* The notice stays above the form: it is read before joining. */}
      <FadeInView delay={120}>
        <DemoNotice>{privacyNoticeText}</DemoNotice>
      </FadeInView>
      <FadeInView delay={180}>
        <LabeledInput
          label="よびかた"
          maxLength={demoProfileNameMaxLength}
          onChangeText={setName}
          onSubmitEditing={join}
          placeholder="ニックネーム"
          testID="group-join-name"
          value={name}
        />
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

export function StartScreen({
  api,
  onCreated,
}: {
  api: GroupApi;
  onCreated: (groupId: string) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [groupName, setGroupName] = useState('');
  const { busy, message, submit } = useSubmit('create-group');
  const canCreate = name.trim().length > 0 && groupName.trim().length > 0 && !busy;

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
      contentContainerStyle={groupStyles.onboardContent}
      keyboardShouldPersistTaps="handled"
      style={demoStyles.screen}
      testID="group-start"
    >
      <StatusBar style="dark" />
      <FadeInView>
        <Wordmark caption="デモ版" />
      </FadeInView>
      <FadeInView delay={60}>
        <Text accessibilityRole="header" style={groupStyles.onboardHeadline}>
          毎日の一枚を、みんなのZINEに。
        </Text>
        <Text style={groupStyles.onboardBody}>
          小さなグループをつくって、友だちを招待しましょう。
        </Text>
      </FadeInView>
      <FadeInView delay={120}>
        <DemoNotice>{privacyNoticeText}</DemoNotice>
      </FadeInView>
      <FadeInView delay={180}>
        <LabeledInput
          label="よびかた"
          maxLength={demoProfileNameMaxLength}
          onChangeText={setName}
          placeholder="ニックネーム"
          testID="group-start-name"
          value={name}
        />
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
        <BrowserNote />
      </FadeInView>
      <HowItWorks />
    </ScrollView>
  );
}

const onboardStyles = StyleSheet.create({
  browserNote: {
    color: ui.color.inkMuted,
    fontSize: 14,
    fontWeight: '400',
    lineHeight: 20,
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
  steps: { marginTop: 24 },
  stepText: {
    color: ui.color.ink,
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
  },
  wordmark: {
    color: ui.color.ink,
    fontSize: 44,
    fontWeight: '800',
    letterSpacing: -1.5,
    lineHeight: 50,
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
