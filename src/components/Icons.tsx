import React from 'react';
import { StyleSheet, View } from 'react-native';

interface IconProps {
  color?: string;
  size?: number;
}

export function ChevronLeftIcon({
  color = '#1A1614',
  size = 18,
}: IconProps): React.JSX.Element {
  const arm = Math.round(size * 0.46);
  return (
    <View style={[styles.iconBox, { width: size, height: size }]}>
      <View
        style={[
          styles.chevronLeftArm,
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

export function ChevronRightIcon({
  color = '#615851',
  size = 16,
}: IconProps): React.JSX.Element {
  const arm = Math.round(size * 0.46);
  return (
    <View style={[styles.iconBox, { width: size, height: size }]}>
      <View
        style={[
          styles.chevronRightArm,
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

export function ChevronDownIcon({
  color = '#615851',
  size = 16,
}: IconProps): React.JSX.Element {
  const arm = Math.round(size * 0.46);
  return (
    <View style={[styles.iconBox, { width: size, height: size }]}>
      <View
        style={[
          styles.chevronDownArm,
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

export function ArrowRightIcon({
  color = '#7D2A18',
  size = 16,
}: IconProps): React.JSX.Element {
  const shaft = Math.round(size * 0.72);
  const head = Math.round(size * 0.36);
  return (
    <View style={[styles.iconBox, { width: size, height: size }]}>
      <View
        style={[
          styles.arrowShaft,
          { width: shaft, backgroundColor: color },
        ]}
      />
      <View
        style={[
          styles.arrowHead,
          {
            right: Math.round(size * 0.14),
            width: head,
            height: head,
            borderColor: color,
          },
        ]}
      />
    </View>
  );
}

export function CloseIcon({
  color = '#615851',
  size = 14,
}: IconProps): React.JSX.Element {
  const len = Math.round(size * 0.85);
  return (
    <View style={[styles.iconBox, { width: size, height: size }]}>
      <View
        style={[
          styles.crossBar,
          { width: len, backgroundColor: color, transform: [{ rotate: '45deg' }] },
        ]}
      />
      <View
        style={[
          styles.crossBar,
          {
            width: len,
            backgroundColor: color,
            transform: [{ rotate: '-45deg' }],
          },
        ]}
      />
    </View>
  );
}

export function PlusIcon({
  color = '#1A1614',
  size = 14,
}: IconProps): React.JSX.Element {
  const len = Math.round(size * 0.85);
  return (
    <View style={[styles.iconBox, { width: size, height: size }]}>
      <View style={[styles.crossBar, { width: len, backgroundColor: color }]} />
      <View
        style={[
          styles.crossBar,
          {
            width: len,
            backgroundColor: color,
            transform: [{ rotate: '90deg' }],
          },
        ]}
      />
    </View>
  );
}

export function MinusIcon({
  color = '#1A1614',
  size = 14,
}: IconProps): React.JSX.Element {
  const len = Math.round(size * 0.85);
  return (
    <View style={[styles.iconBox, { width: size, height: size }]}>
      <View style={[styles.crossBar, { width: len, backgroundColor: color }]} />
    </View>
  );
}

export function CheckMarkIcon({
  color = '#1F5C3F',
  size = 14,
}: IconProps): React.JSX.Element {
  return (
    <View style={[styles.iconBox, { width: size, height: size }]}>
      <View
        style={[
          styles.checkMark,
          {
            width: size * 0.62,
            height: size * 0.34,
            borderColor: color,
          },
        ]}
      />
    </View>
  );
}

export function SearchIcon({
  color = '#92887F',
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

export function PinIcon({
  color = '#615851',
  size = 14,
}: IconProps): React.JSX.Element {
  const head = Math.round(size * 0.68);
  const inner = Math.max(2.5, head * 0.32);
  return (
    <View style={[styles.iconBox, { width: size, height: size }]}>
      <View
        style={[
          styles.pinHead,
          {
            width: head,
            height: head,
            borderTopLeftRadius: head / 2,
            borderTopRightRadius: head / 2,
            borderBottomLeftRadius: head / 2,
            borderColor: color,
          },
        ]}>
        <View
          style={[
            styles.pinDot,
            { width: inner, height: inner, backgroundColor: color },
          ]}
        />
      </View>
    </View>
  );
}

export function ClockIcon({
  color = '#615851',
  size = 14,
}: IconProps): React.JSX.Element {
  return (
    <View style={[styles.iconBox, { width: size, height: size }]}>
      <View
        style={[
          styles.clockRing,
          {
            width: size * 0.88,
            height: size * 0.88,
            borderRadius: size,
            borderColor: color,
          },
        ]}>
        <View
          style={[
            styles.clockHandV,
            {
              height: size * 0.28,
              top: size * 0.16,
              backgroundColor: color,
            },
          ]}
        />
        <View
          style={[
            styles.clockHandH,
            {
              width: size * 0.22,
              right: size * 0.18,
              backgroundColor: color,
            },
          ]}
        />
      </View>
    </View>
  );
}

export function StarIcon({
  color = '#B8843B',
  size = 12,
}: IconProps): React.JSX.Element {
  const sq = size * 0.62;
  return (
    <View style={[styles.iconBox, { width: size, height: size }]}>
      <View
        style={[styles.starSquare, { width: sq, height: sq, backgroundColor: color }]}
      />
      <View
        style={[
          styles.starDiamond,
          { width: sq, height: sq, backgroundColor: color },
        ]}
      />
    </View>
  );
}

export function RefreshIcon({
  color = '#7D2A18',
  size = 15,
}: IconProps): React.JSX.Element {
  const ring = size * 0.78;
  return (
    <View style={[styles.iconBox, { width: size, height: size }]}>
      <View
        style={[
          styles.refreshRing,
          {
            width: ring,
            height: ring,
            borderRadius: ring / 2,
            borderColor: color,
          },
          styles.refreshRingGap,
        ]}
      />
      <View
        style={[
          styles.refreshArrow,
          {
            top: size * 0.12,
            right: size * 0.16,
            borderColor: color,
          },
        ]}
      />
    </View>
  );
}

export function CalendarIcon({
  color = '#615851',
  size = 14,
}: IconProps): React.JSX.Element {
  return (
    <View style={[styles.iconBox, { width: size, height: size }]}>
      <View
        style={[
          styles.calendarBody,
          {
            width: size * 0.86,
            height: size * 0.78,
            borderColor: color,
          },
        ]}>
        <View
          style={[
            styles.calendarHeader,
            { height: size * 0.24, backgroundColor: color },
          ]}
        />
      </View>
      <View
        style={[
          styles.calendarPin,
          { left: size * 0.26, backgroundColor: color },
        ]}
      />
      <View
        style={[
          styles.calendarPin,
          { right: size * 0.26, backgroundColor: color },
        ]}
      />
    </View>
  );
}

export function PhoneIcon({
  color = '#615851',
  size = 14,
}: IconProps): React.JSX.Element {
  return (
    <View style={[styles.iconBox, { width: size, height: size }]}>
      <View
        style={[
          styles.phoneBody,
          {
            width: size * 0.56,
            height: size * 0.86,
            borderColor: color,
          },
        ]}>
        <View style={[styles.phoneDot, { backgroundColor: color }]} />
      </View>
    </View>
  );
}

export function UsersIcon({
  color = '#615851',
  size = 14,
}: IconProps): React.JSX.Element {
  return (
    <View style={[styles.iconBox, { width: size, height: size }]}>
      <View
        style={[
          styles.usersHead,
          {
            width: size * 0.36,
            height: size * 0.36,
            borderRadius: size,
            borderColor: color,
          },
        ]}
      />
      <View
        style={[
          styles.usersBody,
          {
            width: size * 0.72,
            height: size * 0.34,
            borderTopLeftRadius: size,
            borderTopRightRadius: size,
            borderColor: color,
          },
        ]}
      />
    </View>
  );
}

export function TicketIcon({
  color = '#7D2A18',
  size = 16,
}: IconProps): React.JSX.Element {
  return (
    <View style={[styles.iconBox, { width: size, height: size }]}>
      <View
        style={[
          styles.ticketOuter,
          {
            width: size * 0.92,
            height: size * 0.64,
            borderColor: color,
          },
        ]}>
        <View
          style={[
            styles.ticketPerf,
            { backgroundColor: color, marginLeft: size * 0.28 },
          ]}
        />
      </View>
    </View>
  );
}

export function CompassTabIcon({
  color = '#615851',
}: IconProps): React.JSX.Element {
  return (
    <View style={styles.tabIconBox}>
      <View style={[styles.compassOuter, { borderColor: color }]}>
        <View style={[styles.compassDiamond, { backgroundColor: color }]} />
      </View>
    </View>
  );
}

export function ReceiptTabIcon({
  color = '#615851',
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
  color = '#615851',
}: IconProps): React.JSX.Element {
  return (
    <View style={styles.tabIconBox}>
      <View style={[styles.userHead, { borderColor: color }]} />
      <View style={[styles.userBody, { borderColor: color }]} />
    </View>
  );
}

export function StoreTabIcon({
  color = '#615851',
}: IconProps): React.JSX.Element {
  return (
    <View style={styles.tabIconBox}>
      <View style={[styles.storeRoof, { borderColor: color }]} />
      <View style={[styles.storeBase, { borderColor: color }]} />
    </View>
  );
}

export function GridTabIcon({
  color = '#615851',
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
  color = '#615851',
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
  arrowShaft: {
    height: 1.7,
    borderRadius: 1,
  },
  arrowHead: {
    position: 'absolute',
    borderTopWidth: 1.7,
    borderRightWidth: 1.7,
    transform: [{ rotate: '45deg' }],
  },
  checkMark: {
    borderLeftWidth: 2,
    borderBottomWidth: 2,
    transform: [{ rotate: '-45deg' }, { translateY: -1 }],
  },
  pinHead: {
    borderBottomRightRadius: 1,
    borderWidth: 1.6,
    transform: [{ rotate: '45deg' }, { translateY: -1 }, { translateX: -1 }],
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinDot: {
    borderRadius: 99,
  },
  clockRing: {
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clockHandV: {
    position: 'absolute',
    width: 1.5,
    borderRadius: 1,
  },
  clockHandH: {
    position: 'absolute',
    height: 1.5,
    borderRadius: 1,
  },
  starSquare: {
    borderRadius: 1.5,
  },
  starDiamond: {
    position: 'absolute',
    borderRadius: 1.5,
    transform: [{ rotate: '45deg' }],
  },
  refreshRing: {
    borderWidth: 1.7,
  },
  refreshRingGap: {
    borderRightColor: 'transparent',
  },
  refreshArrow: {
    position: 'absolute',
    width: 4.5,
    height: 4.5,
    borderTopWidth: 1.7,
    borderRightWidth: 1.7,
    transform: [{ rotate: '65deg' }],
  },
  calendarBody: {
    borderWidth: 1.5,
    borderRadius: 3,
    marginTop: 1,
    overflow: 'hidden',
  },
  calendarHeader: {
    opacity: 0.9,
  },
  calendarPin: {
    position: 'absolute',
    top: 0,
    width: 1.5,
    height: 3.5,
    borderRadius: 1,
  },
  phoneBody: {
    borderWidth: 1.5,
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 1.8,
  },
  phoneDot: {
    width: 2.5,
    height: 2.5,
    borderRadius: 2,
  },
  usersHead: {
    borderWidth: 1.5,
    marginBottom: 1,
  },
  usersBody: {
    borderWidth: 1.5,
    borderBottomWidth: 0,
  },
  ticketOuter: {
    borderWidth: 1.6,
    borderRadius: 3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ticketPerf: {
    width: 1,
    height: '65%',
    opacity: 0.6,
  },
  chevronLeftArm: {
    borderLeftWidth: 2,
    borderBottomWidth: 2,
    transform: [{ rotate: '45deg' }, { translateX: 1.5 }],
  },
  chevronRightArm: {
    borderRightWidth: 1.9,
    borderTopWidth: 1.9,
    transform: [{ rotate: '45deg' }, { translateX: -1.5 }],
  },
  chevronDownArm: {
    borderRightWidth: 1.9,
    borderBottomWidth: 1.9,
    transform: [{ rotate: '45deg' }, { translateY: -1.5 }],
  },
  crossBar: {
    position: 'absolute',
    height: 1.8,
    borderRadius: 1,
  },
  searchRing: {
    borderWidth: 1.8,
    transform: [{ translateX: -1.5 }, { translateY: -1.5 }],
  },
  searchHandle: {
    position: 'absolute',
    width: 6,
    height: 1.8,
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
    width: 17,
    height: 17,
    borderRadius: 8.5,
    borderWidth: 1.7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compassDiamond: {
    width: 5.5,
    height: 5.5,
    borderRadius: 1,
    transform: [{ rotate: '45deg' }],
  },
  receiptBox: {
    width: 14,
    height: 16,
    borderWidth: 1.7,
    borderRadius: 3,
    paddingHorizontal: 2,
    justifyContent: 'center',
    gap: 2.5,
  },
  receiptLine: {
    height: 1.6,
    borderRadius: 1,
    width: '100%',
  },
  receiptLineShort: {
    width: '62%',
  },
  userHead: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    borderWidth: 1.7,
    marginBottom: 1.5,
  },
  userBody: {
    width: 13.5,
    height: 7,
    borderTopLeftRadius: 7,
    borderTopRightRadius: 7,
    borderWidth: 1.7,
    borderBottomWidth: 0,
  },
  storeRoof: {
    width: 16,
    height: 5,
    borderWidth: 1.7,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
    marginBottom: 1,
  },
  storeBase: {
    width: 13,
    height: 9,
    borderWidth: 1.7,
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
    borderWidth: 1.6,
    borderRadius: 2,
  },
  checkCircle: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkTick: {
    width: 7,
    height: 4,
    borderLeftWidth: 1.7,
    borderBottomWidth: 1.7,
    transform: [{ rotate: '-45deg' }, { translateY: -0.5 }],
  },
});
