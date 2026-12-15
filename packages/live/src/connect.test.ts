import { describe, expect, it } from "vitest";
import { connect, redact } from "./connect.js";

describe("redact", () => {
  it("removes credentials from URLs and from the password wherever it appears", () => {
    const url = "postgresql://postgres.abc:p%40ssw0rd@db.example.com:5432/postgres";
    const text = `connect ECONNREFUSED ${url}; password p@ssw0rd rejected for postgres://other:hunter2@h/db`;
    const out = redact(text, url);
    for (const secret of ["p%40ss", "p@ssw0rd", "hunter2", "postgres.abc"]) expect(out).not.toContain(secret);
    expect(out).toContain("postgresql://***@db.example.com");
  });
});

describe("connect", () => {
  it("never leaks the connection string or password in a connection error", async () => {
    const url = "postgres://auditor:sup3rs3cret@127.0.0.1:1/postgres";
    const error = await connect(url).then(() => undefined, (e: Error) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error!.message).not.toContain("sup3rs3cret");
    expect(error!.message).not.toContain(url);
    expect(error!.message).toMatch(/could not connect to the database/);
  });

  it("rejects things that are not Postgres URLs without echoing them", async () => {
    await expect(connect("mysql://u:topsecret@h/db")).rejects.toThrow(/postgres/);
    await expect(connect("mysql://u:topsecret@h/db")).rejects.not.toThrow(/topsecret/);
  });
});
