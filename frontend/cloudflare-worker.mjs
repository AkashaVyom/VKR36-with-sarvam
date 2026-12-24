/**
 * Cloudflare entry point.
 * /api/v1/* goes straight to the FastAPI backend, so sign-in cookies stay on the website's own address.
 * Everything else is the Next.js site.
 */
import site from "./.open-next/worker.js";

function unavailable() {
  return Response.json(
    { success: false, error: { code: "BACKEND_UNAVAILABLE", message: "VKR36 is not reachable right now. Try again shortly." } },
    { status: 503, headers: { "Cache-Control": "no-store" } }
  );
}

async function toBackend(request, env) {
  const url = new URL(request.url);
  const target = new URL(url.pathname + url.search, env.BACKEND_URL);
  const headers = new Headers(request.headers);
  headers.delete("Host");
  // Always replaced here, so a visitor cannot choose their own value to escape the request limit.
  headers.set("X-VKR36-Visitor", request.headers.get("CF-Connecting-IP") ?? "");
  try {
    const response = await fetch(target, {
      method: request.method,
      headers,
      body: request.body,
      redirect: "manual",
    });
    const result = new Response(response.body, response);
    result.headers.set("Cache-Control", "no-store");
    return result;
  } catch {
    return unavailable();
  }
}

const worker = {
  fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    return pathname.startsWith("/api/v1/") ? toBackend(request, env) : site.fetch(request, env, ctx);
  },
};

export default worker;
