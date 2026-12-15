import { describe, expect, it } from "vitest";
import { scan } from "./index.js";
import { fixture } from "./test-helpers.js";

describe("projects without migrations", () => {
  it("reports no findings instead of failing", async () => {
    expect(await scan(fixture("no-migrations"))).toEqual([]);
  });
});
