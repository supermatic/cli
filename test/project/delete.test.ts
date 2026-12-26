import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { test } from "node:test";

import * as colors from "../../src/colors.js";
import { run } from "../../src/commands/main.js";
import { assertConsole, mockConsole } from "../util.js";

test("project deletion", async (t) => {
  t.mock.method(fs, "readFile", async () => {
    return JSON.stringify({ api_key: "a".repeat(64) });
  });
  const fetch = t.mock.method(globalThis, "fetch", async () => {
    return Response.json({ result: null });
  });
  const [log, error] = mockConsole(t);
  await run(["project", "delete", "00000000-0000-4000-8000-000000000001"]);
  assert.deepEqual(JSON.parse(fetch.mock.calls[0].arguments[1]?.body as string), {
    project_id: "00000000-0000-4000-8000-000000000001",
  });
  assertConsole(log, [[colors.stdout.success("Project deleted.")]]);
  assertConsole(error, []);
});
