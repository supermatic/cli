import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { resolve } from "node:path";
import { env } from "node:process";
import { z } from "zod";

import { APIKeyError, FileError, ProjectIDConflictError, ProjectIDError } from "./errors.js";
import { omitUndefined, prettify, validateAPIKey } from "./util.js";

const globalFileConfigSchema = z.strictObject({
  api_key: z.string().optional(),
  http_base_url: z.string().optional(),
  websocket_base_url: z.string().optional(),
});

type GlobalFileConfig = z.infer<typeof globalFileConfigSchema>;

export type GlobalConfig = {
  apiKey?: string;
  httpBaseURL: string;
  websocketBaseURL: string;
};

const projectFileConfigSchema = z
  .strictObject({
    build: z
      .strictObject({
        context: z.string().optional(),
        dockerfile: z.string().optional(),
      })
      .optional(),
    command_concurrency: z.number().optional(),
    egress_disabled: z.boolean().optional(),
    id: z.string(),
    image: z.string().optional(),
    machine_type: z.string().optional(),
    name: z.string().optional(),
    session_timeout: z.number().optional(),
  })
  .refine((config) => config.build === undefined || config.image === undefined, {
    message: "`build` and `image` can't both be set.",
  });

type ProjectConfig = {
  commandConcurrency?: number;
  egressDisabled?: boolean;
  id: string;
  machineType?: string;
  sessionTimeout?: number;
} & (
  | { build?: { context?: string; dockerfile?: string }; image?: never }
  | { build?: never; image?: string }
);

const globalFilename = path.join(os.homedir(), ".supermatic.json");

const readConfigFile = async <T extends z.ZodType>(
  filename: string,
  schema: T,
  optional: boolean,
): Promise<z.output<T> | undefined> => {
  let json: unknown;
  try {
    json = JSON.parse(await fs.readFile(filename, { encoding: "utf8" }));
  } catch (error) {
    if (optional && (error as NodeJS.ErrnoException).code === "ENOENT") {
      return undefined;
    }
    if (error instanceof SyntaxError) {
      throw new FileError(filename, error.message);
    }
    throw error;
  }
  const result = schema.safeParse(json);
  if (!result.success) {
    throw new FileError(filename, result.error.message);
  }
  return result.data;
};

const readGlobalFile = async (): Promise<GlobalFileConfig> => {
  return (await readConfigFile(globalFilename, globalFileConfigSchema, true)) ?? {};
};

export const updateGlobalFile = async (
  fn: (config: GlobalFileConfig) => GlobalFileConfig,
): Promise<GlobalFileConfig> => {
  const config = fn(await readGlobalFile());
  try {
    await fs.chmod(globalFilename, 0o600);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      throw error;
    }
  }
  await fs.writeFile(globalFilename, `${prettify(config)}\n`, { mode: 0o600 });
  return config;
};

export const readGlobalConfig = async (): Promise<GlobalConfig> => {
  const fileConfig = await readGlobalFile();
  const apiKey = env.SUPERMATIC_API_KEY || fileConfig.api_key;
  if (!apiKey || !validateAPIKey(apiKey)) {
    throw new APIKeyError();
  }
  return {
    apiKey,
    httpBaseURL:
      env.SUPERMATIC_HTTP_BASE_URL || fileConfig.http_base_url || "https://api.supermatic.io",
    websocketBaseURL:
      env.SUPERMATIC_WEBSOCKET_BASE_URL ||
      fileConfig.websocket_base_url ||
      "wss://api.supermatic.io",
  };
};

export const resolveProjectFilename = (filename: string | undefined) => {
  return resolve(filename || "supermatic.json");
};

export const readProjectConfig = async (
  filename: string | undefined,
  projectId: string | undefined,
): Promise<ProjectConfig> => {
  const id = projectId || env.SUPERMATIC_PROJECT_ID;
  const resolvedFilename = resolveProjectFilename(filename);
  const fileConfig = await readConfigFile(resolvedFilename, projectFileConfigSchema, !filename);
  if (!fileConfig) {
    if (id) {
      return { id };
    }
    throw new ProjectIDError();
  }
  if (id && id !== fileConfig.id) {
    if (!filename) {
      return { id };
    }
    throw new ProjectIDConflictError();
  }
  const config = {
    commandConcurrency: fileConfig.command_concurrency,
    egressDisabled: fileConfig.egress_disabled,
    id: fileConfig.id,
    machineType: fileConfig.machine_type,
    sessionTimeout: fileConfig.session_timeout,
  };
  if (fileConfig.build) {
    return omitUndefined({ ...config, build: fileConfig.build });
  } else {
    return omitUndefined({ ...config, image: fileConfig.image });
  }
};
