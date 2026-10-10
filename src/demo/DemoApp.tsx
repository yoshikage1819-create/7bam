import { StatusBar } from 'expo-status-bar';
import {
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import type { PageDecorationSnapshot } from '../stickers/stickerSchema';
import { prototypeTokens } from '../theme/tokens';
import { Icon, type IconName } from '../ui/icons';
import {
  Avatar,
  Chip,
  Confetti,
  FadeInView,
  PopInView,
  PressableScale,
  ProgressSegments,
  Toast,
  ui,
} from '../ui/kit';
import { DemoEditor } from './DemoEditor';
import { DemoPageCanvas } from './DemoPageCanvas';
import { SavePageImageButton } from './SavePageImageButton';
import {
  createInitialDemoState,
  demoMaxPhotos,
  demoProfileNameMaxLength,
  demoZineMaxPages,
  isPhotoReferenced,
  localDateKey,
  reduceDemoState,
  restoreDemoState,
  themeForLocalDate,
  type DemoAction,
  type DemoPhoto,
  type DemoState,
  type DemoZine,
} from './demoState';
import { loadDemoState, saveDemoState } from './demoStorage';
import { DemoButton, DemoNotice, demoColor, demoStyles } from './demoUi';
import {
  createSamplePhoto,
  isPhotoSourceAvailable,
  pickPhoto,
} from './photoSource';

type DemoRoute =
  | { name: 'today' }
  | { name: 'photos' }
  | { name: 'zines' }
  | { name: 'editor'; zineId: string }
  | { name: 'reader'; zineId: string };

type RootAction = DemoAction | { state: DemoState; type: 'hydrate' };

function reduceRoot(state: DemoState, action: RootAction): DemoState {
  return action.type === 'hydrate' ? action.state : reduceDemoState(state, action);
}

function createId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function buildCreateZineAction(photoIds: readonly string[]) {
  const createdAtMs = Date.now();
  const localDate =
    localDateKey(createdAtMs, new Date(createdAtMs).getTimezoneOffset()) ?? '';
  return {
    createdAtMs,
    id: createId('zine'),
    photoIds,
    title: `${formatLocalDate(localDate)}のZINE`,
    type: 'create-zine',
  } as const;
}

function formatLocalDate(localDate: string) {
  const [, month, day] = localDate.split('-');
  return `${Number(month)}月${Number(day)}日`;
}

export function DemoApp() {
  const [state, dispatch] = useReducer(reduceRoot, undefined, createInitialDemoState);
  const [loadStatus, setLoadStatus] = useState<'loading' | 'ready' | 'error'>(
    'loading',
  );
  const [saveFailed, setSaveFailed] = useState(false);
  const [route, setRoute] = useState<DemoRoute>({ name: 'today' });

  const load = useCallback(() => {
    loadDemoState().then(
      (stored) => {
        dispatch({ state: restoreDemoState(stored), type: 'hydrate' });
        setLoadStatus('ready');
      },
      () => setLoadStatus('error'),
    );
  }, []);

  useEffect(load, [load]);

  const retryLoad = () => {
    setLoadStatus('loading');
    load();
  };

  useEffect(() => {
    if (loadStatus !== 'ready') return;
    saveDemoState(state).then(
      () => setSaveFailed(false),
      () => setSaveFailed(true),
    );
  }, [loadStatus, state]);

  const handleSaveDecoration = useCallback(
    (zineId: string, pageId: string, decoration: PageDecorationSnapshot) => {
      dispatch({ decoration, pageId, type: 'save-page-decoration', zineId });
    },
    [],
  );

  if (loadStatus === 'loading') {
    return (
      <View
        accessibilityLabel="デモを読みこんでいます"
        accessibilityRole="progressbar"
        accessible
        style={[demoStyles.screen, styles.centered]}
        testID="demo-loading"
      >
        <ActivityIndicator color={demoColor.actionPrimary} size="large" />
      </View>
    );
  }

  if (loadStatus === 'error') {
    return (
      <View style={[demoStyles.screen, styles.centered]} testID="demo-load-error">
        <DemoNotice role="alert">
          この端末に保存したデータを読みこめませんでした。保存済みのデータは変更していません。
        </DemoNotice>
        <View style={demoStyles.row}>
          <DemoButton
            label="もう一度読みこむ"
            onPress={retryLoad}
            testID="demo-load-retry"
            variant="primary"
          />
        </View>
      </View>
    );
  }

  if (!state.profileName) {
    return (
      <Welcome
        onStart={(name) => dispatch({ name, type: 'set-profile-name' })}
      />
    );
  }

  const routeZine =
    route.name === 'editor' || route.name === 'reader'
      ? state.zines.find((zine) => zine.id === route.zineId)
      : undefined;

  if (route.name === 'editor' && routeZine?.status === 'editing') {
    return (
      <DemoEditor
        key={routeZine.id}
        onBack={() => setRoute({ name: 'zines' })}
        onComplete={() => {
          dispatch({
            completedAtMs: Date.now(),
            type: 'complete-zine',
            zineId: routeZine.id,
          });
          setRoute({ name: 'reader', zineId: routeZine.id });
        }}
        onRename={(title) =>
          dispatch({ title, type: 'rename-zine', zineId: routeZine.id })
        }
        onSaveDecoration={(pageId, decoration) =>
          handleSaveDecoration(routeZine.id, pageId, decoration)
        }
        photos={state.photos}
        zine={routeZine}
      />
    );
  }

  // The Reader only ever opens a completed ZINE.
  if (route.name === 'reader' && routeZine?.status === 'completed') {
    return (
      <Reader
        key={routeZine.id}
        onBack={() => setRoute({ name: 'zines' })}
        photos={state.photos}
        zine={routeZine}
      />
    );
  }

  const tab = route.name === 'photos' || route.name === 'zines' ? route.name : 'today';

  return (
    <View style={demoStyles.screen} testID="demo-app">
      <StatusBar style="dark" />
      <FadeInView distance={8} key={tab} style={styles.body}>
        {tab === 'today' ? (
          <Today
            dispatch={dispatch}
            onOpenPhotos={() => setRoute({ name: 'photos' })}
            state={state}
          />
        ) : null}
        {tab === 'photos' ? (
          <Photos
            dispatch={dispatch}
            onOpenEditor={(zineId) => setRoute({ name: 'editor', zineId })}
            onOpenToday={() => setRoute({ name: 'today' })}
            state={state}
          />
        ) : null}
        {tab === 'zines' ? (
          <Zines
            onOpen={(zine) =>
              setRoute(
                zine.status === 'completed'
                  ? { name: 'reader', zineId: zine.id }
                  : { name: 'editor', zineId: zine.id },
              )
            }
            onOpenPhotos={() => setRoute({ name: 'photos' })}
            state={state}
          />
        ) : null}
      </FadeInView>
      {saveFailed ? (
        <DemoNotice role="alert" testID="demo-save-error">
          この端末に保存できませんでした。空き容量を確認してください。直前の変更はまだ保存されていません。
        </DemoNotice>
      ) : null}
      <View style={styles.tabBarSurface}>
        <View accessibilityRole="tablist" style={styles.tabBar}>
          {(
            [
              ['today', '今日', 'sun'],
              ['photos', '写真', 'grid'],
              ['zines', 'ZINE', 'book'],
            ] as const
          ).map(([name, label, icon]) => {
            const selected = tab === name;
            return (
              <PressableScale
                accessibilityLabel={label}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                key={name}
                onPress={() => setRoute({ name } as DemoRoute)}
                style={styles.tab}
                testID={`demo-tab-${name}`}
              >
                <Icon
                  color={selected ? ui.color.ink : ui.color.inkSoft}
                  name={icon}
                  size={24}
                  strokeWidth={selected ? 2.4 : 2}
                />
                <Text style={[styles.tabLabel, selected ? styles.tabLabelSelected : null]}>
                  {label}
                </Text>
              </PressableScale>
            );
          })}
        </View>
      </View>
    </View>
  );
}

function Welcome({ onStart }: { onStart: (name: string) => void }) {
  const [name, setName] = useState('');
  const canStart = name.trim().length > 0;

  return (
    <ScrollView
      contentContainerStyle={[demoStyles.content, styles.welcomeContent]}
      style={demoStyles.screen}
      testID="demo-welcome"
    >
      <StatusBar style="dark" />
      <FadeInView>
        <Text accessibilityRole="header" style={styles.wordmark}>
          7bam
        </Text>
        <Text style={styles.welcomeContext}>デモ版</Text>
      </FadeInView>
      <FadeInView delay={80} style={styles.welcomeSection}>
        <Text style={styles.welcomeTagline}>毎日の一枚を、ZINEに。</Text>
        <Text style={demoStyles.body}>
          その日のテーマで写真を一枚。たまった写真に線やStickerを足して、小さなZINEにまとめます。
        </Text>
      </FadeInView>
      <FadeInView delay={160} style={styles.welcomeSection}>
        <Text style={demoStyles.context}>よびかた</Text>
        <TextInput
          accessibilityLabel="よびかた"
          maxLength={demoProfileNameMaxLength}
          onChangeText={setName}
          onSubmitEditing={() => {
            if (canStart) onStart(name);
          }}
          placeholder="ニックネーム"
          placeholderTextColor={ui.color.inkSoft}
          style={styles.nameInput}
          testID="demo-welcome-name"
          value={name}
        />
        <View style={styles.fullWidth}>
          <DemoButton
            disabled={!canStart}
            label="はじめる"
            onPress={() => onStart(name)}
            testID="demo-welcome-start"
            variant="primary"
          />
        </View>
      </FadeInView>
      <FadeInView delay={240}>
        <DemoNotice>
          これは一人で試せるデモ版です。写真とZINEはこの端末のブラウザの中だけに保存され、サーバーには送信されません。Groupでの共同編集はまだ使えません。
        </DemoNotice>
      </FadeInView>
    </ScrollView>
  );
}

function EmptyState({
  children,
  icon,
  text,
}: {
  children: ReactNode;
  icon: IconName;
  text: string;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyCircle}>
        <Icon color={ui.color.accent} name={icon} size={36} />
      </View>
      <Text style={styles.emptyText}>{text}</Text>
      <View style={styles.emptyAction}>{children}</View>
    </View>
  );
}

