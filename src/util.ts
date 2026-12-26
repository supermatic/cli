import { InvalidArgumentError } from "commander";
import { stdout } from "node:process";
import { z } from "zod";

import packageJson from "../package.json" with { type: "json" };
import { GlobalConfig } from "./config.js";
import {
  AuthenticationError,
  RateLimitError,
  RequestError,
  ResponseBodyError,
  StatusCodeError,
} from "./errors.js";

export const bytesToHuman = (bytes: number): string => {
  let size;
  let unit;
  if (bytes < 1e3) {
    size = bytes;
    unit = "bytes";
  } else if (bytes < 1e6) {
    size = bytes / 1e3;
    unit = "kB";
  } else if (bytes < 1e9) {
    size = bytes / 1e6;
    unit = "MB";
  } else {
    size = bytes / 1e9;
    unit = "GB";
  }
  return `${parseFloat(size.toFixed(2))} ${unit}`;
};

export const parseBoolean = (string?: string): boolean | undefined => {
  if (string === "true") {
    return true;
  } else if (string === "false") {
    return false;
  } else if (string === undefined) {
    return undefined;
  } else {
    throw new InvalidArgumentError(`Invalid boolean: ${string}`);
  }
};

export const parseInteger = (string: string): number => {
  const integer = Number(string);
  if (/^\d+$/.test(string) && Number.isSafeInteger(integer)) {
    return integer;
  } else {
    throw new InvalidArgumentError(`Invalid integer: ${string}`);
  }
};

export const prettify = (value: unknown): string => {
  return JSON.stringify(value, null, 2);
};

export const writeProgress = (message: string): void => {
  if (stdout.isTTY) {
    stdout.clearLine(0);
    stdout.cursorTo(0);
    stdout.write(message);
  }
};

export const endProgress = (): void => {
  if (stdout.isTTY) {
    stdout.write("\n");
  }
};

export const omitUndefined = <T extends object>(object: T): T => {
  return Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined)) as T;
};

export const showTimer = (formatter: (seconds: number) => string): AbortController => {
  const controller = new AbortController();
  const start = new Date().getTime() / 1000;
  const write = () => {
    if (!controller.signal.aborted) {
      writeProgress(formatter(Math.floor(new Date().getTime() / 1000 - start)));
      setTimeout(write, 100);
    }
  };
  write();
  return controller;
};

export const takeKeys = <T extends object, K extends (keyof T)[]>(
  object: T,
  keys: K,
): Pick<T, K[number]> => {
  const newObject: Partial<Pick<T, K[number]>> = {};
  for (const key of keys) {
    if (key in object) {
      newObject[key] = object[key];
    }
  }
  return newObject as Pick<T, K[number]>;
};

export const request = async ({
  body,
  config,
  path,
}: {
  body?: unknown;
  config: GlobalConfig;
  path: string;
}): Promise<Response> => {
  const headers: { [key: string]: string } = {
    Authorization: `Bearer ${config.apiKey}`,
    "Content-Type": "application/json",
    "User-Agent": `supermatic-cli/${packageJson.version}`,
  };
  const response = await fetch(`${config.httpBaseURL}/${path}`, {
    body: body ? JSON.stringify(body) : undefined,
    headers,
    method: "post",
  });
  switch (response.status) {
    case 200:
      return response;
    case 400:
      const result = z
        .object({ error: z.object({ type: z.string() }) })
        .safeParse(await response.json());
      if (!result.success) {
        throw new ResponseBodyError();
      }
      throw new RequestError(result.data.error.type);
    case 401:
      throw new AuthenticationError();
    case 429:
      throw new RateLimitError();
    default:
      throw new StatusCodeError(response.status);
  }
};

export const validateAPIKey = (key: string) => {
  return key.match(/^[a-f0-9]{64}$/);
};
