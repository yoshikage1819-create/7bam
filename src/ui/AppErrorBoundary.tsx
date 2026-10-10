import { Component, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { ui } from './kit';

type Props = { children: ReactNode };
type State = { failed: boolean };

// Last line of defence: an unexpected error shows a way back instead of a
// blank page. Saved photos and ZINEs are not touched by reloading.
export class AppErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  private readonly reload = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.location.reload();
      return;
    }
    this.setState({ failed: false });
  };

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <View accessibilityRole="alert" style={styles.screen} testID="app-error">
        <Text style={styles.title}>うまく表示できませんでした</Text>
        <Text style={styles.body}>
          もう一度ひらくと直ることがあります。保存した写真やZINEは消えません。
        </Text>
        <Pressable
          accessibilityLabel="もう一度ひらく"
          accessibilityRole="button"
          onPress={this.reload}
          style={styles.button}
          testID="app-error-reload"
        >
          <Text style={styles.buttonLabel}>もう一度ひらく</Text>
        </Pressable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  body: {
    color: ui.color.inkMuted,
    fontSize: 16,
    lineHeight: 24,
    marginTop: 10,
    maxWidth: 360,
    textAlign: 'center',
  },
  button: {
    alignItems: 'center',
    backgroundColor: ui.color.ink,
    borderRadius: ui.radius.button,
    justifyContent: 'center',
    marginTop: 24,
    minHeight: 48,
    paddingHorizontal: 28,
  },
  buttonLabel: { color: ui.color.onInk, fontSize: 15, fontWeight: '700', lineHeight: 22 },
  screen: {
    alignItems: 'center',
    backgroundColor: ui.color.canvas,
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  title: { color: ui.color.ink, fontSize: 22, fontWeight: '700', lineHeight: 30 },
});