function Today({
  dispatch,
  onOpenPhotos,
  state,
}: {
  dispatch: (action: DemoAction) => void;
  onOpenPhotos: () => void;
  state: DemoState;
}) {
  const [pendingUri, setPendingUri] = useState<string | undefined>();
  const [status, setStatus] = useState<'idle' | 'preparing' | 'failed'>('idle');
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [toast, setToast] = useState<string | undefined>();
  const mountedRef = useRef(true);
  useEffect(
    () => () => {
      mountedRef.current = false;
    },
    [],
  );

  // Read once per visit to the tab; posting re-reads the clock itself.
  const [now] = useState(() => Date.now());
  const timezoneOffsetMinutes = new Date(now).getTimezoneOffset();
  const today = localDateKey(now, timezoneOffsetMinutes) ?? '';
  const theme = themeForLocalDate(today);
  const todayPhotos = state.photos
    .filter((photo) => photo.localDate === today)
    .sort((left, right) => Number(right.kind === 'theme') - Number(left.kind === 'theme'));
  const hasThemePost = todayPhotos.some((photo) => photo.kind === 'theme');
  const isFull = state.photos.length >= demoMaxPhotos;
  const canPick = isPhotoSourceAvailable();

  const choose = () => {
    setStatus('preparing');
    pickPhoto().then(
      (uri) => {
        if (!mountedRef.current) return;
        setStatus('idle');
        if (uri) setPendingUri(uri);
      },
      () => {
        if (mountedRef.current) setStatus('failed');
      },
    );
  };

  const useSample = () => {
    const uri = createSamplePhoto(Math.floor(now / 1000) + state.photos.length);
    if (uri) {
      setStatus('idle');
      setPendingUri(uri);
    } else {
      setStatus('failed');
    }
  };

  const post = () => {
    if (!pendingUri) return;
    const createdAtMs = Date.now();
    dispatch({
      createdAtMs,
      id: createId('photo'),
      timezoneOffsetMinutes: new Date(createdAtMs).getTimezoneOffset(),
      type: 'add-photo',
      uri: pendingUri,
    });
    setPendingUri(undefined);
    setToast('投稿しました');
  };

  return (
    <View style={styles.body}>
      <ScrollView contentContainerStyle={demoStyles.content} testID="demo-today">
        {state.profileName ? (
          <FadeInView style={styles.userRow}>
            <Avatar name={state.profileName} size={32} />
            <Text style={styles.userName}>{state.profileName}</Text>
          </FadeInView>
        ) : null}

        <FadeInView delay={60} style={styles.heroCard}>
          <Chip label={formatLocalDate(today)} />
          <Text accessibilityRole="header" style={styles.heroTitle}>
            {theme.title}
          </Text>
          <Text style={demoStyles.body}>{theme.description}</Text>

          {pendingUri ? (
            <View style={styles.heroSection} testID="demo-today-preview">
              <Image
                accessibilityLabel="えらんだ写真のプレビュー"
                resizeMode="cover"
                source={{ uri: pendingUri }}
                style={styles.preview}
              />
              <View style={styles.stack}>
                <DemoButton
                  icon="check"
                  label={hasThemePost ? 'Otherとして投稿する' : 'この写真を投稿する'}
                  onPress={post}
                  testID="demo-today-post"
                  variant="primary"
                />
                <DemoButton
                  label="えらびなおす"
                  onPress={() => setPendingUri(undefined)}
                  testID="demo-today-discard"
                />
              </View>
            </View>
          ) : (
            <View style={styles.heroSection}>
              {hasThemePost ? (
                <View testID="demo-today-posted">
                  <PopInView style={styles.successPill}>
                    <Icon color={ui.color.onInk} name="check" size={16} strokeWidth={3} />
                    <Text style={styles.successLabel}>今日のTheme Postを投稿しました</Text>
                  </PopInView>
                  <PhotoTile large photo={todayPhotos[0]} />
                  {todayPhotos.length > 1 ? (
                    <View style={styles.grid}>
                      {todayPhotos.slice(1).map((photo) => (
                        <PhotoTile key={photo.id} photo={photo} />
                      ))}
                    </View>
                  ) : null}
                  <Text style={demoStyles.body}>
                    Theme以外の写真も、Otherとして追加できます。
                  </Text>
                </View>
              ) : (
                <Text style={demoStyles.body}>
                  今日のテーマの写真を一枚投稿すると、Otherの写真も追加できるようになります。
                </Text>
              )}

              {isFull ? (
                <DemoNotice>
                  デモ版で保存できる写真は{demoMaxPhotos}枚までです。「写真」で不要な写真を削除してください。
                </DemoNotice>
              ) : status === 'preparing' ? (
                <View
                  accessibilityLabel="写真を準備しています"
                  accessibilityRole="progressbar"
                  accessible
                  style={styles.preparing}
                  testID="demo-today-preparing"
                >
                  <ActivityIndicator color={demoColor.actionPrimary} />
                  <Text style={demoStyles.body}>写真を準備しています</Text>
                </View>
              ) : (
                <View style={styles.stack}>
                  {canPick ? (
                    <DemoButton
                      accessibilityHint="この端末の写真をえらぶか、カメラで撮ります。写真はこの端末の外に送信されません。"
                      icon="camera"
                      label={hasThemePost ? 'Otherを追加する' : '写真をえらぶ・撮る'}
                      onPress={choose}
                      testID="demo-today-choose"
                      variant="primary"
                    />
                  ) : null}
                  <DemoButton
                    accessibilityHint="自分の写真のかわりに、絵のサンプルを使って試します。"
                    icon="sparkle"
                    label="サンプル写真でためす"
                    onPress={useSample}
                    testID="demo-today-sample"
                  />
                </View>
              )}
              {status === 'failed' ? (
                <DemoNotice role="alert" testID="demo-today-failed">
                  写真を読みこめませんでした。写真は保存されていません。もう一度おためしください。
                </DemoNotice>
              ) : null}
              {!canPick ? (
                <DemoNotice>
                  この環境では写真の選択にまだ対応していません。サンプル写真で流れをためせます。
                </DemoNotice>
              ) : null}
            </View>
          )}
        </FadeInView>

        {state.photos.length > 0 && !pendingUri ? (
          <FadeInView delay={120} style={styles.fullWidth}>
            <DemoButton
              icon="book"
              label="写真からZINEを作る"
              onPress={onOpenPhotos}
              testID="demo-today-open-photos"
            />
          </FadeInView>
        ) : null}

        <View style={styles.footer}>
          <Text style={styles.footerNote}>
            デモ版：写真とZINEはこの端末の中だけに保存されます。
          </Text>
          {confirmingReset ? (
            <View style={demoStyles.card} testID="demo-reset-confirm">
              <Text style={demoStyles.body}>
                この端末に保存した写真とZINEをすべて消します。元に戻せません。
              </Text>
              <View style={demoStyles.row}>
                <DemoButton
                  label="すべて消す"
                  onPress={() => dispatch({ type: 'reset' })}
                  testID="demo-reset-yes"
                />
                <DemoButton
                  label="やめる"
                  onPress={() => setConfirmingReset(false)}
                  testID="demo-reset-no"
                  variant="primary"
                />
              </View>
            </View>
          ) : (
            <DemoButton
              label="デモのデータを消す"
              onPress={() => setConfirmingReset(true)}
              testID="demo-reset"
              variant="quiet"
            />
          )}
        </View>
      </ScrollView>
      {toast ? (
        <Toast message={toast} onDone={() => setToast(undefined)} testID="demo-today-toast" />
      ) : null}
    </View>
  );
}

