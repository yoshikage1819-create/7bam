import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { DemoButton, DemoNotice, demoStyles } from '../demo/demoUi';
import { prototypeTokens } from '../theme/tokens';
import { FadeInView, ui } from '../ui/kit';
import type { GroupApi } from './groupApi';
import { errorMessage } from './groupLogic';
import { errorCodeOf } from './groupUi';

const { space } = prototypeTokens;

const codeLength = 6;
const resendWaitSeconds = 60;

// Looks like an address; the server decides whether it really is one.
export function looksLikeEmail(text: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim());
}

// The phone's number keyboard may type full-width digits.
function digitsOf(text: string): string {
  return text.normalize('NFKC').replace(/\D/g, '').slice(0, codeLength);
}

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

function Field({
  accessibilityLabel,
  big = false,
  label,
  ...input
}: {
  accessibilityLabel: string;
  big?: boolean;
  label: string;
} & Pick<
  ComponentProps<typeof TextInput>,
  | 'autoCapitalize'
  | 'autoComplete'
  | 'inputMode'
  | 'keyboardType'
  | 'maxLength'
  | 'onChangeText'
  | 'onSubmitEditing'
  | 'placeholder'
  | 'testID'
  | 'textContentType'
  | 'value'
>) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        {...input}
        accessibilityLabel={accessibilityLabel}
        autoCorrect={false}
        onBlur={() => setFocused(false)}
        onFocus={() => setFocused(true)}
        placeholderTextColor={ui.color.inkSoft}
        spellCheck={false}
        style={[styles.input, big ? styles.inputBig : null, focused ? styles.inputFocused : null]}
      />
    </View>
  );
}

