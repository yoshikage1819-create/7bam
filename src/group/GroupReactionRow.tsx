import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '../ui/icons';
import { Avatar, ui } from '../ui/kit';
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
    <View style={styles.root} testID="group-reactions">
      {/* The choices float over the post, so opening them moves nothing. */}
      {open ? (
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
              <Text allowFontScaling={false} style={styles.optionEmoji}>
                {emoji}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <View style={styles.row}>
        <Pressable
          accessibilityLabel={
            own ? `リアクションを変える。いまは${reactionNames[own]}` : 'リアクションする'
          }
          accessibilityRole="button"
          accessibilityState={{ disabled, expanded: open }}
          disabled={disabled}
          onPress={() => setOpen((value) => !value)}
          style={({ pressed }) => [styles.addTarget, pressed ? styles.pressed : null]}
          testID="group-reaction-toggle"
        >
          {/* A 44 pt target around a smaller pill; the web has no hitSlop. */}
          <View style={[styles.add, own ? styles.addOwn : null]}>
            {/* The same width with or without a reaction, so the row stays put. */}
            <View style={styles.addMark}>
              {own ? (
                <Text allowFontScaling={false} style={styles.emoji}>
                  {own}
                </Text>
              ) : (
                <Icon color={ui.color.inkMuted} name="plus" size={16} />
              )}
            </View>
            <Text style={styles.addLabel}>リアクション</Text>
          </View>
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
            <Text allowFontScaling={false} style={styles.chipEmoji}>
              {chip.emoji}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  add: {
    alignItems: 'center',
    borderColor: ui.color.hairline,
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 4,
    height: 32,
    paddingHorizontal: 10,
  },
  addLabel: { color: ui.color.inkMuted, ...ui.type.caption },
  addMark: { alignItems: 'center', height: 20, justifyContent: 'center', width: 20 },
  addOwn: { borderColor: ui.color.accent },
  addTarget: { justifyContent: 'center', minHeight: 44 },
  chip: { alignItems: 'center', flexDirection: 'row', gap: 2, height: 32 },
  chipEmoji: { fontSize: 15, height: 20, lineHeight: 20, textAlign: 'center', width: 20 },
  emoji: { fontSize: 15, height: 20, lineHeight: 20, textAlign: 'center', width: 20 },
  option: {
    alignItems: 'center',
    borderRadius: 22,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  // A fixed box and no font scaling: emoji glyphs differ in size per platform.
  optionEmoji: { fontSize: 24, height: 32, lineHeight: 32, textAlign: 'center', width: 32 },
  optionOwn: { backgroundColor: ui.color.accentSoft },
  picker: {
    backgroundColor: ui.color.surface,
    borderColor: ui.color.hairline,
    borderRadius: 26,
    borderWidth: 1,
    bottom: 46,
    flexDirection: 'row',
    left: 0,
    paddingHorizontal: 4,
    paddingVertical: 3,
    position: 'absolute',
    zIndex: 2,
  },
  pressed: { opacity: 0.6 },
  root: { position: 'relative', zIndex: 1 },
  row: {
    alignItems: 'center',
    columnGap: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    minHeight: 44,
    rowGap: 4,
  },
});
