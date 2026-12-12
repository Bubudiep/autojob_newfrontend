import { useEffect, useState, type FormEvent } from "react";

import { ApiError } from "@/api";
import { ErrorBox, Field, Input, Select, Textarea } from "@/components/ui";
import { cn } from "@/lib/cn";

import { RelationSelect } from "./RelationSelect";
import type { FormField } from "./types";

type Values = Record<string, unknown>;

function toInput(field: FormField, value: unknown): string | boolean {
  if (field.type === "checkbox") return Boolean(value);
  if (value === null || value === undefined) return "";
  return String(value);
}

/** Chuyển giá trị form → payload API (chuỗi rỗng của date / số / quan hệ → null). */
export function toPayload(fields: FormField[], values: Values): Values {
  const out: Values = {};
  for (const f of fields) {
    if (!(f.name in values)) continue;
    const v = values[f.name];
    if (f.type === "checkbox") out[f.name] = Boolean(v);
    else if (f.type === "password" && !v) continue;
    else if (["date", "relation", "number"].includes(f.type ?? "") && v === "") out[f.name] = null;
    else if (f.type === "money" && v === "") out[f.name] = "0";
    else out[f.name] = v;
  }
  return out;
}

export function ResourceForm({
  id,
  fields,
  initial,
  isEdit,
  onSubmit,
}: {
  id: string;
  fields: FormField[];
  initial: Values;
  isEdit: boolean;
  onSubmit: (payload: Values) => Promise<unknown>;
}) {
  const visible = fields.filter((f) => !f.only || (f.only === "edit") === isEdit);
  const [values, setValues] = useState<Values>({});
  const [error, setError] = useState<unknown>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const v: Values = {};
    for (const f of visible) v[f.name] = toInput(f, initial[f.name]);
    setValues(v);
    setError(null);
    setFieldErrors({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial]);

  const set = (name: string, v: unknown) => setValues((s) => ({ ...s, [name]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    try {
      await onSubmit(toPayload(visible, values));
    } catch (err) {
      setError(err);
      if (err instanceof ApiError) setFieldErrors(err.fieldErrors);
    }
  }

  return (
    <form id={id} onSubmit={submit} className="space-y-4">
      <ErrorBox error={error} />
      <div className="grid gap-3 sm:grid-cols-2">
        {visible.map((f) => {
          const v = values[f.name];
          const common = { required: f.required, placeholder: f.placeholder };
          let control;
          switch (f.type) {
            case "textarea":
              control = <Textarea {...common} value={String(v ?? "")} onChange={(e) => set(f.name, e.target.value)} />;
              break;
            case "select":
              control = (
                <Select {...common} value={String(v ?? "")} onChange={(e) => set(f.name, e.target.value)}>
                  {!f.required && <option value="">— Không chọn —</option>}
                  {f.options?.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              );
              break;
            case "relation":
              control = (
                <RelationSelect
                  resource={f.resource!}
                  value={String(v ?? "")}
                  onChange={(val) => set(f.name, val)}
                  optionLabel={f.optionLabel}
                  params={f.relationParams}
                  required={f.required}
                />
              );
              break;
            case "checkbox":
              control = (
                <span className="flex h-9 items-center gap-2">
                  <input
                    type="checkbox"
                    className="size-3.5 rounded border-slate-300 accent-brand-600 mobile:size-4"
                    checked={Boolean(v)}
                    onChange={(e) => set(f.name, e.target.checked)}
                  />
                  <span className="text-sm text-slate-600">{f.placeholder ?? "Có"}</span>
                </span>
              );
              break;
            default:
              control = (
                <Input
                  {...common}
                  type={
                    f.type === "money" || f.type === "number"
                      ? "number"
                      : f.type === "date" || f.type === "email" || f.type === "password"
                        ? f.type
                        : "text"
                  }
                  step={f.type === "money" ? "1000" : f.type === "number" ? "any" : undefined}
                  value={String(v ?? "")}
                  onChange={(e) => set(f.name, e.target.value)}
                  autoComplete={f.type === "password" ? "new-password" : f.suggestions ? "off" : undefined}
                  list={f.suggestions ? `dl-${f.name}` : undefined}
                />
              );
              if (f.suggestions)
                control = (
                  <>
                    {control}
                    <datalist id={`dl-${f.name}`}>
                      {f.suggestions.map((s) => (
                        <option key={s} value={s} />
                      ))}
                    </datalist>
                  </>
                );
          }
          return (
            <Field
              key={f.name}
              label={f.label + (f.required ? " *" : "")}
              error={fieldErrors[f.name]}
              hint={f.hint}
              className={cn((f.wide || f.type === "textarea") && "sm:col-span-2")}
            >
              {control}
            </Field>
          );
        })}
      </div>
    </form>
  );
}
