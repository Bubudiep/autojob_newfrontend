import { LuHash, LuSendHorizontal, LuWifiOff } from "react-icons/lu";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

import { api, useList, useSave, type ChatMessage, type ChatRoom } from "@/api";
import { useAuth } from "@/auth/AuthProvider";
import { EmptyState, ErrorBox, Spinner } from "@/components/ui";
import { cn } from "@/lib/cn";
import { initials } from "@/lib/format";
import { useSocketStatus } from "@/socket";

const GROUP_GAP = 5 * 60_000; // cùng người, cách nhau < 5 phút → gộp thành 1 cụm
const DIVIDER_GAP = 15 * 60_000; // cách nhau > 15 phút → chèn mốc thời gian

const hhmm = (d: Date) => d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });

function dividerLabel(d: Date) {
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  if (same(d, today)) return hhmm(d) + " Hôm nay";
  if (same(d, yesterday)) return hhmm(d) + " Hôm qua";
  return hhmm(d) + " " + d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
}

type Row = { m: ChatMessage; at: Date; mine: boolean; first: boolean; last: boolean; divider: string | null };

/** Gắn cờ đầu/cuối cụm + mốc thời gian cho danh sách tin (đã sắp cũ → mới). */
function layout(list: ChatMessage[], meId: number | undefined): Row[] {
  const rows: Row[] = list.map((m, i) => {
    const at = new Date(m.created_at);
    const prev = list[i - 1];
    const prevAt = prev ? new Date(prev.created_at) : null;
    const divider = !prevAt || at.getTime() - prevAt.getTime() > DIVIDER_GAP ? dividerLabel(at) : null;
    const first = !!divider || !prev || prev.user !== m.user || at.getTime() - prevAt!.getTime() > GROUP_GAP;
    return { m, at, mine: m.user === meId, first, last: true, divider };
  });
  rows.forEach((r, i) => {
    if (i > 0 && !r.first) rows[i - 1].last = false;
  });
  return rows;
}

/** Chat nhóm kiểu Zalo: tin nhắn mới tự hiện nhờ sự kiện realtime "chat-messages.created" → invalidate. */
export default function ChatPage() {
  const { me } = useAuth();
  const status = useSocketStatus();
  const rooms = useList(api.chatRooms, { page_size: 100, ordering: "name" });
  const [roomId, setRoomId] = useState<number | null>(null);
  const room: ChatRoom | undefined = rooms.data?.results.find((r) => r.id === roomId) ?? rooms.data?.results[0];

  const messages = useList(api.chatMessages, { room: room?.id, page_size: 200, ordering: "-created_at" }, { enabled: !!room });
  const send = useSave(api.chatMessages);
  const [text, setText] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const rows = layout([...(messages.data?.results ?? [])].reverse(), me?.id);

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [rows.length, room?.id]);

  // ô nhập tự giãn theo nội dung (tối đa ~5 dòng)
  useLayoutEffect(() => {
    const el = input.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 112) + "px";
  }, [text]);

  async function submit(e?: FormEvent) {
    e?.preventDefault();
    const content = text.trim();
    if (!content || !room || send.isPending) return;
    setText("");
    await send.mutateAsync({ data: { room: room.id, content } });
  }

  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void submit();
    }
  }

  return (
    <div
      data-ui="ChatPanel"
      className="fixed inset-x-0 top-12 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 flex overflow-hidden border-slate-200 bg-white lg:static lg:-mx-8 lg:-my-5 lg:h-[calc(100dvh-48px)]"
    >
      {/* Danh sách phòng (desktop) */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 md:flex">
        <div className="flex h-12 shrink-0 items-center border-b border-slate-200 px-3 text-base font-semibold text-slate-900">
          Trò chuyện
        </div>
        <div className="flex-1 overflow-y-auto py-1">
          {rooms.isLoading && <Spinner className="m-3" />}
          {rooms.data?.results.map((r) => (
            <RoomItem key={r.id} room={r} active={room?.id === r.id} onClick={() => setRoomId(r.id)} />
          ))}
        </div>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col">
        {!room ? (
          <div className="grid flex-1 place-items-center">
            {rooms.isLoading ? <Spinner /> : <EmptyState title="Chưa có phòng chat" />}
          </div>
        ) : (
          <>
            {/* Header phòng */}
            <header className="flex h-12 shrink-0 items-center gap-2.5 border-b border-slate-200 px-3">
              <RoomAvatar name={room.name} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-base font-semibold leading-tight text-slate-900">{room.name}</p>
                {room.description && <p className="truncate text-xs text-slate-500">{room.description}</p>}
              </div>
              {status !== "open" && (
                <span className="flex items-center gap-1 text-xs text-amber-600" title="Tin nhắn sẽ cập nhật khi kết nối lại">
                  <LuWifiOff className="size-3.5" /> Mất kết nối
                </span>
              )}
            </header>

            {/* Chọn phòng (điện thoại) */}
            {(rooms.data?.results.length ?? 0) > 1 && (
              <div className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-slate-200 px-3 py-1.5 [scrollbar-width:none] md:hidden">
                {rooms.data?.results.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => setRoomId(r.id)}
                    className={cn(
                      "shrink-0 rounded-full px-2.5 py-1 text-xs font-medium",
                      room.id === r.id ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-600",
                    )}
                  >
                    {r.name}
                  </button>
                ))}
              </div>
            )}

            {/* Tin nhắn */}
            <div ref={scroller} className="flex-1 overflow-y-auto bg-[#e2e9f1] px-3 py-2">
              {messages.isLoading && <Spinner className="mx-auto my-4" />}
              {!messages.isLoading && rows.length === 0 && (
                <p className="py-8 text-center text-sm text-slate-500">Chưa có tin nhắn. Hãy gửi lời chào!</p>
              )}
              {rows.map((r) => (
                <div key={r.m.id}>
                  {r.divider && (
                    <div className="my-2 flex justify-center">
                      <span className="rounded-full bg-slate-500/25 px-2 py-0.5 text-2xs font-medium text-white">{r.divider}</span>
                    </div>
                  )}
                  <Bubble row={r} />
                </div>
              ))}
            </div>

            {/* Ô nhập */}
            {send.error && <div className="border-t border-slate-200 px-3 py-2"><ErrorBox error={send.error} /></div>}
            <form onSubmit={submit} className="flex shrink-0 items-end gap-2 border-t border-slate-200 px-3 py-2">
              <textarea
                ref={input}
                rows={1}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={onKey}
                placeholder={`Nhập tin nhắn tới ${room.name}`}
                maxLength={2000}
                className="max-h-28 min-h-8 flex-1 resize-none bg-transparent py-1.5 text-base leading-5 text-slate-900 outline-none placeholder:text-slate-400"
              />
              <button
                type="submit"
                disabled={!text.trim() || send.isPending}
                title="Gửi (Enter) · Xuống dòng: Shift + Enter"
                className="grid size-8 shrink-0 place-items-center rounded-md text-brand-600 transition-colors hover:bg-brand-50 disabled:text-slate-300 disabled:hover:bg-transparent"
              >
                {send.isPending ? <Spinner className="size-4" /> : <LuSendHorizontal className="size-5" />}
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}

