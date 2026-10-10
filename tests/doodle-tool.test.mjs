import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';

const disclaimer =
  'without guaranteeing render, tap, gesture, FPS, line quality, Dynamic Type, Safe Area, or Screen Reader behavior';
const readSource = (path) => readFile(path, 'utf8');

test(`Doodle source keeps the transparent SVG overlay inside current Page content with fixed pen only ${disclaimer}`, async () => {
  const editorSource = await readSource('src/screens/EditorLockScreen.tsx');
  const toolSource = await readSource('src/screens/DoodleTool.tsx');
  const mockSource = await readSource('src/mocks/doodle.ts');

  assert.ok(editorSource.indexOf('editor-current-page') < editorSource.indexOf('<DoodleTool'));
  assert.match(toolSource, /import Svg, { Circle, G, Path, Rect } from 'react-native-svg'/);
  assert.match(toolSource, /testID="doodle-page-surface"/);
  assert.match(toolSource, /testID="doodle-svg-overlay"/);
  assert.match(toolSource, /completedPaths\.map/);
  assert.match(toolSource, /testID="doodle-active-path"/);
  assert.match(toolSource, /strokeWidth={doodleMock\.fixedPen\.strokeWidth}/);
  assert.match(toolSource, /strokeLinecap="round"/);
  assert.match(toolSource, /strokeLinejoin="round"/);
  const overlayStyle = toolSource.slice(toolSource.indexOf('svgOverlay:'), toolSource.indexOf('toolbar:'));
  assert.doesNotMatch(overlayStyle, /background/);
  assert.doesNotMatch(`${toolSource}\n${mockSource}`, /brush|palette|eraser|stroke selection/i);
  assert.doesNotMatch(`${toolSource}\n${mockSource}`, /DoodleAsset|DoodlePlacement/);
});

test(`Doodle responder source keeps active points outside history and commits only once on release ${disclaimer}`, async () => {
  const appSource = await readSource('App.tsx');
  const toolSource = await readSource('src/screens/DoodleTool.tsx');
  const historySource = await readSource('src/mocks/doodleHistory.ts');

  assert.match(toolSource, /activeStrokeRef = useRef<ActiveStrokeSession \| undefined>/);
  assert.match(toolSource, /onResponderGrant={handleResponderGrant}/);
  assert.match(toolSource, /onResponderMove={handleResponderMove}/);
  assert.match(toolSource, /onResponderRelease={handleResponderRelease}/);
  assert.match(toolSource, /if \(!activeStroke \|\| activeStroke\.released\) return/);
  assert.match(toolSource, /activeStroke\.released = true/);
  assert.match(toolSource, /onCompleteStroke\?\.\(stroke\)/);
  assert.match(appSource, /dispatchDoodle\({ stroke, type: 'complete-stroke' }\)/);
  assert.match(historySource, /state\.present\.doodleLayer\.strokes\.some/);
  assert.match(historySource, /commitSnapshot\(state, nextSnapshot, 'drawing'\)/);
});

