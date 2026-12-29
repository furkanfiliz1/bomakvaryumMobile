import { useEffect, useRef, useState } from 'react';
import { Keyboard, ScrollView, Text, TextInput, View } from 'react-native';
import type { Expense } from '../../../src/v2/types/expense';
import { calendarDay } from '../../../src/v2/utils/reportPeriod';
import { validDay } from '../../../src/v2/utils/breeding';
import { OptionList, Panel } from '../components/choice';
import { FormSelect, fieldStyle } from '../components/FormSelect';
import { Button, color, Notice, styles } from '../components/ui';
import { usePilot, type ExpenseOptions } from './session';

export const payments = [
  { id: 'nakit', name: 'Nakit' },
  { id: 'kart', name: 'Kart' },
  { id: 'havale', name: 'Havale' },
] as const;
const optional = { id: '', name: 'Belirtilmemiş' };
const labels = {
  category: 'Gider kategorisi',
  operator: 'Kullanıcı',
  payment: 'Ödeme tipi',
  customer: 'Müşteri',
};

export function ExpenseForm({
  onClose,
  onSaved,
  expense,
}: {
  expense?: Expense;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { expenseOptions, newExpenseId, saveExpense, updateExpense, session } =
    usePilot();
  const operationId = useRef<string | undefined>(undefined);
  const submitting = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [options, setOptions] = useState<ExpenseOptions>();
  const [attempt, setAttempt] = useState(0);
  const [optionError, setOptionError] = useState(false);
  const [field, setField] = useState<keyof typeof labels>();
  const [values, setValues] = useState({
    category: expense?.category || '',
    operator: expense?.userId || '',
    payment: expense?.paymentType || '',
    customer: expense?.relatedPartyId || '',
  });
  const [date, setDate] = useState(calendarDay(expense?.date || new Date()));
  const [amount, setAmount] = useState(expense ? String(expense.amount) : '');
  const [note, setNote] = useState(expense?.description || '');
  const legacy = (
    items: ExpenseOptions['categories'],
    id?: string,
    name?: string,
  ) =>
    id && !items.some((entry) => entry.id === id)
      ? [...items, { id, name: name || id }]
      : items;

  useEffect(() => {
    let mounted = true;
    expenseOptions().then(
      (next) => {
        if (!mounted) return;
        setOptions(next);
        const current = next.operators.find(
          (user) => user.id === session?.user.uid,
        );
        if (current)
          setValues((previous) => ({
            ...previous,
            operator: previous.operator || current.id,
          }));
      },
      () => {
        if (mounted) setOptionError(true);
      },
    );
    return () => {
      mounted = false;
    };
  }, [expenseOptions, attempt, session?.user.uid]);

  const lists = {
    category: legacy(options?.categories || [], expense?.category),
    operator: legacy(
      options?.operators || [],
      expense?.userId,
      expense?.userName,
    ),
    payment: legacy([optional, ...payments], expense?.paymentType),
    customer: legacy(
      [{ id: '', name: 'İlişkisiz' }, ...(options?.customers || [])],
      expense?.relatedPartyId,
    ),
  };
  async function save() {
    if (submitting.current) return;
    setError('');
    const category = lists.category.find((item) => item.id === values.category);
    const operator = lists.operator.find((item) => item.id === values.operator);
    const parsed = amount.trim().replace(',', '.');
    const total = Number(parsed);
    if (!validDay(date.trim())) {
      setError('Geçerli bir tarih girin (YYYY-AA-GG).');
      return;
    }
    if (!category || !operator) {
      setError('Kategori ve kullanıcı seçin.');
      return;
    }
    if (
      !/^\d+(\.\d{1,2})?$/.test(parsed) ||
      !Number.isFinite(total) ||
      total <= 0
    ) {
      setError(
        'Pozitif bir tutar girin. En fazla iki ondalık basamak kullanın.',
      );
      return;
    }
    submitting.current = true;
    setBusy(true);
    try {
      const input = {
        date: new Date(date.trim() + 'T12:00:00+03:00'),
        amount: total,
        category: category.id,
        userId: operator.id,
        userName: operator.name,
        paymentType: values.payment,
        relatedPartyId: values.customer,
        description: note.trim(),
      };
      if (expense?.id) await updateExpense(expense.id, input);
      else {
        operationId.current ??= newExpenseId();
        await saveExpense(operationId.current, input);
      }
      Keyboard.dismiss();
      onSaved();
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : 'Gider kaydedilemedi.');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <Panel
      title={field ? labels[field] : expense ? 'Gider düzenle' : 'Gider ekle'}
      onClose={() => {
        if (submitting.current) return;
        Keyboard.dismiss();
        if (field) setField(undefined);
        else onClose();
      }}
    >
      {field ? (
        <>
          <OptionList
            key={field}
            options={lists[field]}
            value={values[field]}
            onChange={(next) => {
              setValues((previous) => ({ ...previous, [field]: next }));
              Keyboard.dismiss();
              setField(undefined);
            }}
          />
          <Button outline onPress={() => setField(undefined)}>
            Forma dön
          </Button>
        </>
      ) : (
        <>
          {optionError ? (
            <>
              <Notice warning>Gider seçenekleri okunamadı.</Notice>
              <Button
                outline
                onPress={() => {
                  setOptionError(false);
                  setAttempt((n) => n + 1);
                }}
              >
                Tekrar yükle
              </Button>
            </>
          ) : !options ? (
            <Text style={styles.muted}>Gider seçenekleri yükleniyor…</Text>
          ) : (
            <ScrollView
              keyboardShouldPersistTaps="handled"
              style={{ flexGrow: 0 }}
              contentContainerStyle={{ gap: 8 }}
            >
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ gap: 4, flex: 1 }}>
                  <Text style={styles.label}>Tarih</Text>
                  <TextInput
                    accessibilityLabel="Tarih"
                    value={date}
                    onChangeText={setDate}
                    editable={!busy}
                    autoCorrect={false}
                    maxLength={10}
                    placeholder="YYYY-AA-GG"
                    style={fieldStyle}
                  />
                </View>
                <View style={{ gap: 4, flex: 1 }}>
                  <Text style={styles.label}>Tutar (₺)</Text>
                  <TextInput
                    accessibilityLabel="Tutar"
                    value={amount}
                    onChangeText={setAmount}
                    editable={!busy}
                    keyboardType="decimal-pad"
                    placeholder="0,00"
                    placeholderTextColor={color.muted}
                    style={fieldStyle}
                  />
                </View>
              </View>
              {(Object.keys(labels) as (keyof typeof labels)[]).map((key) => (
                <FormSelect
                  key={key}
                  label={labels[key]}
                  value={
                    lists[key].find((item) => item.id === values[key])?.name
                  }
                  onPress={() => {
                    if (!busy) setField(key);
                  }}
                />
              ))}
              <Text style={styles.label}>Açıklama</Text>
              <TextInput
                accessibilityLabel="Açıklama"
                value={note}
                onChangeText={setNote}
                editable={!busy}
                multiline
                style={[fieldStyle, { minHeight: 62, paddingVertical: 8 }]}
              />
              {!!error && <Notice warning>{error}</Notice>}
            </ScrollView>
          )}
          <Button onPress={save} disabled={!options || busy}>
            {busy ? 'Kaydediliyor…' : 'Kaydet'}
          </Button>
        </>
      )}
    </Panel>
  );
}
