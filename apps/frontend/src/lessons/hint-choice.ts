const STORAGE_KEY = 'open-lang-word-hint';

/** Whether the Member switched the hint on, in this browser. */
export function readHintChoice(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'on';
  } catch {
    return false;
  }
}

/** Remembers the choice; the page keeps working when storage is unavailable. */
export function saveHintChoice(isOn: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, isOn ? 'on' : 'off');
  } catch {
    // Private mode or a full disk: the choice lasts until the page closes.
  }
}
