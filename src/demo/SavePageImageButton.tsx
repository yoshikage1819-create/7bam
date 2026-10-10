import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { PageDecorationSnapshot } from '../stickers/stickerSchema';
import { ui } from '../ui/kit';
import { DemoButton } from './demoUi';
import {
  deliverPageImage,
  pageImageFileName,
  preparePageImage,
  savePageImageMessage,
  type PreparedPageImage,
  type SavePageImageResult,
} from './pageImage';

type ReadyImage = {
  photoUri: string;
  prepared: PreparedPageImage;
  snapshot: PageDecorationSnapshot;
};

// Saves the shown Page, with its lines and Stickers, as one image.
// Sits on the white Reader background. iOS only lets a tap start the share
// sheet, so when sharing is possible the first tap makes the image and a
// second tap shares it.
export function SavePageImageButton({
  note,
  pageNumber,
  photoUri,
  snapshot,
  testID,
  title,
}: {
  note?: string;
  pageNumber: number;
  photoUri: string;
  snapshot: PageDecorationSnapshot;
  testID: string;
  title: string;
}) {
  const [working, setWorking] = useState(false);
  const [ready, setReady] = useState<ReadyImage | undefined>();
  const [message, setMessage] = useState<string | undefined>();
  const mountedRef = useRef(true);
  const fileName = pageImageFileName(title, pageNumber);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // A prepared image only counts for the Page it was made from.
  const current =
    ready && ready.photoUri === photoUri && ready.snapshot === snapshot ? ready : undefined;

  const finish = (result: SavePageImageResult) => {
    if (!mountedRef.current) return;
    setWorking(false);
    setMessage(savePageImageMessage(result));
  };

  const prepare = () => {
    if (working) return;
    setWorking(true);
    setMessage(undefined);
    void preparePageImage(photoUri, snapshot, fileName).then((prepared) => {
      if (!mountedRef.current) return;
      if (!prepared) {
        setWorking(false);
        setMessage(savePageImageMessage('failed'));
        return;
      }
      const canShareFile =
        prepared.file !== undefined &&
        typeof navigator !== 'undefined' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [prepared.file] });
      if (canShareFile) {
        setReady({ photoUri, prepared, snapshot });
        setWorking(false);
        return;
      }
      void deliverPageImage(prepared, fileName).then(finish);
    });
  };

  const deliver = () => {
    if (!current || working) return;
    // No await before this call: iOS refuses sharing outside the tap.
    const delivery = deliverPageImage(current.prepared, fileName);
    setWorking(true);
    setMessage(undefined);
    void delivery.then(finish);
  };

  return (
    <View style={styles.wrap}>
      {current ? (
        <DemoButton
          accessibilityHint="線とStickerをふくめた、このページの画像を保存か共有に使います。"
          disabled={working}
          icon="download"
          label="画像を保存・共有する"
          onPress={deliver}
          testID={testID}
          variant="primary"
        />
      ) : (
        <DemoButton
          accessibilityHint="線とStickerをふくめた、このページの画像を作ります。"
          disabled={working}
          icon="download"
          label={working ? '画像を作っています' : 'このページを画像で保存'}
          onPress={prepare}
          testID={testID}
        />
      )}
      {message ? (
        <Text accessibilityLiveRegion="polite" style={styles.message} testID={`${testID}-message`}>
          {message}
        </Text>
      ) : null}
      {note ? (
        <Text style={styles.note} testID={`${testID}-note`}>
          {note}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  message: { color: ui.color.ink, fontSize: 14, lineHeight: 20, marginTop: 8, textAlign: 'center' },
  note: {
    color: ui.color.inkMuted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 8,
    textAlign: 'center',
  },
  wrap: { alignItems: 'center', marginTop: 16 },
});
