import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { PageDecorationSnapshot } from '../stickers/stickerSchema';
import { ui } from '../ui/kit';
import { DemoButton } from './demoUi';
import {
  pageImageFileName,
  savePageImage,
  savePageImageMessage,
} from './pageImage';

// Saves the shown Page, with its lines and Stickers, as one image.
// Sits on the dark Reader background.
export function SavePageImageButton({
  pageNumber,
  photoUri,
  snapshot,
  testID,
  title,
}: {
  pageNumber: number;
  photoUri: string;
  snapshot: PageDecorationSnapshot;
  testID: string;
  title: string;
}) {
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | undefined>();
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const save = () => {
    if (saving) return;
    setSaving(true);
    setMessage(undefined);
    void savePageImage(photoUri, snapshot, pageImageFileName(title, pageNumber)).then(
      (result) => {
        if (!mountedRef.current) return;
        setSaving(false);
        setMessage(savePageImageMessage(result));
      },
    );
  };

  return (
    <View style={styles.wrap}>
      <DemoButton
        accessibilityHint="線とStickerをふくめた、このページの画像を作ります。"
        disabled={saving}
        icon="download"
        label={saving ? '画像を作っています' : 'このページを画像で保存'}
        onPress={save}
        testID={testID}
      />
      {message ? (
        <Text accessibilityLiveRegion="polite" style={styles.message} testID={`${testID}-message`}>
          {message}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  message: { color: ui.color.onInk, fontSize: 14, lineHeight: 20, marginTop: 8 },
  wrap: { alignItems: 'center', marginTop: 16 },
});
