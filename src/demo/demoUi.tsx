import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { prototypeTokens } from '../theme/tokens';
import { Icon, type IconName } from '../ui/icons';
import { PressableScale, ui } from '../ui/kit';

const { radius, space, type } = prototypeTokens;

// The friends demo uses the demo visual language from src/ui/kit instead of
// the provisional prototype surface colors.
const color = {
  ...prototypeTokens.color,
  actionPrimary: ui.color.ink,
  textPrimary: ui.color.ink,
  textSecondary: ui.color.inkMuted,
  todayThemeSurface: ui.color.canvas,
} as const;

// Demo-only surface values layered on the provisional prototype tokens.
// They do not confirm a brand palette.
export const demoColor = {
  ...color,
  cardSurface: ui.color.surface,
  hairline: ui.color.hairline,
  notice: ui.color.surfaceSunken,
} as const;

export function DemoButton({
  accessibilityHint,
  accessibilityLabel,
  disabled = false,
  icon,
  label,
  onPress,
  selected,
  testID,
  variant = 'secondary',
}: {
  accessibilityHint?: string;
  // Spoken instead of `label` when the visible text is only a symbol.
  accessibilityLabel?: string;
  disabled?: boolean;
  icon?: IconName;
  label: string;
  onPress: () => void;
  selected?: boolean;
  testID: string;
  variant?: 'primary' | 'secondary' | 'quiet';
}) {
  const filled = variant === 'primary' || Boolean(selected);
  return (
    <PressableScale
      accessibilityHint={accessibilityHint}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityRole="button"
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        filled ? styles.buttonPrimary : null,
        variant === 'quiet' && !filled ? styles.buttonQuiet : null,
        disabled ? styles.buttonDisabled : null,
      ]}
      testID={testID}
    >
      {icon ? (
        <Icon color={filled ? color.onActionPrimary : color.textPrimary} name={icon} size={20} />
      ) : null}
      <Text style={[styles.buttonLabel, filled ? styles.buttonLabelPrimary : null]}>
        {label}
      </Text>
    </PressableScale>
  );
}

// Round icon-only control. The label is read by screen readers only.
export function DemoIconButton({
  accessibilityHint,
  disabled = false,
  icon,
  label,
  onPress,
  selected,
  testID,
  tone = 'light',
}: {
  accessibilityHint?: string;
  disabled?: boolean;
  icon: IconName;
  label: string;
  onPress: () => void;
  selected?: boolean;
  testID: string;
  tone?: 'dark' | 'light';
}) {
  const filled = Boolean(selected);
  return (
    <PressableScale
      accessibilityHint={accessibilityHint}
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      pressedScale={0.9}
      style={[
        styles.iconButton,
        tone === 'dark' ? styles.iconButtonDark : null,
        filled ? styles.buttonPrimary : null,
        disabled ? styles.buttonDisabled : null,
      ]}
      testID={testID}
    >
      <Icon
        color={filled || tone === 'dark' ? color.onActionPrimary : color.textPrimary}
        name={icon}
        size={22}
      />
    </PressableScale>
  );
}

export function DemoNotice({
  children,
  role = 'text',
  testID,
}: {
  children: ReactNode;
  role?: 'alert' | 'text';
  testID?: string;
}) {
  return (
    <View
      accessibilityLiveRegion={role === 'alert' ? 'assertive' : 'polite'}
      accessibilityRole={role}
      style={styles.notice}
      testID={testID}
    >
      <Text style={styles.noticeText}>{children}</Text>
    </View>
  );
}

export const demoStyles = StyleSheet.create({
  screen: { backgroundColor: color.todayThemeSurface, flex: 1 },
  content: {
    alignSelf: 'center',
    maxWidth: 520,
    paddingBottom: space.xl,
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    width: '100%',
  },
  context: { color: color.textSecondary, ...type.context },
  title: { color: color.textPrimary, ...type.stateTitle },
  themeTitle: { color: color.textPrimary, marginTop: space.sm, ...type.theme },
  body: { color: color.textSecondary, marginTop: space.sm, ...type.body },
  section: { marginTop: space.lg },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.md },
  card: {
    backgroundColor: demoColor.cardSurface,
    borderRadius: ui.radius.card,
    marginTop: space.md,
    padding: space.md,
    ...ui.shadow.card,
  },
});

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    backgroundColor: demoColor.cardSurface,
    borderColor: demoColor.hairline,
    borderRadius: ui.radius.chip,
    borderWidth: 1,
    flexDirection: 'row',
    gap: space.xs,
    justifyContent: 'center',
    minHeight: 48,
    minWidth: 48,
    paddingHorizontal: space.md + 4,
    paddingVertical: space.sm,
  },
  buttonPrimary: { backgroundColor: color.actionPrimary, borderColor: color.actionPrimary },
  buttonQuiet: { backgroundColor: 'transparent', borderColor: 'transparent' },
  buttonDisabled: { opacity: 0.35 },
  buttonLabel: { color: color.textPrimary, fontSize: 15, fontWeight: '700', lineHeight: 22 },
  buttonLabelPrimary: { color: color.onActionPrimary },
  iconButton: {
    alignItems: 'center',
    backgroundColor: demoColor.cardSurface,
    borderColor: demoColor.hairline,
    borderRadius: 24,
    borderWidth: 1,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  iconButtonDark: { backgroundColor: 'rgba(255, 255, 255, 0.16)', borderColor: 'transparent' },
  notice: {
    backgroundColor: demoColor.notice,
    borderRadius: radius.action + 2,
    marginTop: space.md,
    padding: space.md,
  },
  noticeText: { color: color.textPrimary, ...type.body },
});
