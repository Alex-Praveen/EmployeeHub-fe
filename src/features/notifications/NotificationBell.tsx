"use client";
import { Bell } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { notificationChanged, notificationRequest } from "./api";
import styles from "./notifications.module.css";

type Preview = {
  notificationId: number;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
};

export default function NotificationBell() {
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Preview[]>();
  const [error, setError] = useState("");
  const wrapper = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    let active = true;
    async function refresh() {
      if (document.hidden) return;
      try {
        const { unreadCount } = await notificationRequest<{ unreadCount: number }>(
          "notifications/unread/count",
        );
        if (active) setCount(unreadCount);
      } catch {
        if (active) setCount(0);
      }
    }
    void refresh();
    const timer = window.setInterval(refresh, 30_000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener(notificationChanged, refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener(notificationChanged, refresh);
    };
  }, []);
  useEffect(() => {
    if (!open) return;
    let active = true;
    async function refresh() {
      try {
        const { content } = await notificationRequest<{ content: Preview[] }>(
          "notifications?page=0&size=5&sort=createdAt,desc&sort=notificationId,desc",
        );
        if (active) {
          setItems(content.slice(0, 5));
          setError("");
        }
      } catch {
        if (active) setError("Recent notifications could not be loaded.");
      }
    }
    function dismiss(event: PointerEvent) {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    }
    void refresh();
    window.addEventListener(notificationChanged, refresh);
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      active = false;
      window.removeEventListener(notificationChanged, refresh);
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div className={styles.bellMenu} ref={wrapper}>
      <button
        ref={trigger}
        type="button"
        className={styles.bell}
        title="Notifications"
        aria-label={count ? `Notifications, ${count} unread` : "Notifications"}
        aria-expanded={open}
        aria-controls="recent-notifications"
        onClick={() => {
          if (!open) {
            setItems(undefined);
            setError("");
          }
          setOpen(!open);
        }}
      >
        <Bell size={17} aria-hidden="true" />
        {count > 0 && <span aria-hidden="true">{count > 99 ? "99+" : count}</span>}
      </button>
      <section
        id="recent-notifications"
        aria-labelledby="recent-notifications-title"
        className={styles.preview}
        hidden={!open}
      >
        <div className={styles.previewHeader}>
          <h2 id="recent-notifications-title">Notifications</h2>
          <Link href="/notifications" prefetch={false} onClick={() => setOpen(false)}>
            View all
          </Link>
        </div>
        {error ? (
          <p role="alert">{error}</p>
        ) : !items ? (
          <p role="status">Loading notifications…</p>
        ) : !items.length ? (
          <p>No notifications yet.</p>
        ) : (
          <ul>
            {items.map((item) => (
              <li key={item.notificationId} data-unread={!item.read}>
                <strong>{item.title}</strong>
                <p>{item.message}</p>
                <small>
                  {!item.read && "Unread · "}
                  <time dateTime={item.createdAt}>
                    {new Date(item.createdAt).toLocaleString()}
                  </time>
                </small>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
