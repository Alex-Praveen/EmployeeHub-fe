import { apiRequest } from "@/data/apiRequest";
import IconAction from "@/components/actions/IconAction";
import { useEffect, useState } from "react";
import TransferForm from "./TransferForm";
import AddEmployeesDialog from "./AddEmployeesDialog";
import TeamRoster from "@/components/team/TeamRoster";
import styles from "./departments.module.css";

import type { Member } from "@/components/team/EmployeeProfile";

export default function DepartmentTeam({
  departmentId,
  departmentName,
}: {
  departmentId: string;
  departmentName: string;
}) {
  const [adding, setAdding] = useState(false);
  const [transfer, setTransfer] = useState(false);
  const [notice, setNotice] = useState("");
  const [members, setMembers] = useState<Member[] | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function readTeam() {
      const response = await apiRequest(
        "/api/departments/employees/" + encodeURIComponent(departmentId),
        {
          signal: controller.signal,
          cache: "no-store",
        },
        0,
      );
      if (!response.ok) throw new Error("Team unavailable");
      const department = await response.json();
      if (!Array.isArray(department.employees)) throw new Error("Missing team");
      if (!controller.signal.aborted) setMembers(department.employees);
    }
    readTeam().catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  }, [departmentId, attempt]);

  if (error)
    return (
      <p role="alert">
        Team members could not be loaded.{" "}
        <IconAction
          icon="reset"
          label="Retry"
          onClick={() => {
            setError(false);
            setAttempt(attempt + 1);
          }}
        />
      </p>
    );
  if (!members) return <p role="status">Loading team members…</p>;
  return (
    <>
      {notice && <p role="status">{notice}</p>}
      <div className={styles.teamActions}>
        <button type="button" aria-haspopup="dialog" onClick={() => setAdding(true)}>
          Add employees
        </button>
        {!!members.length && (
          <IconAction
            icon="transfer"
            label={transfer ? "Close transfer form" : "Transfer employee"}
            aria-expanded={transfer}
            onClick={() => setTransfer(!transfer)}
          />
        )}
      </div>
      {adding && (
        <AddEmployeesDialog
          departmentId={departmentId}
          departmentName={departmentName}
          members={members}
          onClose={() => setAdding(false)}
          onAdded={(count) => {
            setAdding(false);
            setNotice(count === 1 ? "1 employee added." : `${count} employees added.`);
            setAttempt((value) => value + 1);
          }}
        />
      )}
      {members.length ? (
        <>
          <TeamRoster members={members} />
          {transfer && (
            <TransferForm
              members={members}
              source={departmentId}
              onTransferred={(id, message) => {
                setMembers(
                  (current) =>
                    current?.filter((member) => member.employeeId !== id) ?? null,
                );
                setNotice(message);
                setTransfer(false);
              }}
            />
          )}
        </>
      ) : (
        <p>No team members are assigned to this department.</p>
      )}
    </>
  );
}
