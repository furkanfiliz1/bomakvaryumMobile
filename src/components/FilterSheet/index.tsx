import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import BottomSheet from '../BottomSheet';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { borderRadius } from '../../theme/borderRadius';
import Icon from '../Icon';

/* ─── FilterButton (Header'da kullanılacak) ─── */

export interface FilterButtonProps {
  onPress: () => void;
  activeCount?: number;
}

export function FilterButton({ onPress, activeCount = 0 }: FilterButtonProps) {
  return (
    <TouchableOpacity
      style={[styles.filterBtn, activeCount > 0 && styles.filterBtnActive]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <Icon
        name="sliders-horizontal"
        size={16}
        color={activeCount > 0 ? colors.primary.main : colors.neutral[700]}
      />
      <Text
        style={[
          styles.filterBtnText,
          activeCount > 0 && styles.filterBtnTextActive,
        ]}
      >
        Filtreler
      </Text>
      {activeCount > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{activeCount}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

/* ─── FilterSheet ─── */

export interface FilterSheetProps {
  visible: boolean;
  onClose: () => void;
  onApply: () => void;
  onClear: () => void;
  children: React.ReactNode;
}

export default function FilterSheet({
  visible,
  onClose,
  onApply,
  onClear,
  children,
}: FilterSheetProps) {
  const handleApply = () => {
    onApply();
    onClose();
  };

  const handleClear = () => {
    onClear();
    onClose();
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Filtreler">
      <View style={styles.content}>{children}</View>

      <View style={styles.buttons}>
        <TouchableOpacity
          style={[styles.btn, styles.clearBtn]}
          onPress={handleClear}
          activeOpacity={0.7}
        >
          <Text style={styles.clearBtnText}>Temizle</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.btn, styles.applyBtn]}
          onPress={handleApply}
          activeOpacity={0.8}
        >
          <Text style={styles.applyBtnText}>Uygula</Text>
        </TouchableOpacity>
      </View>
    </BottomSheet>
  );
}

/* ─── Styles ─── */

const styles = StyleSheet.create({
  /* FilterButton */
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm - 2,
    borderWidth: 1.5,
    borderColor: colors.grey[300],
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm - 1,
  },
  filterBtnActive: {
    borderColor: colors.primary.main,
    backgroundColor: colors.primary[200],
  },
  filterBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.neutral[700],
  },
  filterBtnTextActive: {
    color: colors.primary.main,
  },
  badge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.primary.main,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.common.white,
  },

  /* FilterSheet */
  content: {
    marginBottom: spacing.xl,
  },
  buttons: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  btn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
  },
  clearBtn: {
    borderWidth: 1.5,
    borderColor: colors.primary.main,
    backgroundColor: colors.common.white,
  },
  clearBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.primary.main,
  },
  applyBtn: {
    backgroundColor: colors.primary.main,
  },
  applyBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.common.white,
  },
});
