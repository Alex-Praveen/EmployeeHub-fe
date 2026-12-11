import { apiRequest } from "@/data/apiRequest";

export const notificationChanged = "employeehub:notifications";
export const notificationTypes = [
  "EMPLOYEE",
  "ATTENDANCE",
  "LEAVE_REQUEST",
  "SALARY",
  "PROJECT",
  "DEPARTMENT",
  "SYSTEM",
  "SECURITY",
];
export const priorities = ["LOW", "NORMAL", "HIGH", "URGENT"];
export const label = (value: string) => value.toLowerCase().replaceAll("_", " ");

export async function notificationRequest<T>(
  path: string,
  method = "GET",
  data?: object,
): Promise<T> {
  const response = await apiRequest(
    "/api/" + path,
    {
      method,
      headers: data ? { "Content-Type": "application/json" } : undefined,
      body: data ? JSON.stringify(data) : undefined,
    },
    0,
  );
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(
      error?.message ||
        (response.status === 403
          ? "Notifications require a linked employee profile."
          : "Notification request failed (" + response.status + ")."),
    );
  }
  return response.status === 204 ? (undefined as T) : response.json();
}