function Photos({
  dispatch,
  onOpenEditor,
  onOpenToday,
  state,
}: {
  dispatch: (action: DemoAction) => void;
  onOpenEditor: (zineId: string) => void;
  onOpenToday: () => void;
  state: DemoState;
}) {
  const [selectedIds, setSelectedIds] = useState<readonly string[]>([]);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  // Drop selections whose photo no longer exists.
  const selected = selectedIds.filter((id) =>
    state.photos.some((photo) => photo.id === id),
  );
  const dates = [...new Set(state.photos.map((photo) => photo.localDate))].sort(
    (left, right) => right.localeCompare(left),
  );
  const deletable = selected.filter((id) => !isPhotoReferenced(state, id));
  const atLimit = selected.length >= demoZineMaxPages;

  const toggle = (photoId: string) => {
    setConfirmingDelete(false);
    setSelectedIds(
      selected.includes(photoId)
        ? selected.filter((id) => id !== photoId)
        : atLimit
          ? selected
          : [...selected, photoId],
    );
  };

  const createZine = () => {
    const action = buildCreateZineAction(selected);
    dispatch(action);
    setSelectedIds([]);
    onOpenEditor(action.id);
  };

  if (state.photos.length === 0) {
    return (
      <ScrollView contentContainerStyle={demoStyles.content} testID="demo-photos-empty">
        <Text accessibilityRole="header" style={styles.screenTitle}>
          写真
        </Text>
        <EmptyState
          icon="camera"
          text="まだ写真がありません。「今日」から最初の一枚を投稿してください。"
        >
          <DemoButton
            icon="sun"
            label="今日のテーマを見る"
            onPress={onOpenToday}
            testID="demo-photos-open-today"
            variant="primary"
          />
        </EmptyState>
      </ScrollView>
    );
  }

  return (
    <View style={styles.body}>
      <ScrollView contentContainerStyle={demoStyles.content} testID="demo-photos">
        <Text accessibilityRole="header" style={styles.screenTitle}>
          写真
        </Text>
        <Text style={demoStyles.body}>
          ZINEに入れたい写真を、ページにしたい順にえらんでください（{demoZineMaxPages}枚まで）。
        </Text>
        {dates.map((date) => (
          <View key={date} style={demoStyles.section}>
            <Text style={demoStyles.context}>
              {formatLocalDate(date)}・{themeForLocalDate(date).title}
            </Text>
            <View style={styles.grid}>
              {state.photos
                .filter((photo) => photo.localDate === date)
                .map((photo) => {
                  const order = selected.indexOf(photo.id);
                  return (
                    <PhotoTile
                      disabled={order < 0 && atLimit}
                      key={photo.id}
                      onPress={() => toggle(photo.id)}
                      photo={photo}
                      selectionOrder={order < 0 ? undefined : order + 1}
                    />
                  );
                })}
            </View>
          </View>
        ))}
      </ScrollView>
      {selected.length > 0 ? (
        <View style={styles.actionBarWrap}>
          <View style={styles.actionBar} testID="demo-photos-actions">
            <Text accessibilityLiveRegion="polite" style={styles.actionCount}>
              {selected.length}枚えらんでいます
              {atLimit ? `（${demoZineMaxPages}枚まで）` : ''}
            </Text>
            {confirmingDelete ? (
              <View>
                <Text style={demoStyles.body}>
                  えらんだ写真のうち{deletable.length}枚をこの端末から削除します。元に戻せません。
                  {deletable.length < selected.length
                    ? 'ZINEで使っている写真は削除されません。'
                    : ''}
                </Text>
                <View style={demoStyles.row}>
                  <DemoButton
                    disabled={deletable.length === 0}
                    label="削除する"
                    onPress={() => {
                      for (const photoId of deletable) {
                        dispatch({ photoId, type: 'remove-photo' });
                      }
                      setConfirmingDelete(false);
                      setSelectedIds([]);
                    }}
                    testID="demo-photos-delete-yes"
                  />
                  <DemoButton
                    label="やめる"
                    onPress={() => setConfirmingDelete(false)}
                    testID="demo-photos-delete-no"
                    variant="primary"
                  />
                </View>
              </View>
            ) : (
              <View style={demoStyles.row}>
                <DemoButton
                  icon="book"
                  label="この順でZINEを作る"
                  onPress={createZine}
                  testID="demo-photos-create-zine"
                  variant="primary"
                />
                <DemoButton
                  icon="trash"
                  label="削除"
                  onPress={() => setConfirmingDelete(true)}
                  testID="demo-photos-delete"
                  variant="quiet"
                />
              </View>
            )}
          </View>
        </View>
      ) : null}
    </View>
  );
}

