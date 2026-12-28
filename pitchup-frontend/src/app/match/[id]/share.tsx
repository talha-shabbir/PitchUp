import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, PixelRatio, StyleSheet, View } from 'react-native';
import { File, Paths } from 'expo-file-system';
import { useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { ImageOff, Share2 } from 'lucide-react-native';
import { captureRef } from 'react-native-view-shot';
import { Button, EmptyState, Screen, ScreenHeader, useToast } from '../../../components/ui';
import { ShareCard } from '../../../components/scorecard';
import { getScoring, type ScoringState } from '../../../api/scoring';
import { colors, radius, spacing } from '../../../theme';

// the picture is this wide on every phone, whatever its screen
const PICTURE_PIXELS = 1080;
const CARD_WIDTH = PICTURE_PIXELS / PixelRatio.get();

interface Picture {
  uri: string;
  aspectRatio: number;
}

/** Shows the scorecard picture, then opens the phone's share menu with it. */
export default function ShareScorecard() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const card = useRef<View>(null);
  const height = useRef(0);
  const capturing = useRef(false);
  const [state, setState] = useState<ScoringState | null>(null);
  const [picture, setPicture] = useState<Picture | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);

  const load = () => {
    getScoring(id)
      .then((s) => {
        setState(s);
        setError(s.summary ? null : 'This match is not finished yet.');
      })
      .catch((e) => setError(e.message));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a finished match doesn't change: load it once
  useEffect(load, []);

  const capture = async () => {
    if (capturing.current) return;
    capturing.current = true;
    try {
      // two frames, so everything that was just laid out is also drawn
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const uri = await captureRef(card, { format: 'png', result: 'tmpfile' });
      setPicture({ uri, aspectRatio: CARD_WIDTH / height.current });
    } catch {
      setError('The picture could not be made.');
    } finally {
      capturing.current = false;
    }
  };

  const share = async () => {
    if (!picture) return;
    setSharing(true);
    try {
      // the capture has a random name, and the share menu shows it
      const file = new File(Paths.cache, 'PitchUp scorecard.png');
      if (file.exists) file.delete();
      await new File(picture.uri).copy(file);
      await Sharing.shareAsync(file.uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Share scorecard' });
    } catch (e: any) {
      toast.error('Could not share', e.message);
    } finally {
      setSharing(false);
    }
  };

  return (
    <View style={styles.page}>
      <Screen>
        <ScreenHeader back title="Share scorecard" />
        {error ? (
          <EmptyState
            icon={ImageOff}
            title="No picture to share"
            message={error}
            actionLabel="Try again"
            onAction={() => {
              setError(null);
              setState(null);
              load();
            }}
          />
        ) : picture ? (
          <>
            <Image source={{ uri: picture.uri }} style={[styles.picture, { aspectRatio: picture.aspectRatio }]} accessibilityLabel="Scorecard picture" />
            <Button title="Share" icon={Share2} onPress={share} loading={sharing} style={styles.button} />
          </>
        ) : (
          <ActivityIndicator size="large" color={colors.primary} style={styles.loading} />
        )}
      </Screen>

      {/* drawn beside the screen, where nobody sees it, at the picture's real size */}
      {state?.summary && !picture && !error ? (
        <View
          ref={card}
          collapsable={false}
          style={styles.offScreen}
          onLayout={(e) => {
            height.current = e.nativeEvent.layout.height;
          }}
        >
          <ShareCard state={state} width={CARD_WIDTH} onReady={capture} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, overflow: 'hidden' },
  offScreen: { position: 'absolute', top: 0, left: -PICTURE_PIXELS, width: CARD_WIDTH },
  picture: { width: '100%', borderRadius: radius.default, borderWidth: 1, borderColor: colors.border },
  button: { marginTop: spacing.sm },
  loading: { marginTop: spacing.xl },
});
