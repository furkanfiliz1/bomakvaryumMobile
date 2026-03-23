import * as Yup from 'yup';

export const userSchema = Yup.object({
  username: Yup.string()
    .required('Kullanıcı adı zorunludur')
    .min(3, 'En az 3 karakter olmalıdır')
    .label('Kullanıcı Adı'),
  password: Yup.string()
    .required('Şifre zorunludur')
    .min(6, 'En az 6 karakter olmalıdır')
    .label('Şifre'),
});

export type UserFormValues = {
  username: string;
  password: string;
};
