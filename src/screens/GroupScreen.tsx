import { StatusBar } from 'expo-status-bar';
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { groupMock, type GroupZine } from '../mocks/group';
import { prototypeTokens } from '../theme/tokens';

type GroupScreenProps = {
  onOpenCompletedZine?: () => void;
};

export function GroupScreen({
  onOpenCompletedZine = () => undefined,
}: GroupScreenProps) {
  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <ScrollView
        bounces={false}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heading} testID="group-overview-heading">
          <View
            accessibilityLabel={groupMock.groupColorAccessibilityLabel}
            accessibilityRole="image"
            accessible
            style={[styles.colorSwatch, { backgroundColor: groupMock.groupColor }]}
            testID="group-color"
          />
          <Text accessibilityRole="header" style={styles.groupName} testID="group-name">
            {groupMock.name}
          </Text>
        </View>

        <Section title="Active Member" testID="group-members">
          <View accessibilityRole="list" style={styles.memberList}>
            {groupMock.members.map((member) => (
              <Text accessibilityRole="text" key={member.id} style={styles.memberName}>
                {member.name}
              </Text>
            ))}
          </View>
        </Section>

        <Section title={groupMock.progress.title} testID="group-progress">
          <View
            accessibilityLabel={groupMock.progress.accessibilityLabel}
            accessibilityRole="summary"
            accessible
            style={styles.progressSummary}
          >
            <Text style={styles.progressText}>{groupMock.progress.summary}</Text>
          </View>
        </Section>

        <Section title="今日のPhoto Post" testID="group-photo-grid">
          <View accessibilityRole="list" style={styles.photoGrid}>
            {groupMock.photoPosts.map((post) => (
              <View
                accessibilityLabel={post.accessibilityLabel}
                accessibilityRole="image"
                accessible
                key={post.id}
                style={styles.photoPlaceholder}
                testID={`group-photo-placeholder-${post.id}`}
              >
                <Text style={styles.photoPlaceholderLabel}>Photo placeholder</Text>
              </View>
            ))}
          </View>
        </Section>

        <Section title="Current ZINE" testID="group-current-zines">
          {groupMock.zines.map((zine) => (
            <ZineRow
              key={zine.id}
              onOpenCompletedZine={onOpenCompletedZine}
              zine={zine}
            />
          ))}
        </Section>
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({
  children,
  title,
  testID,
}: {
  children: React.ReactNode;
  title: string;
  testID: string;
}) {
  return (
    <View style={styles.section} testID={testID}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>
        {title}
      </Text>
      {children}
    </View>
  );
}

function ZineRow({
  onOpenCompletedZine,
  zine,
}: {
  onOpenCompletedZine: () => void;
  zine: GroupZine;
}) {
  const isCompleted = zine.status === 'completed';

  return (
    <View style={styles.zineRow} testID={`group-zine-${zine.status}`}>
      <View style={styles.zineInfo}>
        <Text style={styles.zineTitle}>{zine.title}</Text>
        <Text style={styles.zineStatus}>{zine.statusLabel}</Text>
      </View>
      <Pressable
        accessibilityHint={zine.readerAvailabilityHint}
        accessibilityLabel={`${zine.title}。${zine.readerAvailabilityLabel}`}
        accessibilityRole="button"
        accessibilityState={{ disabled: !isCompleted }}
        disabled={!isCompleted}
        onPress={isCompleted ? onOpenCompletedZine : undefined}
        style={({ pressed }) => [
          styles.readerAction,
          !isCompleted && styles.readerActionDisabled,
          pressed && isCompleted && styles.readerActionPressed,
        ]}
        testID={`group-zine-reader-${zine.status}`}
      >
        <Text style={styles.readerActionLabel}>{zine.readerAvailabilityLabel}</Text>
      </Pressable>
    </View>
  );
}

const { color, radius, space, type } = prototypeTokens;

const styles = StyleSheet.create({
  safeArea: { backgroundColor: color.todayThemeSurface, flex: 1 },
  content: { paddingBottom: space.xl, paddingHorizontal: space.lg },
  heading: { alignItems: 'center', paddingBottom: space.xl, paddingTop: space.lg },
  colorSwatch: { borderRadius: 999, height: 40, marginBottom: space.sm, width: 40 },
  groupName: { color: color.textPrimary, flexShrink: 1, textAlign: 'center', ...type.theme },
  section: { paddingBottom: space.xl },
  sectionTitle: { color: color.textPrimary, marginBottom: space.sm, ...type.stateTitle },
  memberList: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  memberName: { backgroundColor: color.onActionPrimary, borderRadius: radius.action, color: color.textPrimary, paddingHorizontal: space.md, paddingVertical: space.sm, ...type.body },
  progressSummary: { backgroundColor: color.onActionPrimary, borderRadius: radius.action, padding: space.md },
  progressText: { color: color.textPrimary, ...type.body },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  photoPlaceholder: { alignItems: 'center', aspectRatio: 1, backgroundColor: color.textSecondary, borderRadius: radius.action, justifyContent: 'center', width: '31%' },
  photoPlaceholderLabel: { color: color.onActionPrimary, textAlign: 'center', ...type.context },
  zineRow: { borderTopColor: color.textSecondary, borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: space.md },
  zineInfo: { paddingBottom: space.sm },
  zineTitle: { color: color.textPrimary, ...type.body },
  zineStatus: { color: color.textSecondary, marginTop: space.xs, ...type.context },
  readerAction: { alignItems: 'center', alignSelf: 'flex-start', backgroundColor: color.actionPrimary, borderRadius: radius.action, justifyContent: 'center', minHeight: 48, paddingHorizontal: space.md, paddingVertical: space.sm },
  readerActionDisabled: { backgroundColor: color.textSecondary },
  readerActionPressed: { backgroundColor: color.actionPressed },
  readerActionLabel: { color: color.onActionPrimary, textAlign: 'center', ...type.action },
});
