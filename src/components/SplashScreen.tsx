import React, { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { COLORS, FONTS, FONT_DISPLAY } from '../theme/tokens';

interface SplashScreenProps {
  message?: string;
}

export function SplashScreen({
  message = 'Menyiapkan meja pilihan...',
}: SplashScreenProps): React.JSX.Element {
  const fade = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.94)).current;
  const lineScale = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const anim = Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        speed: 14,
        bounciness: 5,
        useNativeDriver: true,
      }),
      Animated.timing(lineScale, {
        toValue: 1,
        duration: 560,
        delay: 140,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => {
      anim.stop();
    };
  }, [fade, scale, lineScale]);

  return (
    <View style={styles.container} testID="app-splash-loading">
      <View style={styles.topRule} />

      <Animated.View
        style={[
          styles.brandGroup,
          { opacity: fade, transform: [{ scale }] },
        ]}>
        <View style={styles.monogramFrame}>
          <View style={styles.monogramInner}>
            <Text style={styles.logoText}>D</Text>
          </View>
        </View>
        <Text style={styles.title}>DineSpot</Text>
        <Animated.View
          style={[styles.brassLine, { transform: [{ scaleX: lineScale }] }]}
        />
        <Text style={styles.subtitle}>PANDUAN &amp; RESERVASI · SURAKARTA</Text>
      </Animated.View>

      <View style={styles.loaderArea}>
        <ActivityIndicator size="small" color={COLORS.brassBorder} />
        <Text style={styles.loadingText}>{message}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.inkDeep,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 64,
    paddingHorizontal: 32,
  },
  topRule: {
    width: 28,
    height: 2,
    backgroundColor: COLORS.brass,
    opacity: 0.7,
    borderRadius: 1,
  },
  brandGroup: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monogramFrame: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 1,
    borderColor: 'rgba(184, 132, 59, 0.55)',
    padding: 5,
    marginBottom: 22,
  },
  monogramInner: {
    flex: 1,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: 'rgba(249, 236, 231, 0.16)',
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    fontSize: 30,
    fontFamily: FONT_DISPLAY,
    color: '#F7EFE3',
    marginTop: -1,
  },
  title: {
    fontSize: 34,
    fontFamily: FONT_DISPLAY,
    color: '#FAF6F0',
    letterSpacing: 0.6,
  },
  brassLine: {
    width: 64,
    height: 1.5,
    backgroundColor: COLORS.brass,
    marginTop: 14,
    marginBottom: 12,
  },
  subtitle: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: '#DFC7A0',
    letterSpacing: 2.1,
  },
  loaderArea: {
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: 'rgba(247, 239, 227, 0.72)',
    letterSpacing: 0.3,
  },
});
