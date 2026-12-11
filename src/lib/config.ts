export const API_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:4020").replace(/\/$/, "");
export const OAUTH_CLIENT_ID = import.meta.env.VITE_OAUTH_CLIENT_ID ?? "autojob-frontend";
export const WS_URL = API_URL.replace(/^http/, "ws");
