import { useEffect, useRef, useState, type FormEvent } from "react";
import { apiRequest } from "@/data/apiRequest";
import { employeeName, type Member } from "@/components/team/EmployeeProfile";
import dialogStyles from "@/components/records/RecordDialog.module.css";
import { postDepartment } from "./api";
import styles from "./departments.module.css";

type Candidate = Member & {
  departmentId: number | null;
  departmentName: string | null;
  jobTitleName: string;
};

export default function AddEmployeesDialog({
  departmentId,
  departmentName,
  members,
  onClose,
  onAdded,
}: {
  departmentId: string;
  departmentName: string;
  members: Member[];
  onClose: () => void;
  onAdded: (count: number) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [employees, setEmployees] = useState<Candidate[] | null>(null);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<number[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [submitError, setSubmitError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    async function loadEmployees() {
      const response = await apiRequest(
        "/api/employees/search",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
          signal: controller.signal,
        },
        0,
      );
      if (!response.ok) throw new Error("Employee search failed.");
      const rows: Candidate[] = await response.json();
      if (!controller.signal.aborted) setEmployees(rows);
    }
    void loadEmployees().catch(() => {
      if (!controller.signal.aborted) setLoadError(true);
    });
    return () => controller.abort();
  }, [attempt]);

  const memberIds = new Set(members.map((member) => member.employeeId));
  for (const employee of employees ?? []) {
    if (String(employee.departmentId) === departmentId)
      memberIds.add(employee.employeeId);
  }
  const selectedIds = selected.filter((id) => !memberIds.has(id));
  const query = search.trim().toLowerCase();
  const visible = employees?.filter((employee) =>
    [
      employeeName(employee),
      employee.email,
      employee.jobTitleName,
      employee.departmentName,
    ]
      .join(" ")
      .toLowerCase()
      .includes(query),
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !selectedIds.length) return;
    setBusy(true);
    setSubmitError("");
    try {
      await postDepartment(`${encodeURIComponent(departmentId)}/employees`, selectedIds);
      onAdded(selectedIds.length);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "Could not add employees.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className={dialogStyles.dialog}
      aria-labelledby="add-employees-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <form className={dialogStyles.panel} onSubmit={submit}>
        <header className={dialogStyles.header}>
          <h2 id="add-employees-title">Add employees to {departmentName}</h2>
        </header>
        <div className={`${dialogStyles.body} ${styles.pickerBody}`}>
          <p>Employees selected from other departments will move to this department.</p>
          <label className={styles.employeeSearch}>
            Search employees
            <input
              type="search"
              placeholder="Name, email, job title or department"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          {loadError ? (
            <div role="alert">
              Could not load employees.{" "}
              <button
                type="button"
                onClick={() => {
                  setLoadError(false);
                  setAttempt((value) => value + 1);
                }}
              >
                Retry
              </button>
            </div>
          ) : !visible ? (
            <p role="status">Loading employees.</p>
          ) : !visible.length ? (
            <p>{query ? "No matching employees." : "No employees found."}</p>
          ) : (
            <ul className={styles.employeeOptions} aria-label="Employees">
              {visible.map((employee) => (
                <li key={employee.employeeId}>
                  <label>
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(employee.employeeId)}
                      disabled={busy || memberIds.has(employee.employeeId)}
                      onChange={(event) => {
                        const checked = event.target.checked;
                        setSelected((ids) =>
                          checked
                            ? [...ids, employee.employeeId]
                            : ids.filter((id) => id !== employee.employeeId),
                        );
                      }}
                    />
                    <span>
                      <strong>{employeeName(employee)}</strong>
                      {employee.jobTitleName && <small>{employee.jobTitleName}</small>}
                      {memberIds.has(employee.employeeId) ? (
                        <small>Already in this department</small>
                      ) : (
                        employee.departmentName && (
                          <small>{employee.departmentName}</small>
                        )
                      )}
                      {employee.email && <small>{employee.email}</small>}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          {submitError && (
            <p className={styles.transferError} role="alert">
              {submitError}
            </p>
          )}
        </div>
        <footer className={styles.pickerFooter}>
          <span role="status">{selectedIds.length} selected</span>
          {selectedIds.length > 0 && (
            <button type="button" disabled={busy} onClick={() => setSelected([])}>
              Clear selection
            </button>
          )}
          <button type="button" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button
            className={styles.addButton}
            type="submit"
            disabled={busy || !selectedIds.length}
          >
            {busy ? "Adding…" : "Add selected"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
