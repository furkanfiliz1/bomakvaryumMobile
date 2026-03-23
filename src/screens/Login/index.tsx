import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import Icon from '../../components/Icon';
import { Form, fields } from '../../components/Form';
import LoadingButton from '../../components/LoadingButton';
import { useAppDispatch } from '../../hooks';
import { authRedux } from '../../store';
import { userService } from '../../services/userService';
import { useNotice } from '../../components/Notice';
import yup from '../../validation';
import { colors } from '../../theme/colors';

const initialValues = {
  UserName: '',
  Password: '',
};

const schema = yup.object({
  UserName: fields.text.required('Bu alan zorunludur').label('Kullanıcı Adı'),
  Password: fields.password.required('Bu alan zorunludur').label('Şifre'),
});

type FormValues = yup.InferType<typeof schema>;

export default function LoginScreen() {
  const dispatch = useAppDispatch();
  const notice = useNotice();
  const [isLoading, setIsLoading] = useState(false);

  const form = useForm<FormValues>({
    defaultValues: initialValues,
    resolver: yupResolver(schema),
  });

  const onSubmit = async (values: FormValues) => {
    setIsLoading(true);
    try {
      const user = await userService.validateUser(
        values.UserName,
        values.Password,
      );

      if (user) {
        const token = `token_${Math.random()
          .toString(36)
          .substr(2, 9)}_${Date.now()}`;

        dispatch(
          authRedux.login({
            token,
            user: {
              userName: user.username,
              email: `${user.username}@example.com`,
            },
          }),
        );

        notice({
          variant: 'success',
          title: 'Başarılı',
          message: `Hoşgeldiniz ${user.username}!`,
          icon: 'check-circle',
        });
      } else {
        notice({
          variant: 'error',
          title: 'Başarısız',
          message: 'Kullanıcı adı veya şifre yanlış',
          icon: 'x-circle',
        });
      }
    } catch (error) {
      console.error('Login error:', error);
      notice({
        variant: 'error',
        title: 'Hata',
        message: 'Giriş işlemi sırasında hata oluştu',
        icon: 'alert-circle',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Card Container — web'deki ContentStyle karşılığı */}
        <View style={styles.card}>
          {/* Logo Area */}
          <View style={styles.logoContainer}>
            <View style={styles.logoBox}>
              <Icon name="anchor" size={32} color={colors.error[700]} />
            </View>
            <Text style={styles.portalTitle}>Operasyonel Portal</Text>
            <View style={styles.portalTitleLine} />
          </View>

          {/* Form Area */}
          <View style={styles.formContainer}>
            <Text style={styles.formTitle}>Giriş Yap</Text>
            <Text style={styles.formSubtitle}>Hesabınıza giriş yapın</Text>

            <View style={styles.formFields}>
              <Form form={form} schema={schema}>
                <View style={styles.buttonContainer}>
                  <LoadingButton
                    title="Giriş Yap"
                    onPress={form.handleSubmit(onSubmit)}
                    loading={isLoading}
                    color={colors.error[700]}
                  />
                </View>
              </Form>
            </View>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: colors.common.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.grey.A300,
    borderTopWidth: 4,
    borderTopColor: colors.error[700],
    width: '100%',
    maxWidth: 400,
    overflow: 'hidden',
  },
  // Logo
  logoContainer: {
    alignItems: 'center',
    paddingTop: 24,
    paddingBottom: 0,
    paddingHorizontal: 24,
  },
  logoBox: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors.common.white,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
    borderWidth: 1,
    borderColor: colors.grey[100],
    marginBottom: 12,
  },
  portalTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: colors.grey[700],
    letterSpacing: 0.5,
  },
  portalTitleLine: {
    width: '60%',
    height: 2,
    backgroundColor: colors.error[700],
    borderRadius: 1,
    marginTop: 4,
    opacity: 0.6,
  },
  // Form
  formContainer: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 32,
    alignItems: 'center',
  },
  formTitle: {
    fontSize: 24,
    fontWeight: '600',
    color: colors.dark[800],
    marginBottom: 4,
  },
  formSubtitle: {
    fontSize: 14,
    color: colors.grey[600],
    marginBottom: 24,
  },
  formFields: {
    width: '100%',
  },
  buttonContainer: {
    marginTop: 16,
  },
});
