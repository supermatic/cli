import { z } from "zod";

import { GlobalConfig, updateGlobalFile } from "./config.js";
import { ResponseBodyError } from "./errors.js";
import { projectSchema, userSchema } from "./types.js";
import { request } from "./util.js";

const identifySchema = z.union([
  z.object({ project: projectSchema }),
  z.object({ user: userSchema }),
]);

export const identify = async (config: GlobalConfig): Promise<z.infer<typeof identifySchema>> => {
  const response = await request({
    config,
    path: "authentication/identify/1",
  });
  const result = z.object({ result: identifySchema }).safeParse(await response.json());
  if (!result.success) {
    throw new ResponseBodyError();
  }
  return result.data.result;
};

export const signIn = async (key: string): Promise<void> => {
  await updateGlobalFile((config) => {
    return { ...config, api_key: key };
  });
};

export const signOut = async (config: GlobalConfig): Promise<void> => {
  await request({ config, path: "authentication/unauthenticate/1" });
  await updateGlobalFile((current) => {
    if (current.api_key === config.apiKey) {
      delete current.api_key;
    }
    return current;
  });
};
