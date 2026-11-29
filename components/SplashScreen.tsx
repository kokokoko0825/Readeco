import { useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

import { duration, getLogoFrame, logoData } from '@/public/logo-animation/motion';

interface SplashScreenProps {
  onFinish: () => void;
}

export function CustomSplashScreen({ onFinish }: SplashScreenProps) {
  const [elapsed, setElapsed] = useState(0);
  const frame = getLogoFrame(elapsed);

  useEffect(() => {
    let cancelled = false;
    let finished = false;
    let animationFrame: number;
    const start = performance.now();
    const finish = () => {
      if (cancelled || finished) return;
      finished = true;
      cancelAnimationFrame(animationFrame);
      clearTimeout(watchdog);
      onFinish();
    };
    // Background tabs and unavailable accessibility APIs must not block startup.
    const watchdog = setTimeout(finish, duration + 100);
    const tick = (now: number) => {
      if (cancelled || finished) return;
      const time = Math.min(now - start, duration);
      setElapsed(time);
      if (time >= duration) finish();
      else animationFrame = requestAnimationFrame(tick);
    };
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      if (enabled) finish();
    });
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (cancelled || finished) return;
      if (enabled) finish();
      else animationFrame = requestAnimationFrame(tick);
    }).catch(finish);

    return () => {
      cancelled = true;
      cancelAnimationFrame(animationFrame);
      clearTimeout(watchdog);
      subscription?.remove();
    };
  }, [onFinish]);

  return (
    <View
      testID="startup-splash"
      accessibilityViewIsModal
      accessibilityLabel="Readecoを起動しています"
      style={[styles.container, { opacity: frame.motionOpacity }]}>
      <View style={styles.content}>
        <Svg width={140} height={143} viewBox="0 -80 940 957" aria-hidden>
          <G opacity={frame.motionOpacity}>
            {logoData.book.map((path, i) => <Path key={i} {...path} />)}
            <G opacity={frame.leafOpacity} fill="#838A2D" stroke="#838A2D">
              <Path d={frame.rightPath} />
              <Path d={frame.leftPath} />
            </G>
            <Path {...logoData.stem} transform={frame.stemTransform} />
          </G>
          <G opacity={frame.originalOpacity}>
            {logoData.original.map((path, i) => <Path key={i} {...path} />)}
          </G>
        </Svg>
        <Text style={styles.appName}>Readeco</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FCFAF2',
    zIndex: 10000,
  },
  content: { alignItems: 'center', gap: 16 },
  appName: { fontSize: 36, fontWeight: 'bold', color: '#6A4028' },
});
