import assert from "node:assert/strict";
import childProcess from "node:child_process";
import { EventEmitter } from "node:events";
import fs from "node:fs/promises";
import { basename, resolve } from "node:path";
import { PassThrough } from "node:stream";
import { test } from "node:test";

import { run } from "../src/commands/main.js";
import { assertConsole, mockConsole } from "./util.js";

test("prebuilt image", async (t) => {
  t.mock.method(fs, "readFile", async (path: string) => {
    if (basename(path) === ".supermatic.json") {
      return JSON.stringify({ api_key: "a".repeat(64) });
    }
    return JSON.stringify({
      id: "00000000-0000-4000-8000-000000000001",
      image: "supermatic/debian:0.1-trixie",
      machine_type: "1x-shared-256mb",
    });
  });
  const fetch = t.mock.method(globalThis, "fetch", async (url: string) => {
    switch (url) {
      case "https://api.supermatic.io/deployment/create/1":
        return Response.json({ result: { id: "00000000-0000-4000-8000-000000000002" } });
      case "https://api.supermatic.io/deployment/get/1":
        return Response.json({
          result: { id: "00000000-0000-4000-8000-000000000002", status: "started" },
        });
    }
  });
  const [log, error] = mockConsole(t);
  await run(["deploy"]);
  assert.deepEqual(JSON.parse(fetch.mock.calls[0].arguments[1]?.body as string), {
    command_concurrency: null,
    egress_disabled: null,
    image_name: "supermatic/debian:0.1-trixie",
    machine_type: "1x-shared-256mb",
    project_id: "00000000-0000-4000-8000-000000000001",
    session_timeout: null,
  });
  assertConsole(log, [["Deploy finished."]]);
  assertConsole(error, []);
});

test("image build", async (t) => {
  t.mock.method(fs, "readFile", async (path: string) => {
    if (basename(path) === ".supermatic.json") {
      return JSON.stringify({ api_key: "a".repeat(64) });
    }
    return JSON.stringify({
      build: { context: "." },
      id: "00000000-0000-4000-8000-000000000001",
      machine_type: "1x-shared-256mb",
    });
  });
  const spawn = t.mock.method(childProcess, "spawn", () => {
    const command = Object.assign(new EventEmitter(), {
      exitCode: null as number | null,
      stderr: new PassThrough(),
      stdout: new PassThrough(),
    });
    setImmediate(() => {
      command.stdout.end();
      setTimeout(() => {
        command.exitCode = 0;
        command.emit("close", 0);
      }, 10);
    });
    return command;
  });
  const fetch = t.mock.method(globalThis, "fetch", async (url: string) => {
    switch (url) {
      case "https://api.supermatic.io/build/create/1":
        return Response.json({
          result: {
            id: "00000000-0000-4000-8000-000000000003",
            upload_part_urls: ["https://uploads.supermatic.io/1"],
          },
        });
      case "https://api.supermatic.io/build/complete/1":
        return Response.json({ result: null });
      case "https://api.supermatic.io/build/get/1":
        return Response.json({
          result: {
            id: "00000000-0000-4000-8000-000000000003",
            image_id: "00000000-0000-4000-8000-000000000004",
            status: "completed",
          },
        });
      case "https://api.supermatic.io/deployment/create/1":
        return Response.json({ result: { id: "00000000-0000-4000-8000-000000000002" } });
      case "https://uploads.supermatic.io/1":
        return new Response(null, { headers: { etag: '"part"' } });
      case "https://api.supermatic.io/deployment/get/1":
        return Response.json({
          result: { id: "00000000-0000-4000-8000-000000000002", status: "started" },
        });
    }
  });
  const [log, error] = mockConsole(t);
  await run(["deploy", "--build"]);
  assert.deepEqual(
    spawn.mock.calls.map((call) => call.arguments[1]),
    [
      ["version"],
      [
        "buildx",
        "build",
        "-f",
        resolve("Dockerfile"),
        "--load",
        "--platform",
        "linux/amd64",
        "--pull",
        "--tag",
        "supermatic:00000000-0000-4000-8000-000000000001",
        resolve("."),
      ],
      ["save", "--platform", "linux/amd64", "supermatic:00000000-0000-4000-8000-000000000001"],
    ],
  );
  assert.deepEqual(
    JSON.parse(
      fetch.mock.calls.find(
        (call) => call.arguments[0] === "https://api.supermatic.io/deployment/create/1",
      )!.arguments[1]?.body as string,
    ),
    {
      command_concurrency: null,
      egress_disabled: null,
      image_id: "00000000-0000-4000-8000-000000000004",
      machine_type: "1x-shared-256mb",
      project_id: "00000000-0000-4000-8000-000000000001",
      session_timeout: null,
    },
  );
  assertConsole(log, [["Upload finished (20 bytes)."], ["Deploy finished."]]);
  assertConsole(error, []);
});
