import React from 'react';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { Keyboard, Modal, ScrollView } from 'react-native';
import { useForm, FieldValues } from 'react-hook-form';
import InputSelect from '../src/components/Form/inputs/InputSelect';

function Fixture({ empty = false, disabled = false }) {
  const form = useForm<FieldValues>({ defaultValues: { category: '' } });
  return (
    <InputSelect
      name="category"
      form={form}
      label="Kategori"
      disabled={disabled}
      options={empty ? [] : [{ id: 'fish', name: 'Balık' }]}
    />
  );
}
let renderer: ReactTestRenderer;
beforeEach(() => {
  jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => {});
});
afterEach(() => {
  act(() => renderer?.unmount());
  jest.restoreAllMocks();
});
const press = (id: string) =>
  act(() => renderer.root.findAllByProps({ testID: id })[0].props.onPress());
test('mounts only the open picker, selects and reopens', async () => {
  await act(async () => {
    renderer = create(<Fixture />);
  });
  expect(renderer.root.findAllByType(Modal)).toHaveLength(0);
  press('select-category');
  expect(Keyboard.dismiss).toHaveBeenCalled();
  expect(renderer.root.findAllByType(Modal)).toHaveLength(1);
  expect(
    renderer.root.findByType(ScrollView).props.keyboardShouldPersistTaps,
  ).toBe('handled');
  press('select-category-option-0');
  expect(renderer.root.findAllByType(Modal)).toHaveLength(0);
  press('select-category');
  press('select-category-close');
  expect(renderer.root.findAllByType(Modal)).toHaveLength(0);
});
test('empty picker can close through backdrop and native request', async () => {
  await act(async () => {
    renderer = create(<Fixture empty />);
  });
  press('select-category');
  expect(JSON.stringify(renderer.toJSON())).toContain('Seçenek bulunamadı');
  press('select-category-backdrop');
  press('select-category');
  act(() => renderer.root.findByType(Modal).props.onRequestClose());
  expect(renderer.root.findAllByType(Modal)).toHaveLength(0);
});
test('disabled picker does not open', async () => {
  await act(async () => {
    renderer = create(<Fixture disabled />);
  });
  press('select-category');
  expect(renderer.root.findAllByType(Modal)).toHaveLength(0);
});
