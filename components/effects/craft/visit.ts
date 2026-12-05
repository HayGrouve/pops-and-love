/* What this visit (this tab) remembers: that the pop has been opened */

const OPENED_KEY = 'pops-craft-opened';

export function openedBefore() {
  try {
    return sessionStorage.getItem(OPENED_KEY) === '1';
  } catch {
    return false;
  }
}
export function rememberOpened() {
  try {
    sessionStorage.setItem(OPENED_KEY, '1');
  } catch {}
}
