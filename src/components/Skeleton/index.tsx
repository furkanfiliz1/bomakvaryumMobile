import React, { useEffect } from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { colors } from '../../theme/colors';
import { borderRadius as br } from '../../theme/borderRadius';
import { spacing } from '../../theme/spacing';
import { shadows } from '../../theme/shadows';

const AnimatedLinearGradient = Animated.createAnimatedComponent(LinearGradient);

/* ─── Shimmer Base ─── */

interface ShimmerProps {
  width?: number | string;
  height?: number;
  borderRadius?: number;
  style?: ViewStyle;
}

export function Shimmer({
  width = '100%',
  height = 16,
  borderRadius = br.md,
  style,
}: ShimmerProps) {
  const translateX = useSharedValue(-1);

  useEffect(() => {
    translateX.value = withRepeat(
      withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.ease) }),
      -1, // infinite
      false, // no reverse
    );
  }, [translateX]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value * 200 }],
  }));

  return (
    <View
      style={[
        styles.shimmerBase,
        {
          width: width as ViewStyle['width'],
          height,
          borderRadius,
        },
        style,
      ]}
    >
      <AnimatedLinearGradient
        colors={[
          colors.grey[300],
          colors.grey[200],
          colors.common.white,
          colors.grey[200],
          colors.grey[300],
        ]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={[styles.shimmerGradient, animatedStyle]}
      />
    </View>
  );
}

/* ─── Skeleton Card ─── */

export function SkeletonCard() {
  return (
    <View style={styles.card}>
      <View style={styles.cardContent}>
        <Shimmer width="65%" height={14} borderRadius={br.sm} />
        <Shimmer
          width="40%"
          height={11}
          borderRadius={br.sm}
          style={{ marginTop: spacing.xs + 2 }}
        />
      </View>
      <View style={styles.cardActions}>
        <Shimmer width={34} height={34} borderRadius={br.md} />
        <Shimmer width={34} height={34} borderRadius={br.md} />
      </View>
    </View>
  );
}

/* ─── Skeleton List ─── */

interface SkeletonListProps {
  count?: number;
}

export function SkeletonList({ count = 5 }: SkeletonListProps) {
  return (
    <View style={styles.list}>
      {Array.from({ length: count }).map((_, i) => (
        <View key={i}>
          <SkeletonCard />
          {i < count - 1 && <View style={styles.separator} />}
        </View>
      ))}
    </View>
  );
}

/* ─── Styles ─── */

const styles = StyleSheet.create({
  shimmerBase: {
    backgroundColor: colors.grey[300],
    overflow: 'hidden',
  },
  shimmerGradient: {
    ...StyleSheet.absoluteFillObject,
    width: '200%',
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.common.white,
    borderRadius: br.xl,
    padding: spacing.md,
    ...shadows.card,
  },
  cardContent: {
    flex: 1,
    gap: 0,
  },
  cardActions: {
    flexDirection: 'row',
    gap: spacing.sm - 2,
    marginLeft: spacing.sm,
  },
  list: {
    padding: spacing.md,
  },
  separator: {
    height: spacing.sm,
  },
});
