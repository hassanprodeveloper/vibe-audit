import { createServerFn } from "@tanstack/react-start";

export const spend = createServerFn({ method: "POST" }).handler(async ({ data }) => {
  return data;
});
