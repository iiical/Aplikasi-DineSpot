import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  LayoutChangeEvent,
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { COLORS, FONTS, SHADOW_SM } from '../../theme/tokens';

/**
 * Wrapper interaktif dengan efek spring scale halus saat ditekan.
 * Tetap meneruskan testID, onPress, dan disabled langsung ke TouchableOpacity
 * agar kompatibel penuh dengan pengujian unit & aksesibilitas.
 */
interface TactileCardProps {
  children: React.ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  targetTestID?: string;
  scaleTo?: number;
  activeOpacity?: number;
  accessibilityRole?: 'button' | 'link' | 'none';
}

export function TactilePressable({
  children,
  onPress,
  disabled = false,
  style,
  containerStyle,
  targetTestID,
  scaleTo = 0.975,
  activeOpacity = 0.96,
  accessibilityRole = 'button',
}: TactileCardProps): React.JSX.Element {
  const scale = useRef(new Animated.Value(1)).current;

  const animateTo = (value: number) => {
    Animated.spring(scale, {
      toValue: value,
      useNativeDriver: true,
      speed: 36,
      bounciness: value === 1 ? 6 : 0,
    }).start();
  };

  return (
    <Animated.View style={[containerStyle, { transform: [{ scale }] }]}>
      <TouchableOpacity
        testID={targetTestID}
        disabled={disabled}
        activeOpacity={activeOpacity}
        accessibilityRole={accessibilityRole}
        style={style}
        onPress={onPress}
        onPressIn={() => {
          if (!disabled) {
            animateTo(scaleTo);
          }
        }}
        onPressOut={() => {
          animateTo(1);
        }}>
        {children}
      </TouchableOpacity>
    </Animated.View>
  );
}

/**
 * Animasi masuk editorial (slide-up + fade) dengan dukungan jeda berurutan (stagger).
 */
interface FadeSlideInProps {
  children: React.ReactNode;
  delay?: number;
  offsetY?: number;
  duration?: number;
  style?: StyleProp<ViewStyle>;
}

export function FadeSlideIn({
  children,
  delay = 0,
  offsetY = 14,
  duration = 320,
  style,
}: FadeSlideInProps): React.JSX.Element {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(offsetY)).current;

  useEffect(() => {
    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => {
      anim.stop();
    };
  }, [delay, duration, opacity, translateY]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity,
          transform: [{ translateY }],
        },
      ]}>
      {children}
    </Animated.View>
  );
}

/**
 * Titik indikator organik yang bernapas pelan untuk status aktif/live.
 */
interface PulseDotProps {
  color: string;
  size?: number;
  haloColor?: string;
}

export function PulseDot({
  color,
  size = 7,
  haloColor,
}: PulseDotProps): React.JSX.Element {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 1100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 1100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, [pulse]);

  const haloScale = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 2.1],
  });
  const haloOpacity = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.45, 0],
  });

  return (
    <View style={[styles.pulseBox, { width: size * 2, height: size * 2 }]}>
      <Animated.View
        style={[
          styles.pulseHalo,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: haloColor ?? color,
            transform: [{ scale: haloScale }],
            opacity: haloOpacity,
          },
        ]}
      />
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

/**
 * Segmented control dengan indikator aktif yang meluncur mulus (spring).
 */
export interface SlidingTabOption<T extends string> {
  key: T;
  label: string;
  count?: number;
  testID?: string;
}

interface SlidingSegmentedProps<T extends string> {
  options: readonly SlidingTabOption<T>[];
  value: T;
  onChange: (next: T) => void;
  style?: StyleProp<ViewStyle>;
  variant?: 'pill' | 'underline';
}