test(`Doodle cancel, access loss, and bounds source paths discard active input and restore Editor scrolling ${disclaimer}`, async () => {
  const editorSource = await readSource('src/screens/EditorLockScreen.tsx');
  const toolSource = await readSource('src/screens/DoodleTool.tsx');
  const historySource = await readSource('src/mocks/doodleHistory.ts');

  assert.match(editorSource, /scrollEnabled={localDoodleHistory\.state !== 'drawing'}/);
  assert.match(toolSource, /onResponderTerminate=\{\(\) => handleCancelDrawing/);
  assert.match(toolSource, /isDrawingMode && !hasValidPageBounds/);
  assert.match(toolSource, /activeStrokeRef\.current = undefined/);
  assert.match(toolSource, /onEndDrawingRef\.current\?\.\(\)/);
  assert.match(toolSource, /onEndDrawing\?\.\(\)/);
  assert.match(toolSource, /label="End drawing mode"/);
  assert.match(toolSource, /Drawing mode is on\. Parent scrolling is stopped/);
  assert.match(historySource, /case 'finish-drawing'/);
  assert.doesNotMatch(toolSource, /setTimeout|setInterval/);
});

test(`Doodle source fails closed for non-ready, lock, lease, completed, saving, conflict, and read-only states ${disclaimer}`, async () => {
  const toolSource = await readSource('src/screens/DoodleTool.tsx');
  const historySource = await readSource('src/mocks/doodleHistory.ts');
  const schemaSource = await readSource('src/doodle/strokeSchema.ts');

  assert.match(historySource, /access\.screenStatus === 'ready'/);
  assert.match(historySource, /access\.lockStatus === 'mine'/);
  assert.match(historySource, /access\.leaseStatus === 'confirmed'/);
  assert.match(historySource, /access\.zineStatus !== 'completed'/);
  assert.match(toolSource, /canCaptureInput = canEdit && isDrawingMode && hasValidPageBounds/);
  assert.match(toolSource, /!validateDoodleStroke\(stroke\)/);
  assert.match(schemaSource, /Number\.isFinite\(value\.x\)/);
  assert.match(schemaSource, /value\.x >= 0/);
  assert.match(schemaSource, /value\.x <= 1/);
  assert.match(toolSource, /state === 'saving'/);
  assert.match(toolSource, /state === 'conflict'/);
  assert.match(toolSource, /state === 'read-only'/);
});

test(`Doodle source preserves Undo, Redo, clear, expected-revision conflict, and recovery controls ${disclaimer}`, async () => {
  const appSource = await readSource('App.tsx');
  const toolSource = await readSource('src/screens/DoodleTool.tsx');
  const historySource = await readSource('src/mocks/doodleHistory.ts');

  for (const marker of ['doodle-undo', 'doodle-redo', 'doodle-clear-layer']) {
    assert.match(toolSource, new RegExp(`testID="${marker}"`));
  }
  assert.match(historySource, /localDoodleHistoryLimit = 20/);
  assert.match(historySource, /future: \[\]/);
  assert.match(historySource, /function clear/);
  assert.match(historySource, /expectedRevision: state\.expectedRevision/);
  assert.match(historySource, /pendingSave\.expectedRevision !== action\.expectedRevision/);
  assert.match(appSource, /type: 'acknowledge-local-save'/);
  assert.match(appSource, /type: 'recover-local-lock'/);
  assert.match(toolSource, /has not been saved to a Server/);
});

test(`SVG subtree is hidden from accessibility while summary and non-gesture controls remain reachable ${disclaimer}`, async () => {
  const toolSource = await readSource('src/screens/DoodleTool.tsx');
  const summaryPosition = toolSource.indexOf('testID="doodle-layer-summary"');
  const overlayPosition = toolSource.indexOf('testID="doodle-svg-overlay"');
  const endPosition = toolSource.indexOf('testID="doodle-end-drawing"');

  assert.match(toolSource, /accessibilityElementsHidden/);
  assert.match(toolSource, /accessible={false}/);
  assert.match(toolSource, /importantForAccessibility="no-hide-descendants"/);
  assert.match(toolSource, /accessibilityRole="summary"/);
  assert.match(toolSource, /completed local stroke/);
  assert.ok(summaryPosition < overlayPosition);
  assert.ok(overlayPosition < endPosition);
  assert.match(toolSource, /minHeight: 48/);
});

test(`Sticker source structure keeps provisional bundled sources separate from Page-local placements without guaranteeing render, tap, transforms, focus, gesture, or Screen Reader behavior`, async () => {
  const appSource = await readSource('App.tsx');
  const toolSource = await readSource('src/screens/DoodleTool.tsx');
  const historySource = await readSource('src/mocks/doodleHistory.ts');
  const schemaSource = await readSource('src/stickers/stickerSchema.ts');

  assert.match(schemaSource, /bundled-provisional-v1/);
  assert.match(schemaSource, /Object\.freeze\(\[/);
  assert.match(schemaSource, /validateBundledStickerPlacement/);
  assert.match(schemaSource, /createPageDecorationSnapshot/);
  assert.match(schemaSource, /\['graphicKey', 'label', 'sourceKind', 'stickerId'\]/);
  assert.match(toolSource, /testID="bundled-sticker-placement-controls"/);
  assert.match(toolSource, /testID="bundled-sticker-place"/);
  for (const marker of ['move-up', 'move-down', 'move-left', 'move-right', 'scale-down', 'scale-up', 'rotate-left', 'rotate-right', 'z-backward', 'z-forward', 'remove']) {
    assert.match(toolSource, new RegExp(`testID="bundled-sticker-${marker}"`));
  }
  assert.match(toolSource, /isDrawingMode/);
  assert.match(toolSource, /accessibilityState=\{\{ disabled, selected \}\}/);
  assert.match(toolSource, /accessibilityElementsHidden/);
  assert.match(historySource, /place-bundled-sticker/);
  assert.match(historySource, /move-bundled-sticker-z-order/);
  assert.match(historySource, /remove-bundled-sticker/);
  assert.match(historySource, /state\.state === 'idle' && canEditAccess/);
  assert.match(appSource, /type: 'place-bundled-sticker'/);
  assert.doesNotMatch(`${appSource}\n${toolSource}\n${schemaSource}`, /Photo cutout|Member author|reuse grant|react-native-gesture-handler|react-native-reanimated|@shopify\/react-native-skia/i);
});

test(`approved react-native-svg is pinned while unapproved drawing stacks remain absent ${disclaimer}`, async () => {
  const packageJson = JSON.parse(await readSource('package.json'));
  const packageLock = JSON.parse(await readSource('package-lock.json'));
  const sourcePaths = [
    'App.tsx',
    ...(await readdir('src', { recursive: true })).filter((path) => /\.tsx?$/.test(path)).map((path) => `src/${path}`),
  ];
  const sourceEntries = await Promise.all(sourcePaths.map(async (path) => [path.replaceAll('\\', '/'), await readSource(path)]));

  assert.equal(packageJson.dependencies['react-native-svg'], '15.15.4');
  assert.equal(packageLock.lockfileVersion, 3);
  assert.equal(packageLock.packages[''].dependencies['react-native-svg'], '15.15.4');
  assert.equal(packageLock.packages['node_modules/react-native-svg'].version, '15.15.4');
  assert.ok(packageLock.packages['node_modules/react-native-svg'].resolved);
  assert.ok(packageLock.packages['node_modules/react-native-svg'].integrity);

  const unapprovedDrawingPackages = [
    '@shopify/react-native-skia',
    'react-native-gesture-handler',
    'react-native-reanimated',
    'react-native-webview',
  ];
  for (const packageName of unapprovedDrawingPackages) {
    assert.equal(packageJson.dependencies[packageName], undefined);
    assert.equal(packageLock.packages[`node_modules/${packageName}`], undefined);
  }
  const approvedSvgSources = ['src/screens/DoodleTool.tsx', 'src/demo/DemoPageCanvas.tsx', 'src/ui/icons.tsx'];
  for (const [path, source] of sourceEntries) {
    const svgImports = source.match(/from 'react-native-svg'/g) ?? [];
    assert.equal(svgImports.length, approvedSvgSources.includes(path) ? 1 : 0);
    assert.doesNotMatch(source, /@shopify\/react-native-skia|react-native-gesture-handler|react-native-reanimated|react-native-webview|PencilKit|signature[- ]canvas|custom native module/i);
  }
});