function Zines({
  onOpen,
  onOpenPhotos,
  state,
}: {
  onOpen: (zine: DemoZine) => void;
  onOpenPhotos: () => void;
  state: DemoState;
}) {
  const sections = [
    ['つくりかけ', state.zines.filter((zine) => zine.status === 'editing')],
    ['完成したZINE', state.zines.filter((zine) => zine.status === 'completed')],
  ] as const;

  return (
    <ScrollView contentContainerStyle={demoStyles.content} testID="demo-zines">
      <Text accessibilityRole="header" style={styles.screenTitle}>
        ZINE
      </Text>
      {state.zines.length === 0 ? (
        <EmptyState
          icon="book"
          text="まだZINEがありません。「写真」で写真をえらぶと、ZINEを作れます。"
        >
          <DemoButton
            icon="grid"
            label="写真をえらぶ"
            onPress={onOpenPhotos}
            testID="demo-zines-open-photos"
            variant="primary"
          />
        </EmptyState>
      ) : null}
      {sections.map(([label, zines]) =>
        zines.length > 0 ? (
          <View key={label} style={demoStyles.section}>
            <Text style={demoStyles.context}>{label}</Text>
            {zines
              .slice()
              .sort((left, right) => right.createdAtMs - left.createdAtMs)
              .map((zine, index) => {
                const cover = state.photos.find(
                  (photo) => photo.id === zine.pages[0]?.photoId,
                );
                const completed = zine.status === 'completed';
                return (
                  <FadeInView
                    delay={Math.min(index * 60, 300)}
                    key={zine.id}
                    style={styles.zineItem}
                  >
                    <PressableScale
                      accessibilityHint={
                        completed
                          ? '完成したZINEを読みます。'
                          : 'つくりかけのZINEを編集します。'
                      }
                      accessibilityLabel={`${zine.title}、${zine.pages.length}ページ、${completed ? '完成' : '編集中'}`}
                      accessibilityRole="button"
                      onPress={() => onOpen(zine)}
                      pressedScale={0.98}
                      style={styles.zineCard}
                      testID={`demo-zine-${zine.status}`}
                    >
                      {cover ? (
                        <Image
                          accessible={false}
                          resizeMode="cover"
                          source={{ uri: cover.uri }}
                          style={styles.zineCover}
                        />
                      ) : (
                        <View style={[styles.zineCover, styles.zineCoverEmpty]}>
                          <Icon color={ui.color.inkSoft} name="book" size={28} />
                        </View>
                      )}
                      <View style={styles.zineText}>
                        <Text numberOfLines={2} style={styles.zineTitle}>
                          {zine.title}
                        </Text>
                        <Text style={demoStyles.context}>{zine.pages.length}ページ</Text>
                        <Chip
                          label={completed ? '完成' : '編集中'}
                          tone={completed ? 'success' : 'neutral'}
                        />
                      </View>
                    </PressableScale>
                  </FadeInView>
                );
              })}
          </View>
        ) : null,
      )}
    </ScrollView>
  );
}

