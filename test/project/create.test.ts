import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { resolve } from "node:path";
import { test } from "node:test";

import * as colors from "../../src/colors.js";
import { run } from "../../src/commands/main.js";
import { assertConsole, mockConsole } from "../util.js";

test("project creation", async (t) => {
  t.mock.method(fs, "readFile", async () => {
    return JSON.stringify({ api_key: "a".repeat(64) });
  });
  const writeFile = t.mock.method(fs, "writeFile", async () => {});
  const fetch = t.mock.method(globalThis, "fetch", async () => {
    return Response.json({
      result: { id: "00000000-0000-4000-8000-000000000001", name: "Difference engine" },
    });
  });
  const [log, error] = mockConsole(t);
  await run(["project", "create", "Difference engine"]);
  assert.deepEqual(JSON.parse(fetch.mock.calls[0].arguments[1]?.body as string), {
    name: "Difference engine",
  });
  assert.deepEqual(JSON.parse(writeFile.mock.calls[0].arguments[1] as string), {
    id: "00000000-0000-4000-8000-000000000001",
    image: "supermatic/debian:0.1-trixie",
    machine_type: "1x-shared-256mb",
    name: "Difference engine",
  });
  assertConsole(log, [
    [colors.stdout.success("Project with ID 00000000-0000-4000-8000-000000000001 created.")],
    [colors.stdout.success(`Project file at ${resolve("supermatic.json")} created.`)],
  ]);
  assertConsole(error, []);
});
