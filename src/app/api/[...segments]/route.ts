import { NextRequest, NextResponse } from "next/server";

const backend = (process.env.EMPLOYEE_HUB_API_URL || "http://127.0.0.1:8070").replace(
  /\/$/,
  "",
);
const resources = new Set([
  "employees",
  "notifications",
  "notification-preferences",
  "departments",
  "attendance",
  "leave-requests",
  "projects",
  "performance-reviews",
  "salaries",
]);
const noStore = { "Cache-Control": "private, no-store" };
function error(message: string, status: number) {
  return NextResponse.json({ message }, { status, headers: noStore });
}

async function handle(request: NextRequest, context: RouteContext<"/api/[...segments]">) {
  const { segments } = await context.params;
  const [resource, action] = segments;
  const auth = resource === "auth";
  if (segments.some((s) => !s || s === "." || s === ".." || /[\\/%]/.test(s)))
    return error("Invalid path", 400);
  if (
    auth
      ? segments.length !== 2 || !["login", "refresh", "logout", "me"].includes(action)
      : !resources.has(resource)
  )
    return error("Unknown endpoint", 404);
  if (auth && request.method !== (action === "me" ? "GET" : "POST"))
    return error("Method unavailable", 405);
  if (
    request.method !== "GET" &&
    request.headers.get("origin") !==
      (process.env.EMPLOYEE_HUB_FRONTEND_ORIGIN ||
        request.nextUrl.protocol + "//" + request.headers.get("host"))
  )
    return error("Invalid request origin", 403);

  const access = request.cookies.get("eh_access")?.value;
  const refresh = request.cookies.get("eh_refresh")?.value;
  const sessionAction = auth && action !== "me";
  if (!sessionAction && !access) return error("Sign-in required", 401);
  const headers = new Headers();
  if (!sessionAction) headers.set("Authorization", "Bearer " + access);
  let body: string | undefined;
  if (request.method !== "GET") {
    headers.set("Content-Type", "application/json");
    body =
      auth && action !== "login"
        ? JSON.stringify({ refreshToken: refresh })
        : await request.text();
  }
  try {
    const upstream =
      auth && action === "logout" && !refresh
        ? new Response(null, { status: 204 })
        : await fetch(
            backend +
              "/" +
              segments.map(encodeURIComponent).join("/") +
              request.nextUrl.search,
            {
              method: request.method,
              body,
              headers,
              cache: "no-store",
              redirect: "error",
            },
          );
    if (sessionAction && upstream.ok && action !== "logout") {
      const session = await upstream.json();
      const response = NextResponse.json(
        { username: session.username, roles: session.roles },
        { headers: noStore },
      );
      const options = {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax" as const,
        path: "/",
      };
      response.cookies.set("eh_access", session.accessToken, {
        ...options,
        maxAge: session.expiresIn,
      });
      response.cookies.set("eh_refresh", session.refreshToken, {
        ...options,
        expires: new Date(session.sessionExpiresAt),
      });
      return response;
    }
    const response = new NextResponse(upstream.body, {
      status: upstream.status,
      headers: {
        ...noStore,
        "Content-Type": upstream.headers.get("content-type") || "application/json",
      },
    });
    if (
      auth &&
      ((action === "logout" && upstream.ok) ||
        (action === "refresh" && [400, 401].includes(upstream.status)))
    ) {
      response.cookies.delete("eh_access");
      response.cookies.delete("eh_refresh");
    }
    return response;
  } catch {
    return error("EmployeeHub is unavailable. Try again.", 502);
  }
}
export {
  handle as GET,
  handle as POST,
  handle as PUT,
  handle as PATCH,
  handle as DELETE,
};
