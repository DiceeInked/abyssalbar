import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const ALLOWED_ORIGINS = new Set([
  "https://diceeinked.github.io",
  "http://localhost:8000",
  "http://127.0.0.1:8000",
]);

const tokenRequests = new Map<string, number[]>();
const RATE_WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 12;

function corsHeaders(origin: string) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type",
    "Vary": "Origin",
  };
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("origin") || "";

  if (!ALLOWED_ORIGINS.has(origin)) {
    return new Response("Origin not allowed.", { status: 403 });
  }

  const headers = corsHeaders(origin);

  if (request.method === "OPTIONS") {
    return new Response("ok", { headers });
  }

  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed." }, { status: 405, headers });
  }

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    request.headers.get("cf-connecting-ip") ||
    "unknown";
  const now = Date.now();
  const recent = (tokenRequests.get(ip) || []).filter(time => now - time < RATE_WINDOW_MS);

  if (recent.length >= MAX_REQUESTS_PER_WINDOW) {
    return Response.json({ error: "Too many recording attempts. Please try again later." }, { status: 429, headers });
  }

  recent.push(now);
  tokenRequests.set(ip, recent);

  const apiKey = Deno.env.get("ASSEMBLYAI_API_KEY");
  if (!apiKey) {
    return Response.json(
      { error: "Cloud transcription is not configured yet. The project owner needs to add the AssemblyAI key to the backend secrets." },
      { status: 503, headers },
    );
  }

  try {
    const response = await fetch("https://token.assemblyai.com/v1/token", {
      method: "POST",
      headers: {
        "Authorization": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        product: "streaming",
        expires_in_seconds: 60,
        max_session_duration_seconds: 600,
        access: {
          tts: { enabled: false },
          speech_to_speech: { enabled: false },
          llm_gateway: { enabled: false },
        },
      }),
    });

    if (!response.ok) {
      console.error("AssemblyAI token request failed:", response.status);
      return Response.json({ error: "The transcription service could not start a session." }, { status: 502, headers });
    }

    const result = await response.json();
    if (!result.token) {
      return Response.json({ error: "The transcription service returned an invalid token response." }, { status: 502, headers });
    }

    return Response.json({ token: result.token }, {
      headers: { ...headers, "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Token service error:", error);
    return Response.json({ error: "The transcription service is temporarily unavailable." }, { status: 502, headers });
  }
});
