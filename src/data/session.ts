export const authChange = "employeehub:account";

export async function sessionLock<T>(task: () => Promise<T>): Promise<T> {
  return navigator.locks
    ? await navigator.locks.request("employeehub-session", task)
    : task();
}
let redirectingToLogin = false;
let renewal: Promise<Response> | undefined;
function renew() {
  renewal ??= sessionLock(async () => {
    const current = await fetch("/api/auth/me", { cache: "no-store" });
    if (current.status !== 401) return current;
    return fetch("/api/auth/refresh", { method: "POST" });
  }).finally(() => {
    renewal = undefined;
  });
  return renewal;
}

export async function authenticatedFetch(path: string, init: RequestInit = {}) {
  const response = await fetch(path, init);
  if (response.status !== 401) return response;
  const renewed = await renew();
  if (!renewed.ok) {
    if ([400, 401].includes(renewed.status) && !redirectingToLogin) {
      redirectingToLogin = true;
      location.replace("/login");
    }
    return renewed.clone();
  }
  return fetch(path, init);
}
