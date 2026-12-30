function send(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.end(JSON.stringify(body));
}

function isSameOrigin(req) {
  const origin = req.headers.origin;
  const host = req.headers.host;
  if (!origin || !host) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

module.exports = async function handler(req, res) {
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.setHeader("Allow", "GET, POST, OPTIONS");
    return res.end();
  }

  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST, OPTIONS");
    return send(res, 405, { error: "Method not allowed." });
  }

  if (!isSameOrigin(req)) {
    return send(res, 403, { error: "This request is not allowed." });
  }

  const projectUrl = process.env.SUPABASE_URL;
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
  const proxyToken = process.env.CHAT_PROXY_TOKEN;
  if (!projectUrl || !publishableKey || !proxyToken) {
    return send(res, 503, { error: "The chat is temporarily unavailable." });
  }

  const forwardedFor = req.headers["x-forwarded-for"];
  const clientIp =
    (typeof req.headers["x-real-ip"] === "string" && req.headers["x-real-ip"]) ||
    (typeof forwardedFor === "string" ? forwardedFor.split(",")[0].trim() : "") ||
    "unknown";

  const headers = {
    apikey: publishableKey,
    Accept: "application/json",
    "x-client-ip": clientIp,
    "x-chat-proxy-token": proxyToken
  };

  if (req.headers.origin) headers.Origin = req.headers.origin;

  const options = {
    method: req.method,
    headers,
    cache: "no-store"
  };

  if (req.method === "POST") {
    headers["Content-Type"] = "application/json";
    let body = req.body;
    if (typeof body === "string") {
      try { body = JSON.parse(body); } catch {
        return send(res, 400, { error: "Invalid message request." });
      }
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return send(res, 400, { error: "Invalid message request." });
    }
    options.body = JSON.stringify(body);
  }

  try {
    const baseUrl = projectUrl.endsWith("/") ? projectUrl.slice(0, -1) : projectUrl;
    const upstream = await fetch(baseUrl + "/functions/v1/abyssal-chat", options);
    const responseBody = await upstream.text();
    res.statusCode = upstream.status;
    res.setHeader(
      "Content-Type",
      upstream.headers.get("content-type") || "application/json; charset=utf-8"
    );
    res.setHeader("Cache-Control", "no-store, max-age=0");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.end(responseBody);
  } catch (error) {
    console.error("Public chat proxy error:", error instanceof Error ? error.message : "unknown");
    return send(res, 503, { error: "The chat is temporarily unavailable." });
  }
};
