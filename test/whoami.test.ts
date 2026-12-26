import fs from "node:fs/promises";
import process from "node:process";
import { afterEach, beforeEach, mock, test } from "node:test";

import * as colors from "../src/colors.js";
import { run } from "../src/commands/main.js";
import { assertConsole, mockConsole } from "./util.js";

beforeEach(() => {
  mock.method(fs, "readFile", async () => {
    return JSON.stringify({ api_key: "a".repeat(64) });
  });
});

afterEach(() => {
  mock.restoreAll();
});

test("authenticated user", async (t) => {
  t.mock.method(globalThis, "fetch", async () => {
    return Response.json({
      result: { user: { email: "ada@example.com", name: "Ada Lovelace" } },
    });
  });
  const [log, error] = mockConsole(t);
  await run(["whoami"]);
  assertConsole(log, [["User:\n  Email: ada@example.com\n  Name: Ada Lovelace"]]);
  assertConsole(error, []);
});

test("authenticated project", async (t) => {
  t.mock.method(globalThis, "fetch", async () => {
    return Response.json({
      result: {
        project: { id: "00000000-0000-4000-8000-000000000001", name: "Difference engine" },
      },
    });
  });
  const [log, error] = mockConsole(t);
  await run(["whoami"]);
  assertConsole(log, [["Project:\n  Name: Difference engine"]]);
  assertConsole(error, []);
});

test("unauthenticated", async (t) => {
  t.mock.method(fs, "readFile", async () => {
    return JSON.stringify({});
  });
  t.mock.method(process, "exit", () => {});
  const [log, error] = mockConsole(t);
  await run(["whoami"]);
  assertConsole(log, []);
  assertConsole(error, [[colors.stderr.error("Couldn't find API key. Run `supermatic signin`.")]]);
});