function Bubble({ row }: { row: Row }) {
  const { m, mine, first, last, at } = row;
  return (
    <div className={cn("flex items-end gap-2", mine && "flex-row-reverse", first ? "mt-2" : "mt-0.5")}>
      {!mine && (
        <div className="w-7 shrink-0">
          {last && (
            <div className="grid size-7 place-items-center rounded-full bg-brand-100 text-2xs font-semibold text-brand-700" title={m.user_label ?? undefined}>
              {initials(m.user_label)}
            </div>
          )}
        </div>
      )}
      <div
        className={cn(
          "max-w-[75%] rounded-lg border px-2.5 py-1.5 text-base leading-5 text-slate-900 shadow-[0_1px_0_rgb(0_0_0/0.04)] sm:max-w-[65%]",
          mine ? "border-[#c7dcf8] bg-[#e5efff]" : "border-white bg-white",
        )}
      >
        {!mine && first && <p className="mb-0.5 text-xs font-medium text-slate-500">{m.user_label}</p>}
        <p className="whitespace-pre-wrap break-words">{m.content}</p>
        {last && <p className="mt-0.5 text-2xs text-slate-400">{hhmm(at)}</p>}
      </div>
    </div>
  );
}

function RoomAvatar({ name }: { name: string }) {
  return (
    <div className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-600 text-xs font-semibold text-white">
      {initials(name) || <LuHash className="size-4" />}
    </div>
  );
}

function RoomItem({ room, active, onClick }: { room: ChatRoom; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2.5 px-3 py-2 text-left transition-colors",
        active ? "bg-brand-50" : "hover:bg-slate-50",
      )}
    >
      <RoomAvatar name={room.name} />
      <div className="min-w-0 flex-1">
        <p className={cn("truncate text-base", active ? "font-semibold text-brand-700" : "font-medium text-slate-800")}>{room.name}</p>
        {room.description && <p className="truncate text-xs text-slate-500">{room.description}</p>}
      </div>
    </button>
  );
}
