/** Sự kiện realtime từ backend (apps/api/signals.py). */

export type ResourceAction = "created" | "updated" | "deleted";

/** "<resource>.<action>", vd "advances.created", "chat-messages.created", "members.updated" */
export type ResourceEvent = {
  event: `${string}.${ResourceAction}`;
  data: { resource: string; action: ResourceAction; id: number };
};

export type SystemEvent =
  | { event: "connected"; data: { company: string; role: string } }
  | { event: "pong"; data: Record<string, never> };

export type RealtimeMessage = ResourceEvent | SystemEvent;

export type SocketStatus = "idle" | "connecting" | "open" | "closed" | "forbidden";

export function isResourceEvent(msg: RealtimeMessage): msg is ResourceEvent {
  return msg.event !== "connected" && msg.event !== "pong";
}
