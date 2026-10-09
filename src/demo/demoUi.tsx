import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { prototypeTokens } from '../theme/tokens';

const { color, radius, space, type } = prototypeTokens;

// Demo-only surface values layered on the provisional prototype tokens.
// They do not confirm a brand palette.
export const demoColor = {
  ...color,
  cardSurface: '#FFFFFF',
  hairline: '#B9B3A6',
  notice: '#F4EFE4',
} as const;

export function DemoButton({
  accessibilityHint,
  disabled = false,
  label,
  onPress,
  selected,
  testID,
  variant = 'secondary',
}: {
  accessibilityHint?: string;
  disabled?: boolean;
  label: string;
  onPress: () => void;
  selected?: boolean;
  testID: string;
  variant?: 'primary' | 'secondary' | 'quiet';
}) {
  return (
    <Pressable
      accessibilityHint={accessibilityHint}
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === 'primary' ? styles.buttonPrimary : null,
        variant === 'quiet' ? styles.buttonQuiet : null,
        selected ? styles.buttonPrimary : null,
        pressed && !disabled ? styles.buttonPressed : null,
        disabled ? styles.buttonDisabled : null,
      ]}
      testID={testID}
    >
      <Text
        style={[
          styles.buttonLabel,
          variant === 'primary' || selected ? styles.buttonLabelPrimary : null,
        ]}
      >
        {label}
      </Text>
    </Pressable>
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
    borderRadius: radius.action,
    marginTop: space.md,
    padding: space.md,
  },
});

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    borderColor: color.textPrimary,
    borderRadius: radius.action,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 48,
    minWidth: 48,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  buttonPrimary: { backgroundColor: color.actionPrimary },
  buttonQuiet: { borderColor: 'transparent' },
  buttonPressed: { opacity: 0.7 },
  buttonDisabled: { opacity: 0.35 },
  buttonLabel: { color: color.textPrimary, ...type.body, fontWeight: '600' },
  buttonLabelPrimary: { color: color.onActionPrimary },
  notice: {
    backgroundColor: demoColor.notice,
    borderRadius: radius.action,
    marginTop: space.md,
    padding: space.md,
  },
  noticeText: { color: color.textPrimary, ...type.body },
});
