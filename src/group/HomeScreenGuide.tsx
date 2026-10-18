import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { DemoButton, demoStyles } from '../demo/demoUi';
import { Icon } from '../ui/icons';
import { FadeInView, ui } from '../ui/kit';
import { guideSteps, manifestOpeningAt, type GuidePlatform, type WebManifest } from './homeScreenGuideLogic';

// A Home Screen app keeps its own storage on iPhone, so the invite in this
// link would be lost there. While the guide is open, the page's manifest is
// swapped for a copy that opens at the invite link; Safari reads it when the
// person adds the page.
function useInviteManifest(enabled: boolean) {
  useEffect(() => {
    if (!enabled || typeof document === 'undefined' || typeof fetch !== 'function') return;
    const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (!link) return;
    const original = link.href;
    let cancelled = false;
    fetch(original)
      .then((response) => response.json())
      .then((manifest: unknown) => {
        if (cancelled || typeof manifest !== 'object' || manifest === null) return;
        const next = manifestOpeningAt(manifest as WebManifest, original, window.location.href);
        if (!next) return;
        link.href = `data:application/manifest+json,${encodeURIComponent(JSON.stringify(next))}`;
      })
      .catch(() => {
        // The plain manifest stays; the invite can still be pasted in the app.
      });
    return () => {
      cancelled = true;
      link.href = original;
    };
  }, [enabled]);
}

// Shown before sign-up on a phone that opened the page in its browser: add it
// to the Home Screen first, then sign up from there.
export function HomeScreenGuide({
  invited,
  onContinue,
  platform,
}: {
  invited: boolean;
  // Signing up here in the browser instead.
  onContinue: () => void;
  platform: GuidePlatform;
}) {
  useInviteManifest(invited && platform === 'ios');
  const steps = guideSteps(platform);
  return (
    <ScrollView
      contentContainerStyle={[demoStyles.content, styles.content]}
      style={demoStyles.screen}
      testID="group-home-guide"
    >
      <StatusBar style="dark" />
      <FadeInView>
        <View style={styles.wordmarkRow}>
          <Text accessibilityLabel="7bam" style={styles.wordmark}>
            7bam
          </Text>
          <View style={styles.wordmarkDot} />
        </View>
        {invited ? <Text style={styles.invited}>招待が届いています</Text> : null}
        <Text accessibilityRole="header" style={styles.headline}>
          まず、ホーム画面に追加
        </Text>
        <Text style={styles.body}>
          ホーム画面からひらくと、アプリのように使えて、通知も届きます。
          {invited ? '招待は、ホーム画面からひらいたあとも引きつがれます。' : ''}
        </Text>
      </FadeInView>
      <View style={styles.steps} testID="group-home-guide-steps">
        {steps.map((step, index) => (
          <FadeInView delay={80 + index * 40} key={step.icon}>
            <View
              accessibilityLabel={`${index + 1}. ${step.text}`}
              accessible
              style={styles.step}
              testID="group-home-guide-step"
            >
              <Text style={styles.number}>{index + 1}</Text>
              <View style={styles.stepIcon}>
                <Icon color={ui.color.ink} name={step.icon} size={22} />
              </View>
              <Text style={styles.stepText}>{step.text}</Text>
            </View>
          </FadeInView>
        ))}
      </View>
      <FadeInView delay={260}>
        <View style={styles.continue}>
          <DemoButton
            label="追加しないで、このまま登録する"
            onPress={onContinue}
            testID="group-home-guide-continue"
            variant="quiet"
          />
          <Text style={styles.note}>
            あとから追加したときは、同じメールアドレスでログインしてください。
          </Text>
        </View>
      </FadeInView>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { ...ui.type.body, color: ui.color.inkMuted, marginTop: 8 },
  content: { paddingTop: 48 },
  continue: { alignItems: 'center', marginTop: 28 },
  headline: { ...ui.type.largeTitle, color: ui.color.ink, fontSize: 26, lineHeight: 32, marginTop: 16 },
  invited: { ...ui.type.captionStrong, color: ui.color.inkMuted, marginTop: 16 },
  note: { ...ui.type.caption, color: ui.color.inkMuted, marginTop: 4, textAlign: 'center' },
  number: { ...ui.type.bodyStrong, color: ui.color.inkMuted, width: 16 },
  step: {
    alignItems: 'center',
    borderTopColor: ui.color.hairline,
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: 10,
    minHeight: 56,
    paddingVertical: 12,
  },
  stepIcon: {
    alignItems: 'center',
    backgroundColor: ui.color.surface,
    borderColor: ui.color.hairline,
    borderRadius: 10,
    borderWidth: 1,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  stepText: { ...ui.type.body, color: ui.color.ink, flex: 1 },
  steps: { marginTop: 24 },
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
