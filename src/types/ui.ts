export type ThemeMode = 'system' | 'light' | 'dark';
export type WorkspaceTab = 'edit' | 'preview';
export type ToastVariant = 'info' | 'success' | 'warning' | 'error';

export interface ToastAction {
  label: string;
  handler: () => void;
}

export interface ToastMessage {
  id: string;
  text: string;
  variant: ToastVariant;
  /** Duration in ms before auto-dismiss; 0 keeps the toast persistent. */
  durationMs: number;
  action?: ToastAction;
}
