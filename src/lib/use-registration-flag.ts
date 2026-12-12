"use client";

import { useSyncExternalStore } from "react";

export const REGISTERED_STORAGE_KEY = "icon26_registered";
export const REGISTERED_EVENT = "icon26:registered";
export const MENU_STATE_EVENT = "icon26:menu-state";

function subscribeToRegisteredFlag(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(REGISTERED_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(REGISTERED_EVENT, callback);
  };
}

function getRegisteredSnapshot(): boolean {
  try {
    return window.localStorage.getItem(REGISTERED_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function getRegisteredServerSnapshot(): boolean {
  return false;
}

export function useIsRegisteredInBrowser(): boolean {
  return useSyncExternalStore(
    subscribeToRegisteredFlag,
    getRegisteredSnapshot,
    getRegisteredServerSnapshot
  );
}
