import { useEffect, useState } from "react";
import { listDepartments } from "@/features/departments/api";
import { apiRequest } from "@/data/apiRequest";

type Option = { id: number; name: string };
type Person = { employeeId: number; firstName: string; lastName: string };

export default function AttendanceScopeFilter({
  field,
  value,
  onChange,
}: {
  field: "employeeId" | "departmentId";
  value: string;
  onChange: (value: string) => void;
}) {
  const [options, setOptions] = useState<Option[]>([]);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      if (field === "departmentId") {
        const rows = await listDepartments(controller.signal);
        return rows.map((row) => ({ id: row.departmentId, name: row.departmentName }));
      }
      const response = await apiRequest("/api/employees/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("Employee directory unavailable");
      const rows: Person[] = await response.json();
      return rows.map((row) => ({
        id: row.employeeId,
        name: row.firstName + " " + row.lastName,
      }));
    }
    load()
      .then((rows) => {
        if (!controller.signal.aborted) setOptions(rows);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [attempt, field]);

  return (
    <div>
      <label>
        {field === "employeeId" ? "Employee" : "Department"}
        <select value={value} onChange={(event) => onChange(event.target.value)}>
          <option value="">All</option>
          {options.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      {failed && (
        <button
          type="button"
          onClick={() => {
            setFailed(false);
            setAttempt(attempt + 1);
          }}
        >
          Retry loading choices
        </button>
      )}
    </div>
  );
}
