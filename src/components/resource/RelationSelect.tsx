import { useAll, type ListParams, type ResourceClient } from "@/api";
import { Select } from "@/components/ui";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function defaultLabel(row: any): string {
  return row?.full_name || row?.name || row?.title || row?.username || row?.code || `#${row?.id}`;
}

export function RelationSelect({
  resource,
  value,
  onChange,
  optionLabel = defaultLabel,
  params,
  placeholder = "— Chọn —",
  required,
  className,
}: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  resource: ResourceClient<any>;
  value: string | number | null | undefined;
  onChange: (v: string) => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  optionLabel?: (row: any) => string;
  params?: ListParams;
  placeholder?: string;
  required?: boolean;
  className?: string;
}) {
  const { data, isLoading } = useAll(resource, params);
  return (
    <Select
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
      required={required}
      disabled={isLoading}
      className={className}
    >
      <option value="">{isLoading ? "Đang tải…" : placeholder}</option>
      {data?.map((row) => (
        <option key={row.id} value={row.id}>
          {optionLabel(row)}
        </option>
      ))}
    </Select>
  );
}
