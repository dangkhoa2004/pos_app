import { API_ORIGIN, HttpClient } from "./http";
import { createApi } from "./resources";
import { useAuthStore } from "@/stores/auth-store";

export { ApiError, API_ORIGIN, productImageUrl } from "./http";
export type * from "./types";

const http = new HttpClient(
  `${API_ORIGIN}/api/v1`,
  () => useAuthStore.getState().token,
  () => {
    useAuthStore.getState().clear();
  },
);

/** The app's API client. Pages reach the backend only through this object. */
export const api = createApi(http);
