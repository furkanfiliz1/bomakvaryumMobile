import * as yup from 'yup';

/**
 * Turkish Phone Number Validation
 */
yup.addMethod(yup.string, 'validPhone', function (messageError: string) {
  return this.test('validPhone', messageError, (value) => {
    if (value && value.length > 0) {
      const cleaned = value.replace(/\D/g, '');
      const normalized = cleaned.startsWith('0') ? cleaned.substring(1) : cleaned;
      const mobilePattern = /^5\d{9}$/;
      const landlinePattern = /^[2-4]\d{9}$/;
      return mobilePattern.test(normalized) || landlinePattern.test(normalized);
    }
    return true;
  });
});

yup.addMethod(yup.string, 'validEmail', function (messageError: string) {
  return this.test('validEmail', messageError, (value) => {
    if (value && value.length > 0) {
      return /^[A-Za-z0-9._+\-']+@[A-Za-z0-9.-]+\.[a-z]{2,}$/g.test(value);
    }
    return true;
  });
});

yup.addMethod(yup.number, 'validYear', function (messageError: string) {
  return this.test('validYear', messageError, (value) => {
    if (value && value > 1800 && value < 2500) {
      return true;
    }
    return false;
  });
});

declare module 'yup' {
  interface StringSchema {
    validPhone(message: string): StringSchema;
    validEmail(message: string): StringSchema;
  }

  interface NumberSchema {
    validYear(message: string): NumberSchema;
  }
}

export default yup;