export function SlidingSegmented<T extends string>({
  options,
  value,
  onChange,
  style,
  variant = 'pill',
}: SlidingSegmentedProps<T>): React.JSX.Element {
  const [containerWidth, setContainerWidth] = useState(0);
  const activeIndex = Math.max(
    0,
    options.findIndex(opt => opt.key === value),
  );
  const translateX = useRef(new Animated.Value(0)).current;
  const padding = variant === 'pill' ? 3 : 0;
  const innerWidth = Math.max(0, containerWidth - padding * 2);
  const tabWidth = options.length > 0 ? innerWidth / options.length : 0;

  useEffect(() => {
    if (tabWidth <= 0) {
      return;
    }
    const anim = Animated.spring(translateX, {
      toValue: activeIndex * tabWidth,
      useNativeDriver: true,
      speed: 22,
      bounciness: 4,
    });
    anim.start();
    return () => {
      anim.stop();
    };
  }, [activeIndex, tabWidth, translateX]);

  const handleLayout = (e: LayoutChangeEvent) => {
    setContainerWidth(e.nativeEvent.layout.width);
  };

  if (variant === 'underline') {
    return (
      <View style={[styles.underlineWrap, style]} onLayout={handleLayout}>
        {options.map(opt => {
          const active = opt.key === value;
          return (
            <TouchableOpacity
              key={opt.key}
              testID={opt.testID}
              style={styles.underlineItem}
              activeOpacity={0.75}
              onPress={() => onChange(opt.key)}>
              <Text
                numberOfLines={1}
                style={[
                  styles.underlineText,
                  active && styles.underlineTextActive,
                ]}>
                {opt.label}
                {typeof opt.count === 'number' && opt.count > 0
                  ? ` · ${opt.count}`
                  : ''}
              </Text>
            </TouchableOpacity>
          );
        })}
        {tabWidth > 0 ? (
          <Animated.View
            style={[
              styles.underlineIndicator,
              {
                width: tabWidth,
                transform: [{ translateX }],
              },
            ]}
          />
        ) : null}
      </View>
    );
  }

  return (
    <View style={[styles.pillTrack, style]} onLayout={handleLayout}>
      {tabWidth > 0 ? (
        <Animated.View
          style={[
            styles.pillThumb,
            {
              width: tabWidth,
              transform: [{ translateX }],
            },
          ]}
        />
      ) : null}
      {options.map(opt => {
        const active = opt.key === value;
        return (
          <TouchableOpacity
            key={opt.key}
            testID={opt.testID}
            style={styles.pillItem}
            activeOpacity={0.8}
            onPress={() => onChange(opt.key)}>
            <Text
              numberOfLines={1}
              style={[styles.pillText, active && styles.pillTextActive]}>
              {opt.label}
              {typeof opt.count === 'number' && opt.count > 0
                ? ` (${opt.count})`
                : ''}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

/**
 * Placeholder skeleton hangat bernuansa linen (menggantikan spinner polos saat refresh).
 */
export function EditorialSkeleton({
  rows = 2,
}: {
  rows?: number;
}): React.JSX.Element {
  const pulse = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 0.9,
          duration: 650,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.45,
          duration: 650,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, [pulse]);

  return (
    <View style={styles.skeletonWrap} testID="loading-state">
      {Array.from({ length: rows }).map((_, idx) => (
        <Animated.View key={idx} style={[styles.skeletonCard, { opacity: pulse }]}>
          <View style={styles.skeletonHero} />
          <View style={styles.skeletonLineWide} />
          <View style={styles.skeletonLineMid} />
        </Animated.View>
      ))}
    </View>
  );
}

/**
 * Garis pemisah tipis dengan label opsional berhuruf kapital kecil (editorial rule).
 */
export function EditorialDivider({
  label,
  style,
}: {
  label?: string;
  style?: StyleProp<ViewStyle>;
}): React.JSX.Element {
  if (!label) {
    return <View style={[styles.simpleRule, style]} />;
  }
  return (
    <View style={[styles.labeledRuleRow, style]}>
      <View style={styles.ruleFlex} />
      <Text style={styles.ruleLabel}>{label}</Text>
      <View style={styles.ruleFlex} />
    </View>
  );
}

/**
 * Efek pop angka saat nilai berubah (mis. stepper jumlah tamu).
 */
export function PopScaleValue({
  triggerKey,
  children,
  style,
}: {
  triggerKey: string | number;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}): React.JSX.Element {
  const scale = useRef(new Animated.Value(1)).current;
  const isFirst = useRef(true);

  useEffect(() => {
    if (isFirst.current) {
      isFirst.current = false;
      return;
    }
    scale.setValue(0.86);
    const anim = Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 28,
      bounciness: 10,
    });
    anim.start();
    return () => {
      anim.stop();
    };
  }, [triggerKey, scale]);

  return (
    <Animated.View style={[style, { transform: [{ scale }] }]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pulseBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseHalo: {
    position: 'absolute',
  },
  pillTrack: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    padding: 3,
    position: 'relative',
  },
  pillThumb: {
    position: 'absolute',
    top: 3,
    bottom: 3,
    left: 3,
    backgroundColor: COLORS.surface,
    borderRadius: 9,
    ...SHADOW_SM,
  },
  pillItem: {
    flex: 1,
    paddingVertical: 7,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  pillText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    color: COLORS.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  pillTextActive: {
    color: COLORS.textPrimary,
    fontFamily: FONTS.extraBold,
  },
  underlineWrap: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    position: 'relative',
  },
  underlineItem: {
    flex: 1,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  underlineText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    color: COLORS.textMuted,
    letterSpacing: 0.2,
    fontVariant: ['tabular-nums'],
  },
  underlineTextActive: {
    color: COLORS.primary,
    fontFamily: FONTS.extraBold,
  },
  underlineIndicator: {
    position: 'absolute',
    bottom: -1,
    left: 0,
    height: 2,
    backgroundColor: COLORS.primary,
    borderRadius: 2,
  },
  skeletonWrap: {
    paddingVertical: 6,
    gap: 16,
  },
  skeletonCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    gap: 10,
  },
  skeletonHero: {
    height: 128,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceMuted,
  },
  skeletonLineWide: {
    height: 15,
    width: '68%',
    borderRadius: 6,
    backgroundColor: COLORS.surfaceMuted,
  },
  skeletonLineMid: {
    height: 12,
    width: '44%',
    borderRadius: 6,
    backgroundColor: COLORS.surfaceSoft,
  },
  simpleRule: {
    height: 1,
    backgroundColor: COLORS.borderLight,
  },
  labeledRuleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  ruleFlex: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.border,
  },
  ruleLabel: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.textMuted,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
});
