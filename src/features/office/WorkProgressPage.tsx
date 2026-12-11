import { LuChevronLeft, LuChevronRight, LuPlus, LuTrash2 } from "react-icons/lu";
import { useState } from "react";

import { api, useAll, useRemove, useSave, type WorkProgressStatus, type WorkProgressTask } from "@/api";
import { Button, Card, EmptyState, ErrorBox, Input, PageHeader, Spinner } from "@/components/ui";
import { cn } from "@/lib/cn";

/** Bảng kanban: tab → cột trạng thái → thẻ công việc. Mọi thay đổi bắn realtime cho người khác. */
export default function WorkProgressPage() {
  const tabs = useAll(api.workProgressTabs, { ordering: "position" });
  const [tabId, setTabId] = useState<number | null>(null);
  const tab = tabs.data?.find((t) => t.id === tabId) ?? tabs.data?.[0];
  const statuses = useAll(api.workProgressStatuses, { tab: tab?.id, ordering: "position" }, { enabled: !!tab });
  const tasks = useAll(api.workProgressTasks, { tab: tab?.id, ordering: "position" }, { enabled: !!tab });

  const saveTab = useSave(api.workProgressTabs);
  const saveStatus = useSave(api.workProgressStatuses);
  const saveTask = useSave(api.workProgressTasks);
  const removeTask = useRemove(api.workProgressTasks);
  const removeStatus = useRemove(api.workProgressStatuses);
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const error = saveTab.error || saveStatus.error || saveTask.error || removeTask.error || removeStatus.error;

  const cols: WorkProgressStatus[] = statuses.data ?? [];

  function addTab() {
    const name = prompt("Tên bảng mới?")?.trim();
    if (name) saveTab.mutate({ data: { name, position: (tabs.data?.length ?? 0) + 1 } }, { onSuccess: (t) => setTabId(t.id) });
  }
  function addStatus() {
    const name = prompt("Tên cột mới?")?.trim();
    if (name && tab) saveStatus.mutate({ data: { tab: tab.id, name, position: cols.length + 1 } });
  }
  function addTask(status: WorkProgressStatus) {
    const name = drafts[status.id]?.trim();
    if (!name || !tab) return;
    const n = tasks.data?.filter((t) => t.status === status.id).length ?? 0;
    saveTask.mutate({ data: { tab: tab.id, status: status.id, name, position: n + 1 } });
    setDrafts((d) => ({ ...d, [status.id]: "" }));
  }
  function move(task: WorkProgressTask, dir: -1 | 1) {
    const idx = cols.findIndex((c) => c.id === task.status);
    const target = cols[idx + dir];
    if (target) saveTask.mutate({ id: task.id, data: { status: target.id } });
  }

  return (
    <div>
      <PageHeader
        title="Tiến độ công việc"
        actions={
          <>
            <Button variant="secondary" icon={<LuPlus className="size-4" />} onClick={addTab}>Bảng</Button>
            {tab && <Button variant="secondary" icon={<LuPlus className="size-4" />} onClick={addStatus}>Cột</Button>}
          </>
        }
      />
      <ErrorBox error={error} />
      <div className="mb-4 flex flex-wrap gap-2">
        {tabs.data?.map((t) => (
          <button key={t.id} onClick={() => setTabId(t.id)}
            className={cn("rounded-full px-3 py-1 text-sm", tab?.id === t.id ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground ring-1 ring-border")}>
            {t.name}
          </button>
        ))}
      </div>
      {(tabs.isLoading || statuses.isLoading) && <Spinner />}
      {tabs.data?.length === 0 && <EmptyState title="Chưa có bảng công việc" action={<Button onClick={addTab}>Tạo bảng</Button>} />}
      <div className="flex gap-4 overflow-x-auto pb-4">
        {cols.map((col, ci) => (
          <Card key={col.id} className="w-72 shrink-0 bg-muted/50 p-3">
            <div className="mb-3 flex items-center justify-between">
              <p className="font-semibold text-foreground">{col.name}</p>
              <button className="text-muted-foreground hover:text-destructive" title="Xoá cột"
                onClick={() => confirm(`Xoá cột "${col.name}"?`) && removeStatus.mutate(col.id)}>
                <LuTrash2 className="size-4" />
              </button>
            </div>
            <div className="space-y-2">
              {tasks.data?.filter((t) => t.status === col.id).map((t) => (
                <div key={t.id} className="group rounded-lg bg-card p-2.5 text-sm shadow-sm ring-1 ring-border">
                  <p className="whitespace-pre-wrap">{t.name}</p>
                  <div className="mt-2 flex items-center gap-1 opacity-60 group-hover:opacity-100">
                    <button disabled={ci === 0} onClick={() => move(t, -1)} className="rounded p-0.5 hover:bg-muted disabled:opacity-30"><LuChevronLeft className="size-4" /></button>
                    <button disabled={ci === cols.length - 1} onClick={() => move(t, 1)} className="rounded p-0.5 hover:bg-muted disabled:opacity-30"><LuChevronRight className="size-4" /></button>
                    <button onClick={() => confirm("Xoá công việc?") && removeTask.mutate(t.id)} className="ml-auto rounded p-0.5 text-muted-foreground hover:text-destructive"><LuTrash2 className="size-4" /></button>
                  </div>
                </div>
              ))}
            </div>
            <form className="mt-3 flex gap-1" onSubmit={(e) => { e.preventDefault(); addTask(col); }}>
              <Input placeholder="Thêm việc…" value={drafts[col.id] ?? ""} onChange={(e) => setDrafts((d) => ({ ...d, [col.id]: e.target.value }))} />
              <Button type="submit" size="sm" icon={<LuPlus className="size-4" />} />
            </form>
          </Card>
        ))}
      </div>
    </div>
  );
}