function Reader({
  onBack,
  photos,
  zine,
}: {
  onBack: () => void;
  photos: readonly DemoPhoto[];
  zine: DemoZine;
}) {
  const [pageIndex, setPageIndex] = useState(0);
  const lastIndex = zine.pages.length - 1;
  const page = zine.pages[Math.min(pageIndex, lastIndex)];
  const photo = photos.find((candidate) => candidate.id === page.photoId);
  const goPrevious = () => setPageIndex((index) => Math.max(0, index - 1));
  const goNext = () => setPageIndex((index) => Math.min(lastIndex, index + 1));

  return (
    <View style={styles.readerScreen}>
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={[demoStyles.content, styles.readerContent]}
        testID="demo-reader"
      >
        <ProgressSegments count={zine.pages.length} current={pageIndex} light />
        <View style={styles.readerHeader}>
          <PressableScale
            accessibilityLabel="← ZINE一覧へ"
            accessibilityRole="button"
            onPress={onBack}
            style={styles.readerBack}
            testID="demo-reader-back"
          >
            <Icon color={ui.color.onInk} name="back" size={22} />
          </PressableScale>
          <Text accessibilityRole="header" numberOfLines={2} style={styles.readerTitle}>
            {zine.title}
          </Text>
        </View>
        {photo ? (
          <View style={styles.readerPage}>
            <DemoPageCanvas
              accessibilityLabel={`${zine.title}、${zine.pages.length}ページ中${pageIndex + 1}ページ目`}
              photoUri={photo.uri}
              snapshot={page.decoration}
              testID="demo-reader-page"
            />
            <Pressable
              accessible={false}
              disabled={pageIndex === 0}
              focusable={false}
              onPress={goPrevious}
              style={styles.tapZoneLeft}
            />
            <Pressable
              accessible={false}
              disabled={pageIndex >= lastIndex}
              focusable={false}
              onPress={goNext}
              style={styles.tapZoneRight}
            />
          </View>
        ) : (
          <DemoNotice role="alert">このページの写真を表示できません。</DemoNotice>
        )}
        <View style={[demoStyles.row, styles.pager]}>
          <DemoButton
            disabled={pageIndex === 0}
            label="前のページ"
            onPress={goPrevious}
            testID="demo-reader-previous"
          />
          <Text style={styles.pageLabel}>
            {pageIndex + 1} / {zine.pages.length}
          </Text>
          <DemoButton
            disabled={pageIndex >= lastIndex}
            label="次のページ"
            onPress={goNext}
            testID="demo-reader-next"
          />
        </View>
        {photo ? (
          <SavePageImageButton
            key={page.id}
            pageNumber={pageIndex + 1}
            photoUri={photo.uri}
            snapshot={page.decoration}
            testID="demo-reader-save-image"
            title={zine.title}
          />
        ) : null}
      </ScrollView>
      {zine.status === 'completed' ? <Confetti /> : null}
    </View>
  );
}

