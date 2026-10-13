import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '../ui/icons';
import { Avatar, PopInView, ui } from '../ui/kit';
import {
  reactionEmojis,
  reactionNames,
  type ReactionEmoji,
} from './groupReactions';

export type ReactionChip = {
  avatarUri: string | undefined;
  emoji: ReactionEmoji;
  memberId: string;
  name: string;
};

// Under one post: who reacted with what, and a control to leave, change or
// take back one's own reaction. Nothing is counted.
export function ReactionRow({
  chips,
  disabled,
  onSet,
  own,
}: {
  chips: readonly ReactionChip[];
  disabled: boolean;
  // undefined takes the reaction back.
  onSet: (emoji: ReactionEmoji | undefined) => void;
  own: ReactionEmoji | undefined;
}) {
  const [open, setOpen] = useState(false);

  const choose = (emoji: ReactionEmoji) => {
    setOpen(false);
    onSet(emoji === own ? undefined : emoji);
  };

  return (
    <View testID="group-reactions">
      <View style={styles.row}>
        <Pressable
          accessibilityLabel={
            own ? `リアクションを変える。いまは${reactionNames[own]}` : 'リアクションする'
          }
          accessibilityRole="button"
          accessibilityState={{ disabled, expanded: open }}
          disabled={disabled}
          hitSlop={6}
          onPress={() => setOpen((value) => !value)}
          style={({ pressed }) => [
            styles.add,
            own ? styles.addOwn : null,
            pressed ? styles.pressed : null,
          ]}
          testID="group-reaction-toggle"
        >
          {own ? (
            <Text style={styles.emoji}>{own}</Text>
          ) : (
            <Icon color={ui.color.inkMuted} name="plus" size={16} />
          )}
          {own ? null : <Text style={styles.addLabel}>リアクション</Text>}
        </Pressable>
        {chips.map((chip) => (
          <View
            accessibilityLabel={`${chip.name}さん、${reactionNames[chip.emoji]}`}
            accessible
            key={chip.memberId}
            style={styles.chip}
            testID="group-reaction-chip"
          >
            <Avatar name={chip.name} seed={chip.memberId} size={20} uri={chip.avatarUri} />
            <Text style={styles.chipEmoji}>{chip.emoji}</Text>
          </View>
        ))}
      </View>
      {open ? (
        <PopInView>
          <View accessibilityRole="menu" style={styles.picker} testID="group-reaction-picker">
            {reactionEmojis.map((emoji) => (
              <Pressable
                accessibilityLabel={
                  emoji === own ? `${reactionNames[emoji]}をとりけす` : reactionNames[emoji]
                }
                accessibilityRole="button"
                accessibilityState={{ selected: emoji === own }}
                key={emoji}
                onPress={() => choose(emoji)}
                style={({ pressed }) => [
                  styles.option,
                  emoji === own ? styles.optionOwn : null,
                  pressed ? styles.pressed : null,
                ]}
                testID="group-reaction-option"
              >
                <Text style={styles.optionEmoji}>{emoji}</Text>
              </Pressable>
            ))}
          </View>
        </PopInView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  add: {
    alignItems: 'center',
    borderColor: ui.color.hairline,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: 4,
    height: 32,
    justifyContent: 'center',
    minWidth: 44,
    paddingHorizontal: 10,
  },
  addLabel: { color: ui.color.inkMuted, ...ui.type.caption },
  addOwn: { borderColor: ui.color.accent, borderWidth: 1 },
  chip: { alignItems: 'center', flexDirection: 'row', gap: 2, height: 32 },
  chipEmoji: { fontSize: 15, lineHeight: 20 },
  emoji: { fontSize: 16, lineHeight: 20 },
  option: {
    alignItems: 'center',
    borderRadius: 22,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  optionEmoji: { fontSize: 24, lineHeight: 30 },
  optionOwn: { backgroundColor: ui.color.accentSoft },
  picker: {
    alignSelf: 'flex-start',
    borderColor: ui.color.hairline,
    borderRadius: 26,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    marginTop: 8,
    paddingHorizontal: 4,
    paddingVertical: 3,
  },
  pressed: { opacity: 0.6 },
  row: { alignItems: 'center', columnGap: 10, flexDirection: 'row', flexWrap: 'wrap', rowGap: 4 },
});
