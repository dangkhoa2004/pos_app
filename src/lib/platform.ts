/** True inside the Tauri desktop shell, false in a plain browser (vite dev, tests). */
export function isTauriHost(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export const APP_NAME = "POS App";
