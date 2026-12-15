import { exigerUtilisateur } from "../_shared/auth.ts";

Deno.serve(async (req) => {
  await exigerUtilisateur(req);
  const { messages } = await req.json();
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${Deno.env.get("OPENROUTER_API_KEY")}` },
    body: JSON.stringify({ model: "google/gemini-2.5-flash", messages }),
  });
  return new Response(await res.text());
});
