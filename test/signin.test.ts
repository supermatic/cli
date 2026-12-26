import assert from "node:assert/strict";
import fs from "node:fs/promises";
import process from "node:process";
import readline from "node:readline/promises";
import { test } from "node:test";

import * as colors from "../src/colors.js";
import { run } from "../src/commands/main.js";
import { assertConsole, mockConsole } from "./util.js";

test("valid API key", async (t) => {
  const apiKey = "a".repeat(64);
  t.mock.method(readline, "createInterface", () => {
    return { close: () => {}, question: async () => `${apiKey}\n` };
  });
  t.mock.method(fs, "readFile", async () => {
    return JSON.stringify({});
  });
  t.mock.method(fs, "chmod", async () => {});
  const writeFile = t.mock.method(fs, "writeFile", async () => {});
  t.mock.method(process.stdout, "write", () => true);
  const [log, error] = mockConsole(t);
  await run(["signin"]);
  assert.deepEqual(JSON.parse(writeFile.mock.calls[0].arguments[1] as string), {
    api_key: apiKey,
  });
  assertConsole(log, [
    ["Go to https://console.supermatic.io/api-keys to generate a new API key.\n"],
    [colors.stdout.success("Successfully signed in.")],
  ]);
  assertConsole(error, []);
});
