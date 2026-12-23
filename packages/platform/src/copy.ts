/** Copies text. Some browsers refuse the new way, as inside a frame of another page. The old way often still works there. */
export async function copy(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch (error) {
    const focused = document.activeElement as HTMLElement | null, box = document.createElement('textarea');
    box.value = text;
    box.readOnly = true;
    // Out of sight, and large enough that phones do not zoom in on it.
    box.style.cssText = 'position:fixed;top:0;left:-200vw;font-size:16px';
    document.body.append(box);
    box.select();
    box.setSelectionRange(0, text.length);
    const done = document.execCommand('copy');
    box.remove();
    focused?.focus({ preventScroll: true });
    if (!done) throw error;
  }
}