function PhotoTile({
  disabled = false,
  large = false,
  onPress,
  photo,
  selectionOrder,
}: {
  disabled?: boolean;
  large?: boolean;
  onPress?: () => void;
  photo: DemoPhoto;
  selectionOrder?: number;
}) {
  const kindLabel = photo.kind === 'theme' ? 'Theme' : 'Other';
  const label = `${formatLocalDate(photo.localDate)}の写真、${kindLabel}`;
  const content = (
    <>
      <Image
        accessible={false}
        resizeMode="cover"
        source={{ uri: photo.uri }}
        style={StyleSheet.absoluteFill}
      />
      <Text style={styles.tileKind}>{kindLabel}</Text>
      {selectionOrder ? (
        <PopInView style={styles.tileBadge}>
          <Text style={styles.tileBadgeLabel}>{selectionOrder}</Text>
        </PopInView>
      ) : null}
    </>
  );

  if (!onPress) {
    return (
      <View
        accessibilityLabel={label}
        accessibilityRole="image"
        accessible
        style={[styles.tile, large ? styles.tileLarge : null]}
      >
        {content}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityHint={
        selectionOrder
          ? 'もう一度押すと、えらぶのをやめます。'
          : disabled
            ? 'これ以上はえらべません。'
            : 'ZINEに入れる写真としてえらびます。'
      }
      accessibilityLabel={
        selectionOrder ? `${label}、${selectionOrder}ページ目にえらび中` : label
      }
      accessibilityRole="button"
      accessibilityState={{ disabled, selected: Boolean(selectionOrder) }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.tile,
        selectionOrder ? styles.tileSelected : null,
        disabled ? styles.tileDisabled : null,
      ]}
      testID={`demo-photo-${photo.kind}`}
    >
      {content}
    </Pressable>
  );
}

