const JSON_HEADERS = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };
const PROVIDERS = {
  openai: { key: "OPENAI_API_KEY", label: "OpenAI", url: "https://api.openai.com/v1/chat/completions", model: "gpt-6.2-astra" },
  claude: { key: "ANTHROPIC_API_KEY", label: "Claude", url: "https://api.anthropic.com/v1/messages", model: "claude-sonnet-5-5" },
  gemini: { key: "GEMINI_API_KEY", label: "Gemini", url: "https://generativelanguage.googleapis.com/v1beta/interactions", model: "gemini-3.8-flash" }
};

function json(statusCode, body) {
  return new Response(JSON.stringify(body), { status: statusCode, headers: JSON_HEADERS });
}

function cleanHistory(history) {
  if (!Array.isArray(history)) return [];
  return history.slice(-10).filter(m => m && ["user", "assistant"].includes(m.role) && typeof m.content === "string")
    .map(m => ({ role: m.role, content: m.content.slice(0, 4000) }));
}

async function callOpenAI(key, messages) {
  const response = await fetch(PROVIDERS.openai.url, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: PROVIDERS.openai.model, messages, max_completion_tokens: 1200 })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error?.message || `OpenAI API error (${response.status})`);
  const reply = data.choices?.[0]?.message?.content;
  if (typeof reply !== "string" || !reply.trim()) throw new Error("OpenAI returned an empty response.");
  return reply;
}

async function callClaude(key, messages) {
  const response = await fetch(PROVIDERS.claude.url, {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "Content-Type": "application/json" },
    body: JSON.stringify({ model: PROVIDERS.claude.model, max_tokens: 1200, system: "You are STEF AI, a helpful, clear assistant. Be accurate, age-appropriate, and explain uncertainty.", messages })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error?.message || `Claude API error (${response.status})`);
  const reply = (data.content || []).filter(x => x.type === "text").map(x => x.text).join("\n");
  if (!reply.trim()) throw new Error("Claude returned an empty response.");
  return reply;
}

async function callGemini(key, prompt) {
  const response = await fetch(PROVIDERS.gemini.url, {
    method: "POST",
    headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({ model: PROVIDERS.gemini.model, input: prompt })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error?.message || `Gemini API error (${response.status})`);
  const reply = data.output_text || (data.steps || []).filter(s => s.type === "model_output")
    .flatMap(s => s.content || []).filter(c => c.type === "text").map(c => c.text).join("\n");
  if (typeof reply !== "string" || !reply.trim()) throw new Error("Gemini returned an empty response.");
  return reply;
}

export default async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type" } });
  if (request.method !== "POST") return json(405, { error: "Use POST /api/chat" });

  try {
    const body = await request.json();
    const provider = ["openai", "claude", "gemini"].includes(body.provider) ? body.provider : "gemini";
    const config = PROVIDERS[provider];
    const key = process.env[config.key];
    if (!key) return json(503, { error: `${config.label} is not configured. Add ${config.key} in Netlify environment variables, then redeploy.` });

    const message = typeof body.message === "string" ? body.message.trim().slice(0, 12000) : "";
    if (!message) return json(400, { error: "Message is required." });
    const history = cleanHistory(body.history);
    const system = { role: "system", content: "You are STEF AI, a helpful, accurate, age-appropriate assistant. Explain clearly and do not invent facts." };
    const messages = [system, ...history, { role: "user", content: message }];
    let reply;
    if (provider === "openai") reply = await callOpenAI(key, messages);
    else if (provider === "claude") reply = await callClaude(key, [...history, { role: "user", content: message }]);
    else {
      const transcript = messages.map(m => `${m.role.toUpperCase()}: ${m.content}`).join("\n\n");
      reply = await callGemini(key, transcript);
    }
    return json(200, { reply, provider, model: config.model });
  } catch (error) {
    return json(500, { error: error?.message || "AI request failed." });
  }
};
