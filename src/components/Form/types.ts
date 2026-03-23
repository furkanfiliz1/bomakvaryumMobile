import { UseFormReturn } from 'react-hook-form';
import { SchemaField, SchemaInputType } from './enums';

export type Entries = [string, string | ((values: SelectOption) => string)];

export interface IInput {
  name: string;
  form: UseFormReturn;
  label?: string;
  mb?: number;
  mt?: number;
  type?: string;
  minRows?: number;
  maxRows?: number;
  readonly?: boolean;
  size?: 'medium' | 'small';
  visible?: boolean;
  trim?: boolean;
  maxLength?: number;
  inputType?: 'string' | 'number';
  currency?: string;
  autoFocus?: boolean;
  placeholder?: string;
  tooltipText?: string;
  subText?: string;
  disabled?: boolean;
}

export interface IInputSelect extends IInput {
  options?: SelectOptions;
  entries?: Entries;
  disabled?: boolean;
  defaultTitle?: string;
  showSelectOption?: boolean;
  showSelectOptionText?: string;
}

export type SelectOption = Record<string, unknown>;
export type SelectOptions = SelectOption[];

export type RadioOption = Record<string, unknown>;
export type RadioOptions = RadioOption[];

export interface SchemaMeta {
  name: string;
  col: number;
  label: string;
  field: SchemaField;
  fields?: SchemaMeta[];
  fieldType: string;
  type?: SchemaInputType;
  maxRows?: number;
  mb?: number;
  options?: SelectOptions;
  readonly?: boolean;
  visible?: boolean;
  entries?: Entries;
  maxLength?: number;
  trim?: boolean;
  element?: () => React.JSX.Element;
  inputType?: 'string' | 'number';
  autoFocus?: boolean;
  disabled?: boolean;
  defaultTitle?: string;
  placeholder?: string;
  radios?: RadioOptions;
  size?: 'small' | 'medium';
  tooltipText?: string;
  subText?: string;
}
