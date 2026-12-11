"use client";
import IconAction from "@/components/actions/IconAction";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Icon, modules } from "./navigation";
import { authChange, sessionLock } from "@/data/session";
import { apiRequest, clearApiCache } from "@/data/apiRequest";
import NotificationBell from "@/features/notifications/NotificationBell";
import styles from "./shell.module.css";

function subscribe(update: () => void) {
  window.addEventListener("storage", update);
  return () => window.removeEventListener("storage", update);
}
function usePreference(key: string, initial: boolean) {
  const name = "employee-hub:" + key;
  const value = useSyncExternalStore(
    subscribe,
    () => {
      const saved = localStorage.getItem(name);
      return saved === null ? initial : saved === "true";
    },
    () => initial,
  );
  function toggle() {
    localStorage.setItem(name, String(!value));
    window.dispatchEvent(new Event("storage"));
  }
  return [value, toggle] as const;
}
export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [dark, theme] = usePreference("dark", false);
  const [side, dockSide] = usePreference("sidebar", true);
  const [top, dockTop] = usePreference("navbar", true);
  useEffect(() => {
    const legacy = modules.find((item) => "#" + item.slug === location.hash);
    if (path === "/" && legacy) router.replace("/" + legacy.slug);
  }, [path, router]);
  const isPublic = path === "/" || path === "/login";
  const [user, setUser] = useState<{ username: string; roles: string[] } | null>(null);
  const profile = useRef<HTMLDialogElement>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (isPublic) return;
    let active = true;
    function changed(event: StorageEvent) {
      if (event.key === authChange) {
        clearApiCache();
        location.reload();
      }
    }
    function restored(event: PageTransitionEvent) {
      if (event.persisted) location.reload();
    }
    window.addEventListener("storage", changed);
    window.addEventListener("pageshow", restored);
    apiRequest("/api/auth/me")
      .then(async (res) => {
        if (!res.ok) throw new Error();
        const identity = await res.json();
        if (active) setUser(identity);
      })
      .catch(() => {
        if (active) setError("Could not verify your session.");
      });
    return () => {
      active = false;
      window.removeEventListener("storage", changed);
      window.removeEventListener("pageshow", restored);
    };
  }, [isPublic]);
  async function logout() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      const res = await sessionLock(() => fetch("/api/auth/logout", { method: "POST" }));
      if (!res.ok) throw new Error();
      clearApiCache();
      localStorage.setItem(authChange, String(Date.now()));
      location.replace("/");
    } catch {
      setSigningOut(false);
      setError("Sign-out failed. Try again.");
    }
  }
  if (isPublic) return children;
  const links = [{ slug: "overview", name: "Overview" }, ...modules];
  const current =
    modules.find((item) => "/" + item.slug === path)?.name ??
    (path === "/notifications" ? "Notifications" : "Overview");
  return (
    <div
      className={styles.shell}
      data-theme={dark ? "dark" : "light"}
      data-side={side}
      data-top={top}
    >
      <aside className={styles.side}>
        <Link href="/" className={styles.brand} aria-label="EmployeeHub home">
          <b>H</b>
          <span>Employee Hub</span>
        </Link>
        <nav aria-label="Workspace">
          {links.map(({ slug, name }) => {
            const href = "/" + slug;
            return (
              <Link
                key={slug}
                href={href}
                prefetch={false}
                title={name}
                aria-label={name}
                aria-current={path === href ? "page" : undefined}
              >
                <Icon name={slug} />
                <span>{name}</span>
              </Link>
            );
          })}
        </nav>
        <IconAction
          icon="sidebar"
          label={side ? "Undock sidebar" : "Dock sidebar"}
          onClick={dockSide}
          aria-pressed={side}
        />
      </aside>
      <div className={styles.content}>
        <header className={styles.bar}>
          <span>
            Workspace　/　<strong>{current}</strong>
          </span>
          <div className={styles.controls}>
            <IconAction
              icon="navbar"
              label={top ? "Undock navbar" : "Dock navbar"}
              onClick={dockTop}
              aria-pressed={top}
            />
            <IconAction
              icon={dark ? "light" : "dark"}
              label={dark ? "Switch to light mode" : "Switch to dark mode"}
              onClick={theme}
              aria-pressed={dark}
            />
            <div className={styles.account} role="group" aria-label="Account">
              {user ? (
                <>
                  <NotificationBell key={user.username} />
                  <IconAction
                    icon="profile"
                    label="View profile"
                    aria-haspopup="dialog"
                    aria-controls="account-profile"
                    onClick={() => profile.current?.showModal()}
                  />
                  <IconAction
                    icon="logout"
                    label={signingOut ? "Signing out" : "Sign out"}
                    disabled={signingOut}
                    onClick={logout}
                  />
                  <dialog
                    ref={profile}
                    id="account-profile"
                    aria-labelledby="profile-title"
                    className={styles.profile}
                  >
                    <div className={styles.profileHeading}>
                      <h2 id="profile-title">My profile</h2>
                      <IconAction
                        icon="close"
                        label="Close profile"
                        onClick={() => profile.current?.close()}
                      />
                    </div>
                    <dl>
                      <dt>Username</dt>
                      <dd>{user.username}</dd>
                      <dt>Roles</dt>
                      <dd>
                        {user.roles
                          .map((role) => role.replace(/^ROLE_/, ""))
                          .sort()
                          .join(", ") || "None assigned"}
                      </dd>
                    </dl>
                  </dialog>
                </>
              ) : error ? (
                <IconAction
                  icon="reset"
                  label="Retry session check"
                  onClick={() => location.reload()}
                />
              ) : (
                <span role="status">Checking session…</span>
              )}
            </div>
          </div>
          {error && (
            <span className={styles.notice} role="alert">
              {error}
            </span>
          )}
        </header>
        <main className={styles.main}>{children}</main>
      </div>
    </div>
  );
}
