export type Listener<T> = (e: T) => void;

export class Emitter<T> {
  private listeners: Set<Listener<T>> = new Set();
  on(fn: Listener<T>) { this.listeners.add(fn); }
  off(fn: Listener<T>) { this.listeners.delete(fn); }
  emit(e: T) { this.listeners.forEach(fn => fn(e)); }
}
