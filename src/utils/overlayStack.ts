interface OverlayEntry {
  id: string;
  close: () => void;
}

const stack: OverlayEntry[] = [];

/**
 * Registers an open modal / bottom sheet / fullscreen overlay onto a LIFO stack.
 * Returns a cleanup callback that removes this entry when the overlay closes.
 */
export function pushOverlayClose(id: string, close: () => void): () => void {
  const existingIdx = stack.findIndex((entry) => entry.id === id);
  if (existingIdx !== -1) {
    stack.splice(existingIdx, 1);
  }
  stack.push({ id, close });

  return () => {
    const idx = stack.findIndex((entry) => entry.id === id);
    if (idx !== -1) {
      stack.splice(idx, 1);
    }
  };
}

/**
 * Closes the topmost open overlay if any exist.
 * Returns true if an overlay was closed, false otherwise.
 */
export function closeTopOverlay(): boolean {
  const top = stack[stack.length - 1];
  if (!top) return false;
  top.close();
  return true;
}

export function getOpenOverlayCount(): number {
  return stack.length;
}
