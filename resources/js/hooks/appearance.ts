import { useSyncExternalStore } from "react";
export type Appearance = "system" | "light" | "dark";
export function preference(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
export function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Private browsing can disable persistence. */
  }
}
function read(): Appearance {
  const value = preference("appearance");
  return value === "system" || value === "dark" ? value : "light";
}
let mode = read();
const media = window.matchMedia?.("(prefers-color-scheme: dark)");
const listeners = new Set<() => void>();
function apply() {
  document.documentElement.classList.toggle(
    "dark",
    mode === "dark" || (mode === "system" && !!media?.matches),
  );
  listeners.forEach((fn) => fn());
}
export function initializeAppearance() {
  apply();
  media?.addEventListener("change", apply);
  window.addEventListener("storage", (event) => {
    if (event.key === "appearance") {
      mode = read();
      apply();
    }
  });
}
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export function useAppearance() {
  return useSyncExternalStore(subscribe, () => mode);
}
export function setAppearance(value: Appearance) {
  mode = value;
  save("appearance", value);
  apply();
}
