import { streamText } from "ai";
import { openai } from "@ai-sdk/openai";

export async function POST(req: Request) {
  const { messages, model, system } = await req.json();
  const result = streamText({ model: openai(model), system, messages });
  return result.toDataStreamResponse();
}
