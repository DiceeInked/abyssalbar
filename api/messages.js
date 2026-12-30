const { createHash, randomUUID } = require("node:crypto");

const MESSAGE_KEY = "abyssal-chat:messages";
const MAX_MESSAGES = 100;
const MAX_LENGTH = 500;

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.end(JSON.stringify(body));
}

async function redis(command) {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error("Chat storage is not connected yet.");
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(command),
    cache: "no-store"
  });
  if (!response.ok) throw new Error("Chat storage request failed.");
  const result = await response.json();
  if (result.error) throw new Error("Chat storage request failed.");
  return result.result;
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

function hasContactInfo(text) {
  const email = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
  const url = /\b(?:https?:\/\/|www\.)\S+/i;
  const phone = /(?:\+?1[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}/;
  return email.test(text) || url.test(text) || phone.test(text);
}

module.exports = async function handler(req, res) {
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.setHeader("Allow", "GET, POST, OPTIONS");
    return res.end();
  }

  if (!["GET", "POST"].includes(req.method)) {
    res.setHeader("Allow", "GET, POST, OPTIONS");
    return send(res, 405, { error: "Method not allowed." });
  }

  if (!isSameOrigin(req)) {
    return send(res, 403, { error: "This request is not allowed." });
  }

  try {
    if (req.method === "GET") {
      const rows = await redis(["LRANGE", MESSAGE_KEY, "0", String(MAX_MESSAGES - 1)]);
      const messages = (Array.isArray(rows) ? rows : [])
        .map((row) => {
          try { return JSON.parse(row); } catch { return null; }
        })
        .filter((message) =>
          message &&
          typeof message.id === "string" &&
          typeof message.text === "string" &&
          Number.isFinite(message.createdAt)
        )
        .reverse();

      return send(res, 200, { messages });
    }

    const body = req.body && typeof req.body === "object" ? req.body : {};
    const text = typeof body.text === "string" ? body.text.trim() : "";

    if (!text) return send(res, 400, { error: "Type a message first." });
    if (text.length > MAX_LENGTH) {
      return send(res, 400, { error: "Messages must be 500 characters or fewer." });
    }
    if (hasContactInfo(text)) {
      return send(res, 400, { error: "For safety, messages cannot include links, email addresses, or phone numbers." });
    }

    const forwarded = req.headers["x-forwarded-for"];
    const ip = (typeof forwarded === "string" ? forwarded.split(",")[0] : "unknown").trim();
    const rateId = createHash("sha256").update(ip || "unknown").digest("hex").slice(0, 32);
    const allowed = await redis(["SET", "abyssal-chat:rate:" + rateId, "1", "EX", "3", "NX"]);
    if (allowed !== "OK") {
      return send(res, 429, { error: "Please wait a few seconds before sending another message." });
    }

    const message = {
      id: randomUUID(),
      text,
      createdAt: Date.now()
    };

    await redis(["LPUSH", MESSAGE_KEY, JSON.stringify(message)]);
    await redis(["LTRIM", MESSAGE_KEY, "0", String(MAX_MESSAGES - 1)]);

    return send(res, 201, { message });
  } catch (error) {
    console.error("Public chat API error:", error.message);
    return send(res, 503, {
      error: "The chat is temporarily unavailable. Storage may not be connected yet."
    });
  }
};
