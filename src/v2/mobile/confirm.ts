import { Alert, Platform, type AlertButton } from 'react-native';

export function confirmAction(
  title: string,
  message?: string,
  options?: AlertButton[],
) {
  if (Platform.OS !== 'web') {
    Alert.alert(title, message, options);
    return;
  }
  const browser = globalThis as typeof globalThis & {
    confirm?: (message: string) => boolean;
    alert?: (message: string) => void;
  };
  const text = [title, message].filter(Boolean).join('\n\n');
  const accept = options?.find(
    (option) => option.style !== 'cancel' && !!option.onPress,
  );
  if (!accept) browser.alert?.(text);
  else if (browser.confirm?.(text)) accept.onPress?.();
}