const { space, type } = prototypeTokens;

const styles = StyleSheet.create({
  body: { flex: 1 },
  centered: { alignItems: 'center', justifyContent: 'center', padding: space.lg },
  fullWidth: { marginTop: space.md, width: '100%' },
  stack: { gap: space.sm, marginTop: space.md },
  screenTitle: {
    color: ui.color.ink,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.5,
    lineHeight: 40,
  },
  welcomeContent: { flexGrow: 1, justifyContent: 'center', paddingVertical: space.xl },
  wordmark: {
    color: ui.color.ink,
    fontSize: 64,
    fontWeight: '800',
    letterSpacing: -2,
    lineHeight: 72,
  },
  welcomeContext: { color: ui.color.inkMuted, ...type.context },
  welcomeSection: { marginTop: space.lg },
  welcomeTagline: {
    color: ui.color.ink,
    fontSize: 24,
    fontWeight: '700',
    lineHeight: 32,
  },
  nameInput: {
    backgroundColor: ui.color.surface,
    borderColor: ui.color.hairline,
    borderRadius: 16,
    borderWidth: 1,
    color: ui.color.ink,
    marginTop: space.xs,
    minHeight: 56,
    paddingHorizontal: 18,
    ...type.body,
    fontSize: 17,
  },
  userRow: { alignItems: 'center', flexDirection: 'row', gap: space.sm },
  userName: { color: ui.color.ink, fontSize: 15, fontWeight: '700', lineHeight: 22 },
  heroCard: {
    backgroundColor: ui.color.surface,
    borderRadius: ui.radius.card,
    marginTop: space.md,
    padding: space.lg,
    ...ui.shadow.card,
  },
  heroTitle: {
    color: ui.color.ink,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.5,
    lineHeight: 40,
    marginTop: space.sm,
  },
  heroSection: { marginTop: space.xs },
  preview: {
    aspectRatio: 3 / 4,
    borderRadius: ui.radius.photo,
    marginTop: space.md,
    width: '100%',
  },
  preparing: { alignItems: 'center', flexDirection: 'row', gap: space.sm, marginTop: space.md },
  successPill: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: ui.color.success,
    borderRadius: ui.radius.chip,
    flexDirection: 'row',
    gap: space.xs,
    marginTop: space.md,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  successLabel: { color: ui.color.onInk, fontSize: 14, fontWeight: '700', lineHeight: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginTop: space.sm },
  tile: {
    aspectRatio: 3 / 4,
    backgroundColor: ui.color.skeleton,
    borderRadius: ui.radius.tile,
    overflow: 'hidden',
    width: '31.5%',
  },
  tileLarge: {
    borderRadius: ui.radius.photo,
    marginTop: space.sm,
    width: '100%',
  },
  tileSelected: { borderColor: ui.color.ink, borderWidth: 3 },
  tileDisabled: { opacity: 0.4 },
  tileKind: {
    backgroundColor: 'rgba(20, 20, 20, 0.6)',
    borderRadius: ui.radius.chip,
    bottom: 6,
    color: ui.color.onInk,
    fontSize: 12,
    fontWeight: '700',
    left: 6,
    lineHeight: 16,
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 2,
    position: 'absolute',
  },
  tileBadge: {
    alignItems: 'center',
    backgroundColor: ui.color.ink,
    borderColor: ui.color.surface,
    borderRadius: 14,
    borderWidth: 2,
    height: 28,
    justifyContent: 'center',
    position: 'absolute',
    right: 6,
    top: 6,
    width: 28,
  },
  tileBadgeLabel: { color: ui.color.onInk, fontSize: 13, fontWeight: '700', lineHeight: 18 },
  actionBarWrap: {
    alignSelf: 'center',
    maxWidth: 520,
    paddingBottom: space.sm,
    paddingHorizontal: space.md,
    width: '100%',
  },
  actionBar: {
    backgroundColor: ui.color.surface,
    borderRadius: ui.radius.sheet,
    padding: space.md,
    ...ui.shadow.floating,
  },
  actionCount: { color: ui.color.ink, fontSize: 15, fontWeight: '700', lineHeight: 22 },
  empty: { alignItems: 'center', marginTop: space.xl, paddingHorizontal: space.md },
  emptyCircle: {
    alignItems: 'center',
    backgroundColor: ui.color.accentSoft,
    borderRadius: 48,
    height: 96,
    justifyContent: 'center',
    width: 96,
  },
  emptyText: {
    color: ui.color.inkMuted,
    marginTop: space.md,
    textAlign: 'center',
    ...type.body,
  },
  emptyAction: { marginTop: space.md },
  footer: { alignItems: 'center', marginTop: space.xl, paddingTop: space.md },
  footerNote: { color: ui.color.inkMuted, textAlign: 'center', ...type.context },
  zineItem: { marginTop: space.sm },
  zineCard: {
    alignItems: 'center',
    backgroundColor: ui.color.surface,
    borderRadius: ui.radius.card,
    flexDirection: 'row',
    gap: space.md,
    padding: space.sm + 2,
    ...ui.shadow.card,
  },
  zineCover: { aspectRatio: 3 / 4, borderRadius: ui.radius.photo, width: 88 },
  zineCoverEmpty: {
    alignItems: 'center',
    backgroundColor: ui.color.surfaceSunken,
    justifyContent: 'center',
  },
  zineText: { flex: 1, gap: space.xs },
  zineTitle: { color: ui.color.ink, fontSize: 18, fontWeight: '800', lineHeight: 26 },
  readerScreen: { backgroundColor: ui.color.ink, flex: 1, overflow: 'hidden' },
  readerContent: { paddingBottom: space.xl, paddingTop: space.md },
  readerHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.sm,
    marginVertical: space.md,
  },
  readerBack: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderRadius: 24,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  readerTitle: {
    color: ui.color.onInk,
    flex: 1,
    fontSize: 20,
    fontWeight: '800',
    lineHeight: 28,
  },
  readerPage: { borderRadius: ui.radius.photo, overflow: 'hidden', width: '100%' },
  tapZoneLeft: { bottom: 0, left: 0, position: 'absolute', top: 0, width: '50%' },
  tapZoneRight: { bottom: 0, position: 'absolute', right: 0, top: 0, width: '50%' },
  pager: { alignItems: 'center', justifyContent: 'space-between' },
  pageLabel: { color: ui.color.onInk, ...type.body, fontWeight: '700' },
  tabBarSurface: {
    backgroundColor: ui.color.surface,
    borderTopColor: ui.color.hairline,
    borderTopWidth: 1,
  },
  tabBar: {
    alignSelf: 'center',
    flexDirection: 'row',
    justifyContent: 'space-around',
    maxWidth: 520,
    paddingBottom: space.xs,
    paddingTop: space.xs,
    width: '100%',
  },
  tab: {
    alignItems: 'center',
    gap: 2,
    justifyContent: 'center',
    minHeight: 56,
    minWidth: 88,
  },
  tabLabel: { color: ui.color.inkMuted, fontSize: 12, fontWeight: '600', lineHeight: 16 },
  tabLabelSelected: { color: ui.color.ink, fontWeight: '800' },
});
