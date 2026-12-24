export interface ConfirmRequest {
  title: string;
  message: string;
  confirmLabel: string;
  answer: (confirmed: boolean) => void;
}

let show: ((request: ConfirmRequest) => void) | null = null;

/** Set by ConfirmHost while it's mounted. */
export function setConfirmHandler(handler: typeof show): void {
  show = handler;
}

/** Asks before something that can't be undone. Closing the dialog any other way means no. */
export function confirm(title: string, message: string, confirmLabel: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (show) show({ title, message, confirmLabel, answer: resolve });
    else resolve(false);
  });
}
