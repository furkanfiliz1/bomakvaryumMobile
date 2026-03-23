export type NoticeVariant = 'success' | 'error' | 'warning' | 'info';
export type NoticeType = 'confirm' | 'dialog';

export interface NoticeOptions {
  /** 'confirm' shows Cancel + OK buttons, 'dialog' shows single OK button */
  type?: NoticeType;
  variant?: NoticeVariant;
  title?: string;
  message?: string;
  buttonTitle?: string;
  cancelTitle?: string;
  /** Lucide icon name (e.g. 'alert-circle', 'check-circle', 'alert-triangle') */
  icon?: string;
  /** If true, the returned promise rejects on cancel */
  catchOnCancel?: boolean;
}

export interface NoticeContextValue {
  notice: (options: NoticeOptions) => Promise<void>;
}
