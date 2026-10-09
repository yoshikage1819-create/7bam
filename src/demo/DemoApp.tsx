import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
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
import { DemoEditor } from './DemoEditor';
import { DemoPageCanvas } from './DemoPageCanvas';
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
      <View style={styles.body}>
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
      </View>
      {saveFailed ? (
        <DemoNotice role="alert" testID="demo-save-error">
          この端末に保存できませんでした。空き容量を確認してください。直前の変更はまだ保存されていません。
        </DemoNotice>
      ) : null}
      <View accessibilityRole="tablist" style={styles.tabBar}>
        {(
          [
            ['today', '今日'],
            ['photos', '写真'],
            ['zines', 'ZINE'],
          ] as const
        ).map(([name, label]) => (
          <Pressable
            accessibilityLabel={label}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === name }}
            key={name}
            onPress={() => setRoute({ name } as DemoRoute)}
            style={styles.tab}
            testID={`demo-tab-${name}`}
          >
            <Text style={[styles.tabLabel, tab === name ? styles.tabLabelSelected : null]}>
              {label}
            </Text>
            <View style={[styles.tabMark, tab === name ? styles.tabMarkSelected : null]} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function Welcome({ onStart }: { onStart: (name: string) => void }) {
  const [name, setName] = useState('');
  const canStart = name.trim().length > 0;

  return (
    <ScrollView
      contentContainerStyle={demoStyles.content}
      style={demoStyles.screen}
      testID="demo-welcome"
    >
      <StatusBar style="dark" />
      <Text style={demoStyles.context}>7bam デモ版</Text>
      <Text style={demoStyles.themeTitle}>毎日の一枚を、ZINEに。</Text>
      <Text style={demoStyles.body}>
        その日のテーマで写真を一枚。たまった写真に線やStickerを足して、小さなZINEにまとめます。
      </Text>
      <DemoNotice>
        これは一人で試せるデモ版です。写真とZINEはこの端末のブラウザの中だけに保存され、サーバーには送信されません。Groupでの共同編集はまだ使えません。
      </DemoNotice>
      <View style={demoStyles.section}>
        <Text style={demoStyles.context}>よびかた</Text>
        <TextInput
          accessibilityLabel="よびかた"
          maxLength={demoProfileNameMaxLength}
          onChangeText={setName}
          onSubmitEditing={() => {
            if (canStart) onStart(name);
          }}
          placeholder="ニックネーム"
          placeholderTextColor={demoColor.hairline}
          style={styles.nameInput}
          testID="demo-welcome-name"
          value={name}
        />
      </View>
      <View style={demoStyles.row}>
        <DemoButton
          disabled={!canStart}
          label="はじめる"
          onPress={() => onStart(name)}
          testID="demo-welcome-start"
          variant="primary"
        />
      </View>
    </ScrollView>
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
  const todayPhotos = state.photos.filter((photo) => photo.localDate === today);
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
  };

  return (
    <ScrollView contentContainerStyle={demoStyles.content} testID="demo-today">
      <Text style={demoStyles.context}>
        {state.profileName}・{formatLocalDate(today)}
      </Text>
      <Text accessibilityRole="header" style={demoStyles.themeTitle}>
        {theme.title}
      </Text>
      <Text style={demoStyles.body}>{theme.description}</Text>

      {pendingUri ? (
        <View style={demoStyles.section} testID="demo-today-preview">
          <Image
            accessibilityLabel="えらんだ写真のプレビュー"
            resizeMode="cover"
            source={{ uri: pendingUri }}
            style={styles.preview}
          />
          <View style={demoStyles.row}>
            <DemoButton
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
        <View style={demoStyles.section}>
          {hasThemePost ? (
            <View testID="demo-today-posted">
              <Text style={demoStyles.title}>今日のTheme Postを投稿しました</Text>
              <View style={styles.grid}>
                {todayPhotos.map((photo) => (
                  <PhotoTile key={photo.id} photo={photo} />
                ))}
              </View>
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
            <View style={demoStyles.row}>
              {canPick ? (
                <DemoButton
                  accessibilityHint="この端末の写真をえらぶか、カメラで撮ります。写真はこの端末の外に送信されません。"
                  label={hasThemePost ? 'Otherを追加する' : '写真をえらぶ・撮る'}
                  onPress={choose}
                  testID="demo-today-choose"
                  variant="primary"
                />
              ) : null}
              <DemoButton
                accessibilityHint="自分の写真のかわりに、絵のサンプルを使って試します。"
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

      {state.photos.length > 0 && !pendingUri ? (
        <View style={demoStyles.row}>
          <DemoButton
            label="写真からZINEを作る"
            onPress={onOpenPhotos}
            testID="demo-today-open-photos"
          />
        </View>
      ) : null}

      <View style={styles.footer}>
        <Text style={demoStyles.context}>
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
        <Text accessibilityRole="header" style={demoStyles.title}>
          写真
        </Text>
        <Text style={demoStyles.body}>
          まだ写真がありません。「今日」から最初の一枚を投稿してください。
        </Text>
        <View style={demoStyles.row}>
          <DemoButton
            label="今日のテーマを見る"
            onPress={onOpenToday}
            testID="demo-photos-open-today"
            variant="primary"
          />
        </View>
      </ScrollView>
    );
  }

  return (
    <View style={styles.body}>
      <ScrollView contentContainerStyle={demoStyles.content} testID="demo-photos">
        <Text accessibilityRole="header" style={demoStyles.title}>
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
        <View style={styles.actionBar} testID="demo-photos-actions">
          <Text accessibilityLiveRegion="polite" style={demoStyles.context}>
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
                label="この順でZINEを作る"
                onPress={createZine}
                testID="demo-photos-create-zine"
                variant="primary"
              />
              <DemoButton
                label="削除"
                onPress={() => setConfirmingDelete(true)}
                testID="demo-photos-delete"
                variant="quiet"
              />
            </View>
          )}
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
      <Text accessibilityRole="header" style={demoStyles.title}>
        ZINE
      </Text>
      {state.zines.length === 0 ? (
        <>
          <Text style={demoStyles.body}>
            まだZINEがありません。「写真」で写真をえらぶと、ZINEを作れます。
          </Text>
          <View style={demoStyles.row}>
            <DemoButton
              label="写真をえらぶ"
              onPress={onOpenPhotos}
              testID="demo-zines-open-photos"
              variant="primary"
            />
          </View>
        </>
      ) : null}
      {sections.map(([label, zines]) =>
        zines.length > 0 ? (
          <View key={label} style={demoStyles.section}>
            <Text style={demoStyles.context}>{label}</Text>
            {zines
              .slice()
              .sort((left, right) => right.createdAtMs - left.createdAtMs)
              .map((zine) => {
                const cover = state.photos.find(
                  (photo) => photo.id === zine.pages[0]?.photoId,
                );
                return (
                  <Pressable
                    accessibilityHint={
                      zine.status === 'completed'
                        ? '完成したZINEを読みます。'
                        : 'つくりかけのZINEを編集します。'
                    }
                    accessibilityLabel={`${zine.title}、${zine.pages.length}ページ、${zine.status === 'completed' ? '完成' : '編集中'}`}
                    accessibilityRole="button"
                    key={zine.id}
                    onPress={() => onOpen(zine)}
                    style={[demoStyles.card, styles.zineCard]}
                    testID={`demo-zine-${zine.status}`}
                  >
                    {cover ? (
                      <Image
                        accessible={false}
                        resizeMode="cover"
                        source={{ uri: cover.uri }}
                        style={styles.zineCover}
                      />
                    ) : null}
                    <View style={styles.zineText}>
                      <Text style={styles.zineTitle}>{zine.title}</Text>
                      <Text style={demoStyles.context}>
                        {zine.pages.length}ページ・
                        {zine.status === 'completed' ? '完成' : '編集中'}
                      </Text>
                    </View>
                  </Pressable>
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

  return (
    <ScrollView
      contentContainerStyle={demoStyles.content}
      style={demoStyles.screen}
      testID="demo-reader"
    >
      <StatusBar style="dark" />
      <View style={styles.readerHeader}>
        <DemoButton
          label="← ZINE一覧へ"
          onPress={onBack}
          testID="demo-reader-back"
          variant="quiet"
        />
      </View>
      <Text accessibilityRole="header" style={[demoStyles.title, styles.readerTitle]}>
        {zine.title}
      </Text>
      {photo ? (
        <DemoPageCanvas
          accessibilityLabel={`${zine.title}、${zine.pages.length}ページ中${pageIndex + 1}ページ目`}
          photoUri={photo.uri}
          snapshot={page.decoration}
          testID="demo-reader-page"
        />
      ) : (
        <DemoNotice role="alert">このページの写真を表示できません。</DemoNotice>
      )}
      <View style={[demoStyles.row, styles.pager]}>
        <DemoButton
          disabled={pageIndex === 0}
          label="前のページ"
          onPress={() => setPageIndex((index) => Math.max(0, index - 1))}
          testID="demo-reader-previous"
        />
        <Text style={styles.pageLabel}>
          {pageIndex + 1} / {zine.pages.length}
        </Text>
        <DemoButton
          disabled={pageIndex >= lastIndex}
          label="次のページ"
          onPress={() => setPageIndex((index) => Math.min(lastIndex, index + 1))}
          testID="demo-reader-next"
        />
      </View>
    </ScrollView>
  );
}

function PhotoTile({
  disabled = false,
  onPress,
  photo,
  selectionOrder,
}: {
  disabled?: boolean;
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
        <View style={styles.tileBadge}>
          <Text style={styles.tileBadgeLabel}>{selectionOrder}</Text>
        </View>
      ) : null}
    </>
  );

  if (!onPress) {
    return (
      <View
        accessibilityLabel={label}
        accessibilityRole="image"
        accessible
        style={styles.tile}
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

const { radius, space, type } = prototypeTokens;

const styles = StyleSheet.create({
  body: { flex: 1 },
  centered: { alignItems: 'center', justifyContent: 'center', padding: space.lg },
  nameInput: {
    backgroundColor: demoColor.cardSurface,
    borderColor: demoColor.hairline,
    borderRadius: radius.action,
    borderWidth: 1,
    color: demoColor.textPrimary,
    marginTop: space.xs,
    minHeight: 48,
    paddingHorizontal: space.md,
    ...type.body,
  },
  preview: { aspectRatio: 3 / 4, borderRadius: 6, width: '100%' },
  preparing: { alignItems: 'center', flexDirection: 'row', gap: space.sm, marginTop: space.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginTop: space.sm },
  tile: {
    aspectRatio: 3 / 4,
    backgroundColor: demoColor.hairline,
    borderRadius: 4,
    overflow: 'hidden',
    width: '31.5%',
  },
  tileSelected: { borderColor: demoColor.actionPrimary, borderWidth: 3 },
  tileDisabled: { opacity: 0.4 },
  tileKind: {
    backgroundColor: 'rgba(23, 23, 23, 0.6)',
    bottom: 0,
    color: demoColor.onActionPrimary,
    left: 0,
    paddingHorizontal: space.xs,
    position: 'absolute',
    ...type.context,
  },
  tileBadge: {
    alignItems: 'center',
    backgroundColor: demoColor.actionPrimary,
    borderRadius: 14,
    height: 28,
    justifyContent: 'center',
    position: 'absolute',
    right: space.xs,
    top: space.xs,
    width: 28,
  },
  tileBadgeLabel: { color: demoColor.onActionPrimary, ...type.context },
  actionBar: {
    alignSelf: 'center',
    backgroundColor: demoColor.cardSurface,
    borderTopColor: demoColor.hairline,
    borderTopWidth: 1,
    maxWidth: 520,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    width: '100%',
  },
  footer: {
    borderTopColor: demoColor.hairline,
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: space.xl,
    paddingTop: space.md,
  },
  zineCard: { alignItems: 'center', flexDirection: 'row', gap: space.md },
  zineCover: { aspectRatio: 3 / 4, borderRadius: 4, width: 72 },
  zineText: { flex: 1 },
  zineTitle: { color: demoColor.textPrimary, ...type.body, fontWeight: '700' },
  readerHeader: { alignItems: 'flex-start' },
  readerTitle: { marginBottom: space.md, marginTop: space.sm },
  pager: { alignItems: 'center', justifyContent: 'space-between' },
  pageLabel: { color: demoColor.textPrimary, ...type.body },
  tabBar: {
    backgroundColor: demoColor.cardSurface,
    borderTopColor: demoColor.hairline,
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  tab: { alignItems: 'center', flex: 1, maxWidth: 180, minHeight: 56, paddingTop: space.sm },
  tabLabel: { color: demoColor.textSecondary, ...type.body },
  tabLabelSelected: { color: demoColor.textPrimary, fontWeight: '700' },
  tabMark: { borderRadius: 2, height: 3, marginTop: space.xs, width: 28 },
  tabMarkSelected: { backgroundColor: demoColor.actionPrimary },
});
