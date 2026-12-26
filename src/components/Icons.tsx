import React from 'react';
import { StyleSheet, View } from 'react-native';

interface IconProps {
  color?: string;
  size?: number;
}

export function ChevronLeftIcon({
  color = '#181615',
  size = 18,
}: IconProps): React.JSX.Element {
  const arm = Math.round(size * 0.48);
  return (
    <View style={[styles.iconBox, { width: size, height: size }]}>
      <View
        style={[
          styles.chevronArm,
          {
            width: arm,
            height: arm,
            borderColor: color,
          },
        ]}
      />
    </View>
  );
}

export function SearchIcon({
  color = '#9E9791',
  size = 16,
}: IconProps): React.JSX.Element {
  const circle = Math.round(size * 0.68);
  return (
    <View style={[styles.iconBox, { width: size, height: size }]}>
      <View
        style={[
          styles.searchRing,
          {
            width: circle,
            height: circle,
            borderRadius: circle / 2,
            borderColor: color,
          },
        ]}
      />
      <View style={[styles.searchHandle, { backgroundColor: color }]} />
    </View>
  );
}

export function CompassTabIcon({
  color = '#6B6560',
}: IconProps): React.JSX.Element {
  return (
    <View style={styles.tabIconBox}>
      <View style={[styles.compassOuter, { borderColor: color }]}>
        <View style={[styles.compassInner, { backgroundColor: color }]} />
      </View>
    </View>
  );
}

export function ReceiptTabIcon({
  color = '#6B6560',
}: IconProps): React.JSX.Element {
  return (
    <View style={styles.tabIconBox}>
      <View style={[styles.receiptBox, { borderColor: color }]}>
        <View style={[styles.receiptLine, { backgroundColor: color }]} />
        <View
          style={[
            styles.receiptLine,
            styles.receiptLineShort,
            { backgroundColor: color },
          ]}
        />
      </View>
    </View>
  );
}

export function UserTabIcon({
  color = '#6B6560',
}: IconProps): React.JSX.Element {
  return (
    <View style={styles.tabIconBox}>
      <View style={[styles.userHead, { borderColor: color }]} />
      <View style={[styles.userBody, { borderColor: color }]} />
    </View>
  );
}

export function StoreTabIcon({
  color = '#6B6560',
}: IconProps): React.JSX.Element {
  return (
    <View style={styles.tabIconBox}>
      <View style={[styles.storeRoof, { borderColor: color }]} />
      <View style={[styles.storeBase, { borderColor: color }]} />
    </View>
  );
}

export function GridTabIcon({
  color = '#6B6560',
}: IconProps): React.JSX.Element {
  return (
    <View style={styles.tabIconBox}>
      <View style={styles.gridWrap}>
        <View style={[styles.gridCell, { borderColor: color }]} />
        <View style={[styles.gridCell, { borderColor: color }]} />
        <View style={[styles.gridCell, { borderColor: color }]} />
        <View style={[styles.gridCell, { borderColor: color }]} />
      </View>
    </View>
  );
}

export function CheckCircleIcon({
  color = '#6B6560',
}: IconProps): React.JSX.Element {
  return (
    <View style={styles.tabIconBox}>
      <View style={[styles.checkCircle, { borderColor: color }]}>
        <View style={[styles.checkTick, { borderColor: color }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  iconBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  chevronArm: {
    borderLeftWidth: 2.2,
    borderBottomWidth: 2.2,
    transform: [{ rotate: '45deg' }, { translateX: 2 }],
  },
  searchRing: {
    borderWidth: 2,
    transform: [{ translateX: -1.5 }, { translateY: -1.5 }],
  },
  searchHandle: {
    position: 'absolute',
    width: 6,
    height: 2,
    borderRadius: 1,
    right: 1,
    bottom: 2,
    transform: [{ rotate: '45deg' }],
  },
  tabIconBox: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compassOuter: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compassInner: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  receiptBox: {
    width: 14,
    height: 16,
    borderWidth: 1.8,
    borderRadius: 3,
    paddingHorizontal: 2,
    justifyContent: 'center',
    gap: 2.5,
  },
  receiptLine: {
    height: 1.8,
    borderRadius: 1,
    width: '100%',
  },
  receiptLineShort: {
    width: '65%',
  },
  userHead: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    borderWidth: 1.8,
    marginBottom: 1.5,
  },
  userBody: {
    width: 13,
    height: 7,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    borderWidth: 1.8,
    borderBottomWidth: 0,
  },
  storeRoof: {
    width: 16,
    height: 5,
    borderWidth: 1.8,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
    marginBottom: 1,
  },
  storeBase: {
    width: 13,
    height: 9,
    borderWidth: 1.8,
    borderTopWidth: 0,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  gridWrap: {
    width: 16,
    height: 16,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 2,
  },
  gridCell: {
    width: 7,
    height: 7,
    borderWidth: 1.7,
    borderRadius: 2,
  },
  checkCircle: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkTick: {
    width: 7,
    height: 4,
    borderLeftWidth: 1.8,
    borderBottomWidth: 1.8,
    transform: [{ rotate: '-45deg' }, { translateY: -0.5 }],
  },
});
