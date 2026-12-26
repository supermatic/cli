import { z } from "zod";

import { GlobalConfig } from "./config.js";
import { ResponseBodyError, StatusCodeError } from "./errors.js";
import { Project, projectSchema } from "./types.js";
import { request } from "./util.js";

export const createProject = async (config: GlobalConfig, name: string): Promise<Project> => {
  const response = await request({
    config,
    body: { name },
    path: "project/create/1",
  });
  const result = z.object({ result: projectSchema }).safeParse(await response.json());
  if (!result.success) {
    throw new ResponseBodyError();
  }
  return result.data.result;
};

export const deleteProject = async (config: GlobalConfig, id: string): Promise<boolean> => {
  let response: Response;
  try {
    response = await request({
      config,
      body: { project_id: id },
      path: "project/delete/1",
    });
    const result = z.object({ result: z.null() }).safeParse(await response.json());
    if (!result.success) {
      throw new ResponseBodyError();
    }
    return true;
  } catch (error) {
    if (error instanceof StatusCodeError && error.statusCode === 404) {
      return false;
    } else {
      throw error;
    }
  }
};

const listedProjectSchema = projectSchema.required({ organization: true });

export const listProjects = async (
  config: GlobalConfig,
): Promise<z.infer<typeof listedProjectSchema>[]> => {
  const response = await request({ config, path: "project/list/1" });
  const result = z
    .object({ result: z.array(listedProjectSchema) })
    .safeParse(await response.json());
  if (!result.success) {
    throw new ResponseBodyError();
  }
  return result.data.result;
};
