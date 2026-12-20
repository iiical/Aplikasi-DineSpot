import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { COLORS } from '../theme/tokens';

interface SplashScreenProps {
  message?: string;
}

export function SplashScreen({
  message = 'Menyiapkan pengalaman kuliner Anda...',
}: SplashScreenProps): React.JSX.Element {
  return (
    <View style={styles.container} testID="app-splash-loading">
      <View style={styles.glowCircleTop} />
      <View style={styles.glowCircleBottom} />

      <View style={styles.brandGroup}>
        <View style={styles.logoTile}>
          <Text style={styles.logoText}>DS</Text>
        </View>
        <Text style={styles.title}>DineSpot</Text>
        <Text style={styles.subtitle}>KULINER & RESERVASI · SURAKARTA</Text>
      </View>

      <View style={styles.loaderArea}>
        <ActivityIndicator size="small" color="#FED7AA" />
        <Text style={styles.loadingText}>{message}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 72,
    paddingHorizontal: 24,
    overflow: 'hidden',
  },
  glowCircleTop: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(255, 237, 213, 0.06)',
    top: -80,
    right: -80,
  },
  glowCircleBottom: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(255, 237, 213, 0.05)',
    bottom: -60,
    left: -70,
  },
  brandGroup: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoTile: {
    width: 84,
    height: 84,
    borderRadius: 26,
    backgroundColor: '#FAF8F5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
    elevation: 8,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
  },
  logoText: {
    fontSize: 32,
    fontWeight: '900',
    color: COLORS.primary,
    letterSpacing: 1,
  },
  title: {
    fontSize: 32,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  subtitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FED7AA',
    letterSpacing: 1.8,
    marginTop: 6,
  },
  loaderArea: {
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFEDD5',
    opacity: 0.9,
  },
});