// The two steps shared by the sign-in screen and the Profile page: the address,
// then the six-digit code that was sent to it.
export function EmailCodeForm({
  api,
  onDone,
  onStepChange,
  sendLabel = 'コードを送る',
  verifyLabel = 'ログインする',
}: {
  api: GroupApi;
  // Called once the code was accepted.
  onDone: () => void;
  // Lets the screen around the form drop text that only makes sense before the code is sent.
  onStepChange?: (step: 'address' | 'code') => void;
  sendLabel?: string;
  verifyLabel?: string;
}) {
  const mountedRef = useMountedRef();
  const [step, setStep] = useState<'address' | 'code'>('address');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | undefined>();
  const [resent, setResent] = useState(false);
  const [waitSeconds, setWaitSeconds] = useState(0);

  const waiting = waitSeconds > 0;
  useEffect(() => {
    if (!waiting) return undefined;
    const timer = setInterval(() => setWaitSeconds((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => clearInterval(timer);
  }, [waiting]);

  const address = email.trim();
  const canSend = looksLikeEmail(email) && !busy;

  const sendCode = (again: boolean) => {
    if (busy || !looksLikeEmail(address)) return;
    setBusy(true);
    setMessage(undefined);
    setResent(false);
    api.requestEmailCode(address).then(
      () => {
        if (!mountedRef.current) return;
        setBusy(false);
        setStep('code');
        onStepChange?.('code');
        setCode('');
        setWaitSeconds(resendWaitSeconds);
        setResent(again);
      },
      (error: unknown) => {
        if (!mountedRef.current) return;
        setBusy(false);
        setMessage(errorMessage(errorCodeOf(error), 'auth-email'));
      },
    );
  };

  const verify = (digits: string) => {
    if (busy || digits.length !== codeLength) return;
    setBusy(true);
    setMessage(undefined);
    setResent(false);
    api.verifyEmailCode(address, digits).then(
      () => {
        if (!mountedRef.current) return;
        setBusy(false);
        onDone();
      },
      (error: unknown) => {
        if (!mountedRef.current) return;
        setBusy(false);
        // A wrong code is typed again from the start.
        setCode('');
        setMessage(errorMessage(errorCodeOf(error), 'auth-code'));
      },
    );
  };

  const changeCode = (text: string) => {
    const digits = digitsOf(text);
    setCode(digits);
    if (digits.length === codeLength) verify(digits);
  };

  const changeAddress = () => {
    setStep('address');
    onStepChange?.('address');
    setCode('');
    setMessage(undefined);
    setResent(false);
    setWaitSeconds(0);
  };

  if (step === 'address') {
    return (
      <View testID="group-signin-address-step">
        <Field
          accessibilityLabel="メールアドレス"
          autoCapitalize="none"
          autoComplete="email"
          inputMode="email"
          keyboardType="email-address"
          label="メールアドレス"
          maxLength={254}
          onChangeText={setEmail}
          onSubmitEditing={() => sendCode(false)}
          placeholder="you@example.com"
          testID="group-signin-email"
          textContentType="emailAddress"
          value={email}
        />
        {message ? (
          <DemoNotice role="alert" testID="group-signin-error">
            {message}
          </DemoNotice>
        ) : null}
        <View style={styles.actions}>
          <DemoButton
            disabled={!canSend}
            label={busy ? '送っています' : sendLabel}
            onPress={() => sendCode(false)}
            testID="group-signin-send"
            variant="primary"
          />
        </View>
      </View>
    );
  }

  return (
    <View testID="group-signin-code-step">
      <Text style={styles.sentTo}>
        <Text style={styles.sentToAddress}>{address}</Text> にコードを送りました。
      </Text>
      <Text style={styles.hint}>メールを開いて、コードを入れてください。</Text>
      <Field
        accessibilityLabel="6けたのコード"
        autoComplete="one-time-code"
        big
        inputMode="numeric"
        keyboardType="number-pad"
        label="6けたのコード"
        maxLength={codeLength}
        onChangeText={changeCode}
        onSubmitEditing={() => verify(code)}
        testID="group-signin-code"
        textContentType="oneTimeCode"
        value={code}
      />
      {message ? (
        <DemoNotice role="alert" testID="group-signin-error">
          {message}
        </DemoNotice>
      ) : resent ? (
        <DemoNotice testID="group-signin-resent">コードを送りなおしました。</DemoNotice>
      ) : null}
      <View style={styles.actions}>
        <DemoButton
          disabled={busy || code.length !== codeLength}
          label={busy ? '確かめています' : verifyLabel}
          onPress={() => verify(code)}
          testID="group-signin-verify"
          variant="primary"
        />
        <DemoButton
          disabled={busy || waiting}
          label={waiting ? `コードをもう一度送る（${waitSeconds}秒）` : 'コードをもう一度送る'}
          onPress={() => sendCode(true)}
          testID="group-signin-resend"
          variant="quiet"
        />
        <DemoButton
          disabled={busy}
          label="メールアドレスを変える"
          onPress={changeAddress}
          testID="group-signin-change"
          variant="quiet"
        />
      </View>
    </View>
  );
}

export function SignInScreen({
  allowGuest,
  api,
  invited,
  onSignedIn,
  returningGuest = false,
}: {
  allowGuest: boolean;
  api: GroupApi;
  // Present when the visitor arrived through an invite link.
  invited: boolean;
  onSignedIn: () => void;
  // Someone who used the app here before email sign-in existed.
  returningGuest?: boolean;
}) {
  const mountedRef = useMountedRef();
  const [step, setStep] = useState<'address' | 'code'>('address');
  const [guestBusy, setGuestBusy] = useState(false);
  const [guestMessage, setGuestMessage] = useState<string | undefined>();

  const startAsGuest = () => {
    if (guestBusy) return;
    setGuestBusy(true);
    setGuestMessage(undefined);
    api
      .signInAsGuest()
      .then(() => {
        if (!mountedRef.current) return;
        setGuestBusy(false);
        onSignedIn();
      })
      .catch(() => {
        if (!mountedRef.current) return;
        setGuestBusy(false);
        setGuestMessage('はじめられませんでした。もう一度ためしてください。');
      });
  };

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      style={demoStyles.screen}
      testID="group-signin"
    >
      <StatusBar style="dark" />
      <FadeInView>
        <View style={styles.wordmarkRow}>
          <Text accessibilityLabel="7bam" style={styles.wordmark}>
            7bam
          </Text>
          <View style={styles.wordmarkDot} />
        </View>
        <Text style={styles.caption}>デモ版</Text>
        {invited ? <Text style={styles.invited}>招待が届いています</Text> : null}
        <Text accessibilityRole="header" style={styles.headline}>
          メールアドレスでログイン
        </Text>
        {invited ? <Text style={styles.body}>ログインすると、グループに参加できます。</Text> : null}
        {returningGuest ? (
          <Text style={styles.body} testID="group-signin-returning">
            メールアドレスを登録してください。これまでのグループや投稿は、そのまま引き継がれます。
          </Text>
        ) : null}
        {step === 'address' ? (
          <Text style={styles.body}>届いた6けたのコードを入れるだけです。パスワードはいりません。</Text>
        ) : null}
      </FadeInView>
      <FadeInView delay={80}>
        <EmailCodeForm api={api} onDone={onSignedIn} onStepChange={setStep} />
        <Text style={styles.note}>
          同じメールアドレスでログインすれば、ほかのスマホやブラウザでも同じグループをひらけます。
        </Text>
      </FadeInView>
      {allowGuest ? (
        <FadeInView delay={140} style={styles.guest}>
          <DemoButton
            disabled={guestBusy}
            label={guestBusy ? 'はじめています' : 'メールなしでためす'}
            onPress={startAsGuest}
            testID="group-signin-guest"
            variant="quiet"
          />
          <Text style={styles.guestNote}>
            このブラウザだけで使えます。あとからメールアドレスを登録できます。
          </Text>
          {guestMessage ? (
            <DemoNotice role="alert" testID="group-signin-guest-error">
              {guestMessage}
            </DemoNotice>
          ) : null}
        </FadeInView>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  actions: { gap: space.xs, marginTop: space.md },
  body: { ...ui.type.body, color: ui.color.inkMuted, marginTop: space.sm },
  caption: { ...ui.type.captionStrong, color: ui.color.inkMuted, marginTop: 2 },
  content: {
    alignSelf: 'center',
    flexGrow: 1,
    justifyContent: 'center',
    maxWidth: 520,
    paddingHorizontal: space.lg,
    paddingVertical: space.lg,
    width: '100%',
  },
  field: { marginTop: space.md },
  fieldLabel: { ...ui.type.captionStrong, color: ui.color.inkMuted },
  guest: {
    alignItems: 'center',
    borderTopColor: ui.color.hairline,
    borderTopWidth: 1,
    marginTop: space.lg,
    paddingTop: space.sm,
  },
  guestNote: {
    ...ui.type.caption,
    color: ui.color.inkMuted,
    textAlign: 'center',
  },
  // 26px keeps the twelve characters on one line at 360px.
  headline: {
    ...ui.type.largeTitle,
    color: ui.color.ink,
    fontSize: 26,
    lineHeight: 32,
    marginTop: space.md,
  },
  hint: { ...ui.type.body, color: ui.color.inkMuted, marginTop: space.xs },
  input: {
    backgroundColor: ui.color.surface,
    borderColor: ui.color.hairline,
    borderRadius: 12,
    borderWidth: 1,
    color: ui.color.ink,
    ...ui.type.body,
    // 16px minimum: iOS Safari zooms the page into smaller inputs.
    fontSize: 16,
    lineHeight: 22,
    marginTop: 4,
    minHeight: 48,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  inputBig: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: 8,
    lineHeight: 34,
    minHeight: 60,
    textAlign: 'center',
  },
  inputFocused: { borderColor: ui.color.ink },
  invited: { ...ui.type.captionStrong, color: ui.color.inkMuted, marginTop: space.md },
  note: { ...ui.type.callout, color: ui.color.inkMuted, marginTop: space.md },
  sentTo: { ...ui.type.body, color: ui.color.ink },
  sentToAddress: { ...ui.type.bodyStrong },
  wordmark: { ...ui.type.largeTitle, color: ui.color.ink, fontSize: 34, lineHeight: 38 },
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
