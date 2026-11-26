/** How long the Clipboard API may take before the textarea is tried: some browsers leave the promise pending (a permission prompt
    that never shows), and the tap's user activation, which the textarea's copy needs, lasts only a few seconds */
export const CLIPBOARD_MS = 800;

/**
 * Copies text inside a tap (#24): the Clipboard API, then a hidden textarea with execCommand('copy'). True once either worked;
 * false when both fail, and the caller then selects the text for the visitor to copy (#27). Focus goes back where it was.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      let timer = 0;
      const late = new Promise<never>((_, reject) => {
        timer = window.setTimeout(() => reject(new Error('clipboard timed out')), CLIPBOARD_MS);
      });
      try {
        await Promise.race([navigator.clipboard.writeText(text), late]);
      } finally {
        clearTimeout(timer);
      }
      return true;
    }
  } catch {
    // refused or stuck (no permission, an in-app browser): try the textarea
  }
  const before = document.activeElement as HTMLElement | null;
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.setAttribute('aria-hidden', 'true');
  area.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none';
  document.body.append(area);
  let ok = false;
  try {
    area.focus({ preventScroll: true });
    area.select();
    area.setSelectionRange(0, text.length);
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  area.remove();
  before?.focus({ preventScroll: true });
  return ok;
}
