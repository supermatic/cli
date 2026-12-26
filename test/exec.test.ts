import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { basename } from "node:path";
import process from "node:process";
import { Readable } from "node:stream";
import { TestContext, test } from "node:test";

import { run } from "../src/commands/main.js";
import { assertConsole, mockConsole } from "./util.js";

const apiKey = "a".repeat(64);
const projectId = "00000000-0000-4000-8000-000000000001";
const sessionId = "00000000-0000-4000-8000-000000000002";
const commandId = "00000000-0000-4000-8000-000000000003";
const executeId = "00000000-0000-4000-8000-000000000004";

const dispatchEvent = (ws: EventTarget, event: Event) => {
  setImmediate(() => {
    ws.dispatchEvent(event);
  });
};

const textFrame = (indicator: number, text: string) => {
  const chunk = new TextEncoder().encode(text);
  const array = new Uint8Array(chunk.length + 1);
  array.set([indicator], 0);
  array.set(chunk, 1);
  return array.buffer;
};

const mockWebSocket = (t: TestContext) => {
  const messages: unknown[] = [];
  const ws = Object.assign(new EventTarget(), {
    OPEN: WebSocket.OPEN,
    readyState: WebSocket.OPEN,
    close() {},
    send(data: string) {
      const message = JSON.parse(data);
      messages.push(message);
      if (message.method === "command/execute") {
        dispatchEvent(
          ws,
          new MessageEvent("message", {
            data: JSON.stringify({
              jsonrpc: "2.0",
              method: "command/started",
              params: {
                command_id: commandId,
                session_id: sessionId,
              },
            }),
          }),
        );
      } else if (message.method === "command/close-stdin") {
        dispatchEvent(ws, new MessageEvent("message", { data: textFrame(1, "foo\n") }));
        dispatchEvent(
          ws,
          new MessageEvent("message", {
            data: JSON.stringify({ jsonrpc: "2.0", id: executeId, result: { code: 0 } }),
          }),
        );
      }
    },
  });
  const constructor = t.mock.fn(function (
    _url: string,
    _init?: { headers?: Record<string, string> },
  ) {
    dispatchEvent(ws, new Event("open"));
    return ws;
  });
  const original = globalThis.WebSocket;
  globalThis.WebSocket = constructor as unknown as typeof WebSocket;
  t.after(() => {
    globalThis.WebSocket = original;
  });
  return { constructor, messages };
};

test("exec", async (t) => {
  t.mock.method(fs, "readFile", async (path: string) => {
    return JSON.stringify(
      basename(path) === ".supermatic.json" ? { api_key: apiKey } : { id: projectId },
    );
  });
  t.mock.method(Readable, "toWeb", () => {
    return new ReadableStream({
      start(controller) {
        controller.close();
      },
    });
  });
  t.mock.method(globalThis.crypto, "randomUUID", () => executeId);
  const { constructor, messages } = mockWebSocket(t);
  const exit = t.mock.method(process, "exit", () => {}).mock;
  const stdout = t.mock.method(process.stdout, "write").mock;
  const [log, error] = mockConsole(t);
  await run(["exec", "echo", "foo"]);
  assert.equal(constructor.mock.callCount(), 1);
  const [url, init] = constructor.mock.calls[0].arguments;
  assert.equal(url, "wss://api.supermatic.io/session/connect/1");
  assert.equal(init?.headers?.Authorization, `Bearer ${apiKey}`);
  assert.deepEqual(messages, [
    {
      jsonrpc: "2.0",
      id: executeId,
      method: "command/execute",
      params: {
        argv: ["echo", "foo"],
        detached: false,
        project_id: projectId,
      },
    },
    { jsonrpc: "2.0", method: "command/close-stdin" },
  ]);
  assert.ok(
    stdout.calls.some(
      (call) => Buffer.from(call.arguments[0] as Uint8Array).toString() === "foo\n",
    ),
  );
  assert.equal(process.exitCode, 0);
  assert.equal(exit.callCount(), 1);
  assertConsole(log, []);
  assertConsole(error, []);
});
