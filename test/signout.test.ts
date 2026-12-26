import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { env } from "node:process";
import { test } from "node:test";

import * as colors from "../src/colors.js";
import { run } from "../src/commands/main.js";
import { assertConsole, mockConsole } from "./util.js";

test("signed in", async (t) => {
  t.mock.method(fs, "readFile", async () => {
    return JSON.stringify({ api_key: "a".repeat(64) });
  });
  t.mock.method(fs, "chmod", async () => {});
  const writeFile = t.mock.method(fs, "writeFile", async () => {});
  t.mock.method(globalThis, "fetch", async () => {
    return Response.json({ result: {} });
  });
  const [log, error] = mockConsole(t);
  await run(["signout"]);
  assert.deepEqual(JSON.parse(writeFile.mock.calls[0].arguments[1] as string), {});
  assertConsole(log, [[colors.stdout.success("Successfully signed out.")]]);
  assertConsole(error, []);
});

test("SUPERMATIC_API_KEY set to a different key", async (t) => {
  env.SUPERMATIC_API_KEY = "b".repeat(64);
  t.after(() => {
    delete env.SUPERMATIC_API_KEY;
  });
  t.mock.method(fs, "readFile", async () => {
    return JSON.stringify({ api_key: "a".repeat(64) });
  });
  t.mock.method(fs, "chmod", async () => {});
  const writeFile = t.mock.method(fs, "writeFile", async () => {});
  const fetch = t.mock.method(globalThis, "fetch", async () => {
    return Response.json({ result: {} });
  });
  const [log, error] = mockConsole(t);
  await run(["signout"]);
  const headers = fetch.mock.calls[0].arguments[1]!.headers as Record<string, string>;
  assert.equal(headers.Authorization, `Bearer ${"b".repeat(64)}`);
  assert.deepEqual(JSON.parse(writeFile.mock.calls[0].arguments[1] as string), {
    api_key: "a".repeat(64),
  });
  assertConsole(log, [[colors.stdout.success("Successfully signed out.")]]);
  assertConsole(error, []);
});
