import assert from "node:assert/strict";
import { MockFunctionContext, TestContext } from "node:test";

type ConsoleMock = MockFunctionContext<typeof console.log>;

export const mockConsole = (t: TestContext): [ConsoleMock, ConsoleMock] => {
  return [
    t.mock.method(console, "log", () => {}).mock,
    t.mock.method(console, "error", () => {}).mock,
  ];
};

export const assertConsole = (mock: ConsoleMock, calls: string[][]) => {
  assert.deepEqual(
    mock.calls.map((call) => call.arguments),
    calls,
  );
};
