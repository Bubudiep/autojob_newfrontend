import { useEffect, useRef } from "react";

import { realtime } from "./client";
import { isResourceEvent, type ResourceAction, type ResourceEvent } from "./events";

/**
 * Lắng nghe sự kiện của 1 resource (vd hiện thông báo khi có tạm ứng mới).
 * Việc làm mới dữ liệu đã do SocketProvider lo, hook này chỉ để phản ứng thêm.
 */
export function useSocketEvent(
  resource: string,
  handler: (e: ResourceEvent["data"]) => void,
  actions: ResourceAction[] = ["created", "updated", "deleted"],
) {
  const ref = useRef(handler);
  ref.current = handler;
  const actionsKey = actions.join(",");

  useEffect(() => {
    const allowed = new Set(actionsKey.split(","));
    return realtime.subscribe((msg) => {
      if (isResourceEvent(msg) && msg.data.resource === resource && allowed.has(msg.data.action)) {
        ref.current(msg.data);
      }
    });
  }, [resource, actionsKey]);
}
