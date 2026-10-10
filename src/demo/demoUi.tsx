import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { prototypeTokens } from '../theme/tokens';
import { Icon, type IconName } from '../ui/icons';
import { PressableScale, ui } from '../ui/kit';

const { space, type } = prototypeTokens;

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

const contentMaxWidth = 520;
// Height taken by header, segments, dock and paddings around the page canvas.
const reservedHeightWithDock = 300;
// Same, when the page cannot be edited and no dock is shown.
const reservedHeightWithoutDock = 150;

// Width of the 3:4 page canvas that leaves the whole editor on one screen.
export function fittedCanvasWidth(
  window: { height: number; width: number },
  docked: boolean,
) {
  const contentWidth = Math.min(window.width, contentMaxWidth) - 2 * space.lg;
  const reserved = docked ? reservedHeightWithDock : reservedHeightWithoutDock;
  return Math.max(200, Math.min(contentWidth, (window.height - reserved) * 0.75));
}

// Reader: leaves room for the title bar, the pager and the save button.
const reservedHeightInReader = 290;

export function fittedReaderWidth(window: { height: number; width: number }) {
  const contentWidth = Math.min(window.width, contentMaxWidth) - 2 * space.lg;
  return Math.max(200, Math.min(contentWidth, (window.height - reservedHeightInReader) * 0.75));
}

export const demoStyles = StyleSheet.create({
  // The page is plain white on every screen.
  screen: { backgroundColor: ui.color.canvas, flex: 1 },
  content: {
    alignSelf: 'center',
    maxWidth: 520,
    paddingBottom: space.xl,
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    width: '100%',
  },
  context: { color: color.textSecondary, ...type.context },
  title: { color: color.textPrimary, fontFamily: ui.font.display, ...type.stateTitle },
  themeTitle: {
    color: color.textPrimary,
    fontFamily: ui.font.display,
    marginTop: space.sm,
    ...type.theme,
  },
  body: { color: color.textSecondary, marginTop: space.sm, ...type.body },
  section: { marginTop: space.lg },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.md },
  card: {
    backgroundColor: demoColor.cardSurface,
    borderColor: demoColor.hairline,
    borderRadius: ui.radius.card,
    borderWidth: 1,
    marginTop: space.md,
    padding: space.md,
  },
  // Tools docked under the scrolling content, always in reach: a white bar
  // with a hairline above it, no shadow.
  dock: {
    backgroundColor: ui.color.canvas,
    borderTopColor: demoColor.hairline,
    borderTopWidth: 1,
  },
  dockInner: {
    alignSelf: 'center',
    gap: space.xs + 2,
    maxWidth: contentMaxWidth,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    width: '100%',
  },
  dockToolbar: { alignItems: 'center', flexDirection: 'row', gap: space.sm },
  dockSpacer: { flex: 1 },
  dockHint: { color: color.textSecondary, ...type.context, fontWeight: '400' },
  dockStickerControls: { alignItems: 'center', flexDirection: 'row', gap: space.xs },
  dockStickerButtons: { flex: 1, minWidth: 0 },
  dockStickerButtonsContent: { alignItems: 'center', gap: space.xs, paddingRight: space.md },
  dockStickerTray: { gap: space.sm, paddingRight: space.md },
  dockStickerTile: {
    alignItems: 'center',
    backgroundColor: ui.color.ink,
    borderRadius: ui.radius.tile,
    height: 60,
    justifyContent: 'center',
    width: 60,
  },
});

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    backgroundColor: demoColor.cardSurface,
    borderColor: demoColor.hairline,
    borderRadius: ui.radius.button,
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
    borderRadius: ui.radius.button,
    borderWidth: 1,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  iconButtonDark: { backgroundColor: 'rgba(255, 255, 255, 0.16)', borderColor: 'transparent' },
  notice: {
    backgroundColor: demoColor.notice,
    borderRadius: 12,
    marginTop: space.md,
    padding: space.md,
  },
  noticeText: { color: color.textPrimary, ...type.body },
});
