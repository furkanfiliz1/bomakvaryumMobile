import Feather from '@expo/vector-icons/Feather';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, color, Logo, styles } from '../components/ui';
import { usePilot } from '../features/session';

export default function Login() {
  const { login, preview, testConfigured } = usePilot();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit() {
    if (busy || !testConfigured) return;
    setError('');
    if (!email.trim() || !password) {
      setError('E-posta ve parola gerekli.');
      return;
    }
    setBusy(true);
    try {
      await login(email.trim(), password);
    } catch {
      setError(
        'Giriş yapılamadı. Web testindeki e-posta ve parolayı kontrol et.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <SafeAreaView style={local.screen}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={local.content}
        >
          <View style={local.brand}>
            <Logo large />
            <Text style={local.brandText}>Bom Akvaryum</Text>
          </View>
          <Card style={local.form}>
            <Text style={styles.heading}>Giriş yap</Text>
            <Text style={styles.label}>E-posta</Text>
            <TextInput
              accessibilityLabel="E-posta"
              value={email}
              onChangeText={setEmail}
              style={local.input}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              placeholder="E-posta adresi"
              placeholderTextColor={color.muted}
            />
            <Text style={styles.label}>Parola</Text>
            <View style={local.password}>
              <TextInput
                accessibilityLabel="Parola"
                value={password}
                onChangeText={setPassword}
                style={[local.input, { flex: 1, borderWidth: 0 }]}
                secureTextEntry={!visible}
                autoCapitalize="none"
                autoComplete="current-password"
                onSubmitEditing={submit}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  visible ? 'Parolayı gizle' : 'Parolayı göster'
                }
                hitSlop={8}
                onPress={() => setVisible(!visible)}
                style={local.eye}
              >
                <Feather
                  name={visible ? 'eye-off' : 'eye'}
                  color={color.muted}
                  size={19}
                />
              </Pressable>
            </View>
            {error ? (
              <Text accessibilityRole="alert" style={{ color: color.error }}>
                {error}
              </Text>
            ) : null}
            <Button onPress={submit} disabled={busy || !testConfigured}>
              {busy ? 'Giriş yapılıyor…' : 'Giriş yap'}
            </Button>
            {!testConfigured && (
              <Text style={styles.muted}>
                Test hesabı bağlantısı yapılandırılmadı.
              </Text>
            )}
            <Button outline onPress={preview} disabled={busy}>
              Örnek verilerle aç
            </Button>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
const local = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.background },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 22,
    gap: 28,
  },
  brand: { alignItems: 'center', gap: 10 },
  brandText: { color: color.ink, fontSize: 23, fontWeight: '700' },
  form: { width: '100%', maxWidth: 420, padding: 22, gap: 12 },
  input: {
    borderRadius: 8,
    borderColor: color.edge,
    borderWidth: 1,
    minHeight: 48,
    paddingHorizontal: 12,
    color: color.ink,
    backgroundColor: color.white,
    fontSize: 16,
  },
  password: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    borderColor: color.edge,
  },
  eye: { padding: 12 },
});
