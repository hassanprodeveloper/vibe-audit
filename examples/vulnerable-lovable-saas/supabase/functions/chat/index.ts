// WARNING: deliberately vulnerable example. Do not deploy. No real network calls are made by the scanner.
// LLM-001: no authentication. LLM-002: no rate limit. LLM-003: no per-user quota or input bound.
Deno.serve(async (req) => {
  const { messages, language } = await req.json();
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${Deno.env.get("OPENAI_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "gpt-4o", messages: [{ role: "system", content: `Answer in ${language}` }, ...messages] }),
  });
  return new Response(await res.text());
});
