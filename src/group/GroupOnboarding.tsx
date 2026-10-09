import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { demoProfileNameMaxLength } from '../demo/demoState';
import { DemoButton, DemoNotice, demoStyles } from '../demo/demoUi';
import type { GroupApi } from './groupApi';
import {
  errorMessage,
  groupNameMaxLength,
  privacyNoticeText,
  type ErrorContext,
} from './groupLogic';
import { LabeledInput, errorCodeOf } from './groupUi';

function defaultTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Tokyo';
  } catch {
    return 'Asia/Tokyo';
  }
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
      contentContainerStyle={demoStyles.content}
      style={demoStyles.screen}
      testID="group-join"
    >
      <StatusBar style="dark" />
      <Text style={demoStyles.context}>7bam デモ版</Text>
      <Text accessibilityRole="header" style={demoStyles.themeTitle}>
        グループに招待されています
      </Text>
      <Text style={demoStyles.body}>
        毎日のテーマで写真を一枚ずつ投稿して、みんなで小さなZINEにまとめます。ニックネームを決めて、参加してください。
      </Text>
      <DemoNotice>{privacyNoticeText}</DemoNotice>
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
      <View style={demoStyles.row}>
        <DemoButton
          disabled={!canJoin}
          label={busy ? '参加しています' : 'グループに参加する'}
          onPress={join}
          testID="group-join-submit"
          variant="primary"
        />
        {message ? (
          <DemoButton
            disabled={busy}
            label="招待なしではじめる"
            onPress={onSkip}
            testID="group-join-skip"
          />
        ) : null}
      </View>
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
      contentContainerStyle={demoStyles.content}
      style={demoStyles.screen}
      testID="group-start"
    >
      <StatusBar style="dark" />
      <Text style={demoStyles.context}>7bam デモ版</Text>
      <Text accessibilityRole="header" style={demoStyles.themeTitle}>
        毎日の一枚を、みんなのZINEに。
      </Text>
      <Text style={demoStyles.body}>
        小さなグループをつくって、その日のテーマで写真を一枚ずつ投稿します。たまった写真から、みんなでZINEを作れます。
      </Text>
      <DemoNotice>{privacyNoticeText}</DemoNotice>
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
      <View style={demoStyles.row}>
        <DemoButton
          disabled={!canCreate}
          label={busy ? '作っています' : 'グループをつくる'}
          onPress={create}
          testID="group-start-submit"
          variant="primary"
        />
      </View>
    </ScrollView>
  );
}
