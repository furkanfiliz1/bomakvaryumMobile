import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Icon from '../components/Icon';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';

interface PlaceholderScreenProps {
  title: string;
  /** Lucide icon name (e.g. 'home', 'folder', 'users') */
  icon?: string;
}

/**
 * Placeholder screen shown for pages that are not yet implemented.
 * Will be replaced with actual screens as they are developed.
 */
export default function PlaceholderScreen({
  title,
  icon,
}: PlaceholderScreenProps) {
  return (
    <View style={styles.container}>
      {icon ? (
        <View style={styles.iconCircle}>
          <Icon name={icon} size={36} color={colors.primary.main} />
        </View>
      ) : null}
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>Bu sayfa henüz geliştirilmedi</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
    padding: 20,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primary[200],
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    ...typography.h2,
    color: colors.dark[900],
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    ...typography.body2,
    color: colors.neutral[500],
    textAlign: 'center',
  },
});
