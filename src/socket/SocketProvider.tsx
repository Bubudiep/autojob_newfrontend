import { useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import { realtime } from "./client";
import { isResourceEvent, type SocketStatus } from "./events";

const SocketStatusContext = createContext<SocketStatus>("idle");

/** Resource backend → query key phụ thuộc cần làm mới thêm. */
const EXTRA_INVALIDATE: Record<string, string[][]> = {
  company: [["me"]],
  members: [["me"]],
  "employment-histories": [["dashboard"], ["workers"]],
  workers: [["dashboard"]],
  advances: [["dashboard"]],
  "salary-holds": [["dashboard"]],
  "approval-requests": [["dashboard"]],
};

/**
 * Mở WebSocket khi đã có công ty. Mỗi sự kiện "<resource>.<action>" → invalidate query [resource]
 * → màn hình đang mở tự cập nhật, không cần code thêm ở từng trang.
 */
export function SocketProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const qc = useQueryClient();
  const [status, setStatus] = useState<SocketStatus>(realtime.status);

  useEffect(() => realtime.onStatus(setStatus), []);

  useEffect(() => {
    if (!enabled) return;
    realtime.start();
    const unsubscribe = realtime.subscribe((msg) => {
      if (!isResourceEvent(msg)) return;
      const key = msg.data.resource;
      void qc.invalidateQueries({ queryKey: [key] });
      for (const extra of EXTRA_INVALIDATE[key] ?? []) void qc.invalidateQueries({ queryKey: extra });
    });
    return () => {
      unsubscribe();
      realtime.stop();
    };
  }, [enabled, qc]);

  return <SocketStatusContext.Provider value={status}>{children}</SocketStatusContext.Provider>;
}

export const useSocketStatus = () => useContext(SocketStatusContext);
