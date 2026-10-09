import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  localPreviewMock,
  localPreviewScreens,
  type LocalPreviewScreen,
} from '../mocks/preview';
import { prototypeTokens } from '../theme/tokens';

type LocalPreviewSwitcherProps = {
  onSelectScreen: (screen: LocalPreviewScreen) => void;
  onSelectState: (stateId: string) => void;
  screen: LocalPreviewScreen;
  selectedStateId?: string;
  stateIds: readonly string[];
};

// Development-only chrome. The dashed border and title keep it visually
// separate from the Product screen rendered above it.
export function LocalPreviewSwitcher({
  onSelectScreen,
  onSelectState,
  screen,
  selectedStateId,
  stateIds,
}: LocalPreviewSwitcherProps) {
  return (
    <SafeAreaView style={styles.safeArea} testID="local-preview-switcher">
      <View
        accessibilityLabel={localPreviewMock.accessibilityLabel}
        accessibilityRole="summary"
        accessible
      >
        <Text style={styles.title}>{localPreviewMock.title}</Text>
      </View>
      <ScrollView
        contentContainerStyle={styles.row}
        horizontal
        showsHorizontalScrollIndicator={false}
        testID="local-preview-screens"
      >
        {localPreviewScreens.map(({ id, label }) => (
          <PreviewChip
            hint={localPreviewMock.screenHint}
            key={id}
            label={label}
            onPress={() => onSelectScreen(id)}
            selected={id === screen}
            testID={`local-preview-screen-${id}`}
          />
        ))}
      </ScrollView>
      <ScrollView
        contentContainerStyle={styles.row}
        horizontal
        showsHorizontalScrollIndicator={false}
        testID="local-preview-states"
      >
        {stateIds.map((id) => (
          <PreviewChip
            hint={localPreviewMock.stateHint}
            key={id}
            label={id}
            onPress={() => onSelectState(id)}
            selected={id === selectedStateId}
            testID={`local-preview-state-${id}`}
          />
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

function PreviewChip({
  hint,
  label,
  onPress,
  selected,
  testID,
}: {
  hint: string;
  label: string;
  onPress: () => void;
  selected: boolean;
  testID: string;
}) {
  return (
    <Pressable
      accessibilityHint={hint}
      accessibilityLabel={`Local preview: ${label}`}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected ? styles.chipSelected : null]}
      testID={testID}
    >
      <Text style={[styles.chipLabel, selected ? styles.chipLabelSelected : null]}>
        {selected ? `● ${label}` : label}
      </Text>
    </Pressable>
  );
}

const { color, radius, space, type } = prototypeTokens;

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: color.onActionPrimary,
    borderColor: color.textPrimary,
    borderStyle: 'dashed',
    borderTopWidth: 2,
  },
  title: {
    color: color.textSecondary,
    paddingHorizontal: space.md,
    paddingTop: space.xs,
    ...type.context,
  },
  row: { paddingHorizontal: space.md, paddingVertical: space.xs },
  chip: {
    alignItems: 'center',
    borderColor: color.textPrimary,
    borderRadius: radius.action,
    borderWidth: 1,
    justifyContent: 'center',
    marginRight: space.sm,
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: space.md,
  },
  chipSelected: { backgroundColor: color.actionPrimary },
  chipLabel: { color: color.textPrimary, ...type.context },
  chipLabelSelected: { color: color.onActionPrimary },
});
