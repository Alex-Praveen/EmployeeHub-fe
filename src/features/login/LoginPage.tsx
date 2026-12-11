"use client";
import { useState, type FormEvent } from "react";
import { authChange, sessionLock } from "@/data/session";
import LandingFrame from "@/features/home/LandingFrame";
import landing from "@/features/home/home.module.css";
import styles from "./login.module.css";

export default function Login() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const res = await sessionLock(() =>
        fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: data.get("username"),
            password: data.get("password"),
          }),
        }),
      );
      if (!res.ok)
        throw new Error(
          res.status === 401
            ? "Check your username and password."
            : "Sign-in is unavailable. Try again.",
        );
      localStorage.setItem(authChange, crypto.randomUUID?.() ?? String(Date.now()));
      location.replace("/overview");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sign-in failed.");
      setBusy(false);
    }
  }
  return (
    <LandingFrame>
      <div className={landing.intro}>
        <h1>EmployeeHub</h1>
        <form className={styles.form} onSubmit={submit} aria-label="Sign in">
          <h2>Sign in</h2>
          <label>
            Username
            <input name="username" autoComplete="username" required autoFocus />
          </label>
          <label>
            Password
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              required
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <button disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        </form>
      </div>
    </LandingFrame>
  );
}
