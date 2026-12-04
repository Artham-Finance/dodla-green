// Messages after an action, shown like the prototype's .toast: a dark pill
// near the bottom of the screen for a few seconds (components/toast.tsx).
type Listener = (text: string) => void;
let listener: Listener | null = null;

export function onToast(l: Listener | null) { listener = l; }

export function notify(title: string, message?: string) {
  const text = message ? `${title} · ${message}` : title;
  listener?.(text);
}
