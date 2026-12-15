Deno.serve(async (req) => {
  if (req.headers.get("x-news-admin-token") !== Deno.env.get("NEWS_ADMIN_TOKEN")) return new Response("forbidden", { status: 403 });
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": Deno.env.get("ANTHROPIC_API_KEY")! },
    body: JSON.stringify({ model: "claude-sonnet-4-5", max_tokens: 500, messages: [{ role: "user", content: "daily digest" }] }),
  });
  return new Response(await res.text());
});
