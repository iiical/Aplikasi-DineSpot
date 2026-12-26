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
  message = 'Memuat data restoran...',
}: SplashScreenProps): React.JSX.Element {
  return (
    <View style={styles.container} testID="app-splash-loading">
      <View style={styles.brandGroup}>
        <View style={styles.logoTile}>
          <Text style={styles.logoText}>DS</Text>
        </View>
        <Text style={styles.title}>DineSpot</Text>
        <Text style={styles.subtitle}>RESERVASI KULINER · SURAKARTA</Text>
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
  },
  brandGroup: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoTile: {
    width: 76,
    height: 76,
    borderRadius: 22,
    backgroundColor: '#FAF8F5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
    elevation: 6,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
  },
  logoText: {
    fontSize: 28,
    fontWeight: '900',
    color: COLORS.primary,
    letterSpacing: 1,
  },
  title: {
    fontSize: 30,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  subtitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FED7AA',
    letterSpacing: 1.6,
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
