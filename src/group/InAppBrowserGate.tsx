import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { DemoButton, DemoNotice, demoStyles } from '../demo/demoUi';
import { ui } from '../ui/kit';
import {
  detectInAppBrowser,
  externalBrowserLink,
  lineExternalParam,
  withLineExternalParam,
  type InAppBrowser,
} from './inAppBrowser';

type Detected = { browser: InAppBrowser; href: string; userAgent: string };

function readDetected(): Detected | undefined {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') return undefined;
  const browser = detectInAppBrowser(navigator.userAgent);
  return browser
    ? { browser, href: window.location.href, userAgent: navigator.userAgent }
    : undefined;
}

// Shown instead of the app when the page was opened inside a chat or social
// app. The person can leave for Safari / Chrome, or go on where they are.
export function InAppBrowserGate({ children }: { children: ReactNode }) {
  const [detected] = useState(readDetected);
  const [dismissed, setDismissed] = useState(false);
  const [copied, setCopied] = useState<'idle' | 'copied' | 'failed'>('idle');

  // LINE leaves its own browser by itself when the address carries its
  // parameter; ask once, and only if the link did not have it yet.
  useEffect(() => {
    if (!detected || detected.browser !== 'line') return;
    if (new URL(detected.href).searchParams.has(lineExternalParam)) return;
    const next = withLineExternalParam(detected.href);
    if (next) window.location.replace(next);
  }, [detected]);

  if (!detected || dismissed) return <>{children}</>;

  const link = externalBrowserLink(detected.href, detected.userAgent);

  const copy = () => {
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    if (!clipboard) {
      setCopied('failed');
      return;
    }
    clipboard.writeText(detected.href).then(
      () => setCopied('copied'),
      () => setCopied('failed'),
    );
  };

  return (
    <ScrollView
      contentContainerStyle={[demoStyles.content, styles.content]}
      style={demoStyles.screen}
      testID="group-inapp-gate"
    >
      <Text accessibilityRole="header" style={styles.title}>
        SafariかChromeでひらいてください
      </Text>
      <Text style={styles.body}>
        いまは、アプリの中のブラウザでひらいています。このままだと、ホーム画面への追加や通知が使えません。
      </Text>
      <View style={styles.actions}>
        {link ? (
          <DemoButton
            label="ブラウザでひらく"
            onPress={() => {
              window.location.href = link;
            }}
            testID="group-inapp-open"
            variant="primary"
          />
        ) : null}
        <DemoButton icon="link" label="リンクをコピー" onPress={copy} testID="group-inapp-copy" />
      </View>
      {copied === 'copied' ? (
        <DemoNotice testID="group-inapp-copied">
          コピーしました。SafariかChromeのアドレス欄に貼りつけてください。
        </DemoNotice>
      ) : null}
      {copied === 'failed' ? (
        <DemoNotice role="alert">コピーできませんでした。</DemoNotice>
      ) : null}
      <Text style={styles.note}>
        ボタンでひらかないときは、画面のすみにあるメニュー（…や共有のマーク）から「ブラウザでひらく」をえらんでください。
      </Text>
      <View style={styles.dismiss}>
        <DemoButton
          label="このままつづける"
          onPress={() => setDismissed(true)}
          testID="group-inapp-continue"
          variant="quiet"
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  actions: { gap: 10, marginTop: 24 },
  body: { color: ui.color.inkMuted, marginTop: 12, ...ui.type.body },
  content: { paddingTop: 72 },
  dismiss: { alignItems: 'center', marginTop: 32 },
  note: { color: ui.color.inkMuted, marginTop: 20, ...ui.type.caption },
  title: { color: ui.color.ink, ...ui.type.largeTitle },
});
