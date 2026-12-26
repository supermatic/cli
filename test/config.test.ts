import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { env } from "node:process";
import { describe, test } from "node:test";

import { readGlobalConfig, readProjectConfig } from "../src/config.js";

const apiKey = "a".repeat(64);
const projectId = "00000000-0000-4000-8000-000000000001";
const projectId2 = "00000000-0000-4000-8000-000000000002";

const enoent = async () => {
  throw Object.assign(new Error("ENOENT"), { code: "ENOENT" });
};

describe("readGlobalConfig", () => {
  test("valid", async (t) => {
    t.mock.method(fs, "readFile", async () => {
      return JSON.stringify({
        api_key: apiKey,
        http_base_url: "https://api.example.com",
        websocket_base_url: "wss://api.example.com",
      });
    });
    assert.deepEqual(await readGlobalConfig(), {
      apiKey: apiKey,
      httpBaseURL: "https://api.example.com",
      websocketBaseURL: "wss://api.example.com",
    });
  });

  test("invalid api_key", async (t) => {
    t.mock.method(fs, "readFile", async () => {
      return JSON.stringify({
        api_key: "invalid",
      });
    });
    await assert.rejects(
      async () => {
        await readGlobalConfig();
      },
      { name: "APIKeyError" },
    );
  });

  test("missing file", async (t) => {
    t.mock.method(fs, "readFile", enoent);
    await assert.rejects(
      async () => {
        await readGlobalConfig();
      },
      { name: "APIKeyError" },
    );
  });
});

describe("readProjectConfig", async () => {
  test("build", async (t) => {
    t.mock.method(fs, "readFile", async () => {
      return JSON.stringify({
        build: {
          context: ".",
          dockerfile: "foo.dockerfile",
        },
        command_concurrency: 10,
        egress_disabled: true,
        id: projectId,
        machine_type: "1x-shared-256mb",
        session_timeout: 60,
      });
    });
    assert.deepEqual(await readProjectConfig("foo", undefined), {
      build: {
        context: ".",
        dockerfile: "foo.dockerfile",
      },
      commandConcurrency: 10,
      egressDisabled: true,
      id: projectId,
      machineType: "1x-shared-256mb",
      sessionTimeout: 60,
    });
  });

  test("image", async (t) => {
    t.mock.method(fs, "readFile", async () => {
      return JSON.stringify({
        command_concurrency: 10,
        egress_disabled: true,
        id: projectId,
        image: "supermatic/debian:0.1-trixie",
        machine_type: "1x-shared-256mb",
        session_timeout: 60,
      });
    });
    assert.deepEqual(await readProjectConfig("foo", undefined), {
      commandConcurrency: 10,
      egressDisabled: true,
      id: projectId,
      image: "supermatic/debian:0.1-trixie",
      machineType: "1x-shared-256mb",
      sessionTimeout: 60,
    });
  });

  test("`build` and `image` exclusivity", async (t) => {
    t.mock.method(fs, "readFile", async () => {
      return JSON.stringify({
        build: {
          context: ".",
          dockerfile: "foo.dockerfile",
        },
        command_concurrency: 10,
        egress_disabled: true,
        id: projectId,
        image: "supermatic/debian:0.1-trixie",
        machine_type: "1x-shared-256mb",
        session_timeout: 60,
      });
    });
    await assert.rejects(
      async () => {
        await readProjectConfig("foo", undefined);
      },
      { name: "FileError" },
    );
  });

  test("missing default file", async (t) => {
    t.mock.method(fs, "readFile", enoent);
    await assert.rejects(
      async () => {
        await readProjectConfig(undefined, undefined);
      },
      { name: "ProjectIDError" },
    );
    assert.equal((await readProjectConfig(undefined, projectId)).id, projectId);
  });

  test("missing explicit file", async (t) => {
    t.mock.method(fs, "readFile", enoent);
    await assert.rejects(
      async () => {
        await readProjectConfig("foo", undefined);
      },
      { code: "ENOENT" },
    );
    await assert.rejects(
      async () => {
        await readProjectConfig("foo", projectId);
      },
      { code: "ENOENT" },
    );
  });

  test("default file with different ID", async (t) => {
    t.mock.method(fs, "readFile", async () => {
      return JSON.stringify({
        command_concurrency: 10,
        id: projectId2,
      });
    });
    assert.deepEqual(await readProjectConfig(undefined, undefined), {
      commandConcurrency: 10,
      id: projectId2,
    });
    assert.deepEqual(await readProjectConfig(undefined, projectId), { id: projectId });
    env.SUPERMATIC_PROJECT_ID = projectId;
    t.after(() => {
      delete env.SUPERMATIC_PROJECT_ID;
    });
    assert.deepEqual(await readProjectConfig(undefined, undefined), { id: projectId });
  });

  test("explicit file with different ID", async (t) => {
    t.mock.method(fs, "readFile", async () => {
      return JSON.stringify({
        command_concurrency: 10,
        id: projectId2,
      });
    });
    assert.deepEqual(await readProjectConfig("foo", undefined), {
      commandConcurrency: 10,
      id: projectId2,
    });
    await assert.rejects(
      async () => {
        await readProjectConfig("foo", projectId);
      },
      { name: "ProjectIDConflictError" },
    );
    env.SUPERMATIC_PROJECT_ID = projectId;
    t.after(() => {
      delete env.SUPERMATIC_PROJECT_ID;
    });
    await assert.rejects(
      async () => {
        await readProjectConfig("foo", undefined);
      },
      { name: "ProjectIDConflictError" },
    );
  });
});
