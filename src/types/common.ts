export type Nullable<T> = {
  [K in keyof T]: Nullable<T[K]> | null;
};

export interface INavConfig {
  title: string;
  breadcrumbTitle: string;
  path: string;
  icon?: string;
  initialPath?: string;
  children?: INavConfig[];
  hidden?: boolean;
  groupTitle?: string;
  description?: string;
}
