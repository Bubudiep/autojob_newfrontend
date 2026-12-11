/**
 * WebSocket client: tự kết nối lại (backoff), ping giữ kết nối, phát sự kiện cho nhiều listener.
 * URL: ws(s)://<api>/ws/realtime/?company_key=<key>; token đi qua subprotocol ["autojob.v1", "bearer.<token>"]
 * (không nằm trên URL → không lọt vào log của Nginx / proxy).
 */
import { companyKey, getAccessToken } from "@/auth/session";
import { WS_URL } from "@/lib/config";

import type { RealtimeMessage, SocketStatus } from "./events";

type Listener = (msg: RealtimeMessage) => void;
type StatusListener = (status: SocketStatus) => void;

const PING_MS = 25_000;
const MAX_BACKOFF_MS = 30_000;

export class RealtimeClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<Listener>();
  private statusListeners = new Set<StatusListener>();
  private retry = 0;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private pingTimer: ReturnType<typeof setInterval> | undefined;
  private stopped = true;
  status: SocketStatus = "idle";

  start() {
    if (!this.stopped) return;
    this.stopped = false;
    void this.connect();
  }

  stop() {
    this.stopped = true;
    clearTimeout(this.retryTimer);
    clearInterval(this.pingTimer);
    this.ws?.close();
    this.ws = null;
    this.setStatus("idle");
  }

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }

  onStatus(fn: StatusListener) {
    this.statusListeners.add(fn);
    fn(this.status);
    return () => void this.statusListeners.delete(fn);
  }

  private setStatus(status: SocketStatus) {
    this.status = status;
    this.statusListeners.forEach((fn) => fn(status));
  }

  private async connect() {
    const token = await getAccessToken();
    const key = companyKey.get();
    if (this.stopped) return;
    if (!token || !key) {
      this.setStatus("closed");
      return;
    }
    this.setStatus("connecting");
    const url = `${WS_URL}/ws/realtime/?company_key=${encodeURIComponent(key)}`;
    const ws = new WebSocket(url, ["autojob.v1", `bearer.${token}`]);
    this.ws = ws;

    ws.onopen = () => {
      this.retry = 0;
      this.setStatus("open");
      clearInterval(this.pingTimer);
      this.pingTimer = setInterval(() => ws.readyState === WebSocket.OPEN && ws.send('{"type":"ping"}'), PING_MS);
    };
    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data) as RealtimeMessage;
        this.listeners.forEach((fn) => fn(msg));
      } catch {
        /* bỏ qua message hỏng */
      }
    };
    ws.onclose = (e) => {
      clearInterval(this.pingTimer);
      if (this.stopped) return;
      if (e.code === 4403) {
        this.setStatus("forbidden"); // không thuộc công ty → không thử lại
        return;
      }
      this.setStatus("closed");
      const delay = Math.min(MAX_BACKOFF_MS, 1000 * 2 ** this.retry++);
      this.retryTimer = setTimeout(() => void this.connect(), delay);
    };
  }
}

export const realtime = new RealtimeClient();
