import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusReservasi } from '../data/models';
import { getStatusReservasiMeta } from '../utils/formatters';

interface LoadingStateProps {
  message?: string;
}

export function LoadingState({
  message = 'Memuat data...',
}: LoadingStateProps): React.JSX.Element {
  return (
    <View style={styles.centerBox} testID="loading-state">
      <ActivityIndicator size="large" color="#9A3412" />
      <Text style={styles.loadingText}>{message}</Text>
    </View>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  testID?: string;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  testID = 'empty-state',
}: EmptyStateProps): React.JSX.Element {
  return (
    <View style={styles.centerBox} testID={testID}>
      <View style={styles.emptyIconCircle}>
        <Text style={styles.emptyIconText}>DS</Text>
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyDescription}>{description}</Text>
      {actionLabel && onAction ? (
        <TouchableOpacity
          style={styles.actionButton}
          onPress={onAction}
          accessibilityRole="button">
          <Text style={styles.actionButtonText}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

interface FeedbackBannerProps {
  type: 'error' | 'warning' | 'info' | 'success';
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  testID?: string;
}

const BANNER_COLORS = {
  error: { bg: '#FEE2E2', border: '#EF4444', text: '#991B1B' },
  warning: { bg: '#FEF3C7', border: '#F59E0B', text: '#92400E' },
  info: { bg: '#DBEAFE', border: '#3B82F6', text: '#1E40AF' },
  success: { bg: '#DCFCE7', border: '#22C55E', text: '#166534' },
};

export function FeedbackBanner({
  type,
  message,
  actionLabel,
  onAction,
  testID,
}: FeedbackBannerProps): React.JSX.Element {
  const palette = BANNER_COLORS[type];
  return (
    <View
      testID={testID}
      style={[
        styles.banner,
        { backgroundColor: palette.bg, borderColor: palette.border },
      ]}>
      <Text style={[styles.bannerText, { color: palette.text }]}>{message}</Text>
      {actionLabel && onAction ? (
        <TouchableOpacity
          onPress={onAction}
          style={[styles.bannerActionBtn, { borderColor: palette.border }]}>
          <Text style={[styles.bannerActionText, { color: palette.text }]}>
            {actionLabel}
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

export function StatusBadge({
  status,
}: {
  status: StatusReservasi;
}): React.JSX.Element {
  const meta = getStatusReservasiMeta(status);
  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: meta.backgroundColor,
          borderColor: meta.borderColor,
        },
      ]}>
      <Text style={[styles.badgeText, { color: meta.textColor }]}>
        {meta.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  centerBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 24,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#57534E',
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFEDD5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyIconText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#9A3412',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1C1917',
    textAlign: 'center',
    marginBottom: 6,
  },
  emptyDescription: {
    fontSize: 14,
    color: '#57534E',
    textAlign: 'center',
    lineHeight: 20,
  },
  actionButton: {
    marginTop: 16,
    backgroundColor: '#9A3412',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 8,
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  banner: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  bannerText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  bannerActionBtn: {
    alignSelf: 'flex-start',
    marginTop: 8,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: '#FFFFFF',
  },
  bannerActionText: {
    fontSize: 12,
    fontWeight: '700',
  },
  badge: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
});
