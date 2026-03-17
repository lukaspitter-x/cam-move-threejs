const defaults = {
  moveSpeed: 10,
  shiftMultiplier: 2.5,
  orbitDamping: 0.1,
} as const;

export type Settings = typeof defaults;

let settings: Settings = { ...defaults };
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

export function getSettings(): Readonly<Settings> {
  return settings;
}

export function updateSettings(patch: Partial<Settings>) {
  settings = { ...settings, ...patch };
  emit();
}

export function resetSettings() {
  settings = { ...defaults };
  emit();
}

export function getDefaults(): Readonly<Settings> {
  return defaults;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

import { useSyncExternalStore } from "react";

export function useSettings(): Readonly<Settings> {
  return useSyncExternalStore(subscribe, getSettings, getSettings);
}
