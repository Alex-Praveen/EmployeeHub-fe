"use client";
import { useEffect, useState, type FormEvent } from "react";
import IconAction from "@/components/actions/IconAction";
import PageHeader from "@/components/actions/PageHeader";
import {
  label,
  notificationChanged,
  notificationRequest,
  notificationTypes,
  priorities,
} from "./api";
import styles from "./notifications.module.css";

type Notice = {
  notificationId: number;
  senderName: string | null;
  title: string;
  message: string;
  notificationType: string;
  priority: string;
  read: boolean;
  createdAt: string;
  readAt: string | null;
};
type Preference = {
  notificationType: string;
  inAppEnabled: boolean;
  emailEnabled: boolean;
};
type Inbox = { content: Notice[]; totalPages?: number; page?: { totalPages: number } };
const date = (value: string) => new Date(value).toLocaleString();

export default function Notifications() {
  const [tab, setTab] = useState("all");
  const [page, setPage] = useState(0);
  const [filters, setFilters] = useState<Record<string, string | number | boolean>>({});
  const [inbox, setInbox] = useState<Inbox>();
  const [preferences, setPreferences] = useState<Preference[]>();
  const [selected, setSelected] = useState<Notice>();
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const suffix = `?page=${page}&size=20`;
    const load =
      tab === "preferences"
        ? notificationRequest<Preference[]>("notification-preferences").then((data) => {
            if (active) setPreferences(data);
          })
        : notificationRequest<Inbox>(
            tab === "search"
              ? "notifications/search" + suffix
              : "notifications" + (tab === "unread" ? "/unread" : "") + suffix,
            tab === "search" ? "POST" : "GET",
            tab === "search" ? filters : undefined,
          ).then((data) => {
            if (active) setInbox(data);
          });
    load
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tab, page, filters, revision]);

  function changePage(next: number) {
    setLoading(true);
    setError("");
    setPage(next);
  }
  function changeTab(next: string) {
    setLoading(true);
    setError("");
    setPage(0);
    setSelected(undefined);
    setTab(next);
  }
  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const entries = Array.from(new FormData(event.currentTarget).entries());
    setFilters(
      Object.fromEntries(
        entries.flatMap(([key, raw]) => {
          const value = String(raw).trim();
          if (!value) return [];
          return [
            [
              key,
              key.endsWith("Id")
                ? Number(value)
                : key === "read"
                  ? value === "true"
                  : value,
            ],
          ];
        }),
      ),
    );
    changePage(0);
  }
  async function run(task: () => Promise<void>, refresh = false) {
    setBusy(true);
    setError("");
    try {
      await task();
      if (refresh) {
        setLoading(true);
        setRevision((value) => value + 1);
        window.dispatchEvent(new Event(notificationChanged));
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : "Notification request failed.");
    } finally {
      setBusy(false);
    }
  }
  const totalPages = inbox?.page?.totalPages ?? inbox?.totalPages ?? 0;
  return (
    <div className={styles.workspace}>
      <PageHeader
        title="Notifications"
        subtitle="View your EmployeeHub updates and manage how you receive them."
      >
        <IconAction
          icon="reset"
          label="Refresh notifications"
          disabled={busy || loading}
          onClick={() => {
            setLoading(true);
            setError("");
            setRevision((value) => value + 1);
            window.dispatchEvent(new Event(notificationChanged));
          }}
        />
      </PageHeader>
      <div className={styles.toolbar} role="group" aria-label="Notification views">
        {["all", "unread", "search", "preferences"].map((view) => (
          <button
            key={view}
            disabled={busy}
            aria-pressed={tab === view}
            onClick={() => {
              if (view !== tab) changeTab(view);
            }}
          >
            {label(view)}
          </button>
        ))}
        {tab !== "preferences" && (
          <button
            className={styles.readAll}
            disabled={busy || loading || (tab === "unread" && !inbox?.content.length)}
            onClick={() =>
              run(async () => {
                await notificationRequest("notifications/read-all", "PATCH");
                setSelected(undefined);
                setPage(0);
              }, true)
            }
          >
            Mark all as read
          </button>
        )}
      </div>
      {tab === "search" && (
        <form className={styles.filters} onSubmit={search}>
          <label>
            Keyword
            <input name="keyword" />
          </label>
          <label>
            Type
            <select name="notificationType">
              <option value="">All types</option>
              {notificationTypes.map((type) => (
                <option key={type} value={type}>
                  {label(type)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Priority
            <select name="priority">
              <option value="">All priorities</option>
              {priorities.map((priority) => (
                <option key={priority} value={priority}>
                  {label(priority)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Status
            <select name="read">
              <option value="">Any status</option>
              <option value="false">Unread</option>
              <option value="true">Read</option>
            </select>
          </label>
          <label>
            Created from
            <input name="createdFrom" type="datetime-local" />
          </label>
          <label>
            Created through
            <input name="createdTo" type="datetime-local" />
          </label>
          <label>
            Notification ID
            <input name="notificationId" type="number" min="1" />
          </label>
          <label>
            Sender ID
            <input name="senderId" type="number" min="1" />
          </label>
          <label>
            Reference ID
            <input name="referenceId" type="number" min="1" />
          </label>
          <label>
            Reference type
            <select name="referenceType">
              <option value="">Any reference type</option>
              {notificationTypes
                .filter((type) => !["SYSTEM", "SECURITY"].includes(type))
                .map((type) => (
                  <option key={type} value={type}>
                    {label(type)}
                  </option>
                ))}
            </select>
          </label>
          <button disabled={busy || loading}>Search notifications</button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
      {loading ? (
        <p role="status">Loading notifications…</p>
      ) : tab === "preferences" ? (
        preferences?.length ? (
          preferences.map((pref) => (
            <form
              key={pref.notificationType}
              className={styles.preference}
              onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                void run(async () => {
                  const updated = await notificationRequest<Preference>(
                    "notification-preferences/" + pref.notificationType,
                    "PUT",
                    {
                      inAppEnabled:
                        pref.notificationType === "SECURITY" || form.has("inApp"),
                      emailEnabled: form.has("email"),
                    },
                  );
                  setPreferences((rows) =>
                    rows?.map((row) =>
                      row.notificationType === updated.notificationType ? updated : row,
                    ),
                  );
                });
              }}
            >
              <strong>{label(pref.notificationType)}</strong>
              <label>
                <input
                  type="checkbox"
                  name="inApp"
                  defaultChecked={pref.inAppEnabled}
                  disabled={pref.notificationType === "SECURITY" || busy}
                />{" "}
                In-app
              </label>
              <label>
                <input
                  type="checkbox"
                  name="email"
                  defaultChecked={pref.emailEnabled}
                  disabled={busy}
                />{" "}
                Email
              </label>
              <IconAction
                type="submit"
                icon="save"
                label={"Save " + label(pref.notificationType) + " preferences"}
                disabled={busy}
              />
            </form>
          ))
        ) : (
          !error && <p>No notification preferences are configured for this employee.</p>
        )
      ) : (
        <>
          {!inbox?.content.length && !error && <p>No notifications found.</p>}
          {inbox?.content.map((item) => (
            <article
              key={item.notificationId}
              className={styles.item}
              data-unread={!item.read}
            >
              <div>
                <small>
                  {label(item.notificationType)} · {label(item.priority)} ·{" "}
                  {item.read ? "Read" : "Unread"} ·{" "}
                  <time dateTime={item.createdAt}>{date(item.createdAt)}</time>
                </small>
                <h2>{item.title}</h2>
                <p>{item.message}</p>
                {selected?.notificationId === item.notificationId && (
                  <p>
                    From {selected.senderName || "EmployeeHub"}
                    {selected.readAt && ` · Read ${date(selected.readAt)}`}
                  </p>
                )}
              </div>
              <div className={styles.actions}>
                <IconAction
                  icon="details"
                  label="View notification details"
                  disabled={busy}
                  aria-expanded={selected?.notificationId === item.notificationId}
                  onClick={() =>
                    run(async () =>
                      setSelected(
                        selected?.notificationId === item.notificationId
                          ? undefined
                          : await notificationRequest<Notice>(
                              "notifications/" + item.notificationId,
                            ),
                      ),
                    )
                  }
                />
                {!item.read && (
                  <IconAction
                    icon="approve"
                    label="Mark as read"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        const updated = await notificationRequest<Notice>(
                          `notifications/${item.notificationId}/read`,
                          "PATCH",
                        );
                        if (selected?.notificationId === item.notificationId)
                          setSelected(updated);
                        if (tab === "unread" && inbox.content.length === 1 && page > 0)
                          setPage(page - 1);
                      }, true)
                    }
                  />
                )}
                <IconAction
                  icon="delete"
                  label="Delete notification"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm("Delete this notification?"))
                      void run(async () => {
                        await notificationRequest(
                          "notifications/" + item.notificationId,
                          "DELETE",
                        );
                        setSelected(undefined);
                        if (inbox.content.length === 1 && page > 0) setPage(page - 1);
                      }, true);
                  }}
                />
              </div>
            </article>
          ))}
          {totalPages > 1 && (
            <div className={styles.toolbar}>
              <IconAction
                icon="back"
                label="Previous page"
                disabled={page === 0 || busy}
                onClick={() => changePage(page - 1)}
              />
              <span>
                Page {page + 1} of {totalPages}
              </span>
              <IconAction
                icon="next"
                label="Next page"
                disabled={page + 1 >= totalPages || busy}
                onClick={() => changePage(page + 1)}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
