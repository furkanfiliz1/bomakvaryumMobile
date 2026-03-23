import React, {
  createContext,
  useContext,
  useRef,
  useState,
  useCallback,
} from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Dimensions,
} from 'react-native';
import Icon from '../Icon';
import { colors } from '../../theme/colors';
import type { NoticeContextValue, NoticeOptions, NoticeVariant } from './types';

const NoticeContext = createContext<NoticeContextValue | null>(null);

/* ─── helpers ─── */

const VARIANT_CONFIG: Record<
  NoticeVariant,
  { bg: string; iconColor: string; defaultIcon: string }
> = {
  success: {
    bg: colors.success[200],
    iconColor: colors.success[900],
    defaultIcon: 'check-circle',
  },
  error: {
    bg: colors.error[200],
    iconColor: colors.error[900],
    defaultIcon: 'alert-circle',
  },
  warning: {
    bg: colors.warning[200],
    iconColor: colors.warning[900],
    defaultIcon: 'alert-triangle',
  },
  info: {
    bg: colors.primary[200],
    iconColor: colors.primary.main,
    defaultIcon: 'info',
  },
};

const { width: SCREEN_WIDTH } = Dimensions.get('window');

/* ─── provider ─── */

export function NoticeProvider({ children }: { children: React.ReactNode }) {
  const [visible, setVisible] = useState(false);
  const [options, setOptions] = useState<NoticeOptions>({});
  const resolveRef = useRef<(() => void) | null>(null);
  const rejectRef = useRef<(() => void) | null>(null);
  const scaleAnim = useRef(new Animated.Value(0.85)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  const open = useCallback(() => {
    setVisible(true);
    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        useNativeDriver: true,
        damping: 18,
        stiffness: 200,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start();
  }, [scaleAnim, opacityAnim]);

  const close = useCallback(() => {
    Animated.parallel([
      Animated.timing(scaleAnim, {
        toValue: 0.85,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setVisible(false);
    });
  }, [scaleAnim, opacityAnim]);

  const notice = useCallback(
    (opts: NoticeOptions): Promise<void> => {
      return new Promise((resolve, reject) => {
        resolveRef.current = resolve;
        rejectRef.current = reject;
        setOptions(opts);
        open();
      });
    },
    [open],
  );

  const handleConfirm = () => {
    close();
    setTimeout(() => resolveRef.current?.(), 180);
  };

  const handleCancel = () => {
    close();
    setTimeout(() => {
      if (options.catchOnCancel) {
        rejectRef.current?.();
      } else {
        resolveRef.current?.();
      }
    }, 180);
  };

  const variant = options.variant ?? 'info';
  const cfg = VARIANT_CONFIG[variant];
  const isConfirm = options.type === 'confirm';
  const iconName = options.icon ?? cfg.defaultIcon;

  return (
    <NoticeContext.Provider value={{ notice }}>
      {children}

      <Modal
        visible={visible}
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={handleCancel}
      >
        <Animated.View style={[styles.overlay, { opacity: opacityAnim }]}>
          <Animated.View
            style={[styles.card, { transform: [{ scale: scaleAnim }] }]}
          >
            {/* Icon Circle */}
            <View style={[styles.iconCircle, { backgroundColor: cfg.bg }]}>
              <Icon name={iconName} size={30} color={cfg.iconColor} />
            </View>

            {/* Title */}
            {options.title ? (
              <Text style={styles.title}>{options.title}</Text>
            ) : null}

            {/* Message */}
            {options.message ? (
              <Text style={styles.message}>{options.message}</Text>
            ) : null}

            {/* Buttons */}
            <View style={[styles.buttons, !isConfirm && styles.buttonsSingle]}>
              {isConfirm && (
                <TouchableOpacity
                  style={[styles.btn, styles.cancelBtn]}
                  onPress={handleCancel}
                  activeOpacity={0.7}
                >
                  <Text style={styles.cancelText}>
                    {options.cancelTitle ?? 'İptal'}
                  </Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={[
                  styles.btn,
                  styles.confirmBtn,
                  { backgroundColor: cfg.iconColor },
                ]}
                onPress={handleConfirm}
                activeOpacity={0.8}
              >
                <Text style={styles.confirmText}>
                  {options.buttonTitle ?? 'Tamam'}
                </Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </Animated.View>
      </Modal>
    </NoticeContext.Provider>
  );
}

/* ─── hook ─── */

export function useNotice(): (options: NoticeOptions) => Promise<void> {
  const ctx = useContext(NoticeContext);
  if (!ctx) {
    throw new Error('useNotice must be used within <NoticeProvider>');
  }
  return ctx.notice;
}

/* ─── styles ─── */

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: Math.min(SCREEN_WIDTH - 48, 340),
    backgroundColor: colors.common.white,
    borderRadius: 18,
    padding: 28,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 12,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.dark[900],
    textAlign: 'center',
    marginBottom: 8,
  },
  message: {
    fontSize: 14,
    color: colors.neutral[700],
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: 24,
  },
  buttons: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  buttonsSingle: {
    justifyContent: 'center',
  },
  btn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  cancelBtn: {
    backgroundColor: colors.grey[200],
  },
  cancelText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.dark[700],
  },
  confirmBtn: {
    backgroundColor: colors.primary.main,
  },
  confirmText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.common.white,
  },
});
