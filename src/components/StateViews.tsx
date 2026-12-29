import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusReservasi } from '../data/models';
import { COLORS, FONTS } from '../theme/tokens';
import { getStatusReservasiMeta } from '../utils/formatters';
import { SearchIcon } from './Icons';

interface LoadingStateProps {
  message?: string;
}

export function LoadingState({
  message = 'Memuat...',
}: LoadingStateProps): React.JSX.Element {
  return (
    <View style={styles.centerBox} testID="loading-state">
      <ActivityIndicator size="large" color={COLORS.primary} />
      <Text style={styles.loadingText}>{message}</Text>
    </View>
  );
}

interface EmptyStateProps {
  title: string;
  description?: string;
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
      <View style={styles.emptyIconBox}>
        <SearchIcon color={COLORS.primary} size={22} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      {description ? (
        <Text style={styles.emptyDescription}>{description}</Text>
      ) : null}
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
  error: {
    bg: COLORS.errorBg,
    border: COLORS.errorBorder,
    text: COLORS.errorText,
  },
  warning: {
    bg: COLORS.warningBg,
    border: COLORS.warningBorder,
    text: COLORS.warningText,
  },
  info: {
    bg: COLORS.infoBg,
    border: COLORS.infoBorder,
    text: COLORS.infoText,
  },
  success: {
    bg: COLORS.successBg,
    border: COLORS.successBorder,
    text: COLORS.successText,
  },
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
    paddingVertical: 44,
    paddingHorizontal: 28,
  },
  loadingText: {
    marginTop: 10,
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  emptyIconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 16,
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  emptyDescription: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
    marginTop: 5,
  },
  actionButton: {
    marginTop: 16,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 12,
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontFamily: FONTS.bold,
    fontSize: 13,
  },
  banner: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 12,
  },
  bannerText: {
    fontFamily: FONTS.semiBold,
    fontSize: 13,
    lineHeight: 18,
  },
  bannerActionBtn: {
    alignSelf: 'flex-start',
    marginTop: 8,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: '#FFFFFF',
  },
  bannerActionText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
  },
  badge: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
  },
});
