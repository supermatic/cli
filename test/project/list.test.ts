import fs from "node:fs/promises";
import { test } from "node:test";

import { run } from "../../src/commands/main.js";
import { assertConsole, mockConsole } from "../util.js";

test("project list", async (t) => {
  t.mock.method(fs, "readFile", async () => {
    return JSON.stringify({ api_key: "a".repeat(64) });
  });
  t.mock.method(globalThis, "fetch", async () => {
    return Response.json({
      result: [
        {
          id: "00000000-0000-4000-8000-000000000001",
          name: "project",
          organization: {
            id: "00000000-0000-4000-8000-000000000002",
            name: "organization",
          },
        },
      ],
    });
  });
  const [log, error] = mockConsole(t);
  await run(["project", "list"]);
  assertConsole(log, [
    ["project:"],
    ["  ID: 00000000-0000-4000-8000-000000000001"],
    ["  Organization: organization"],
  ]);
  assertConsole(error, []);
});

test("empty project list", async (t) => {
  t.mock.method(fs, "readFile", async () => {
    return JSON.stringify({ api_key: "a".repeat(64) });
  });
  t.mock.method(globalThis, "fetch", async () => {
    return Response.json({ result: [] });
  });
  const [log, error] = mockConsole(t);
  await run(["project", "list"]);
  assertConsole(log, [["No projects."]]);
  assertConsole(error, []);
});
