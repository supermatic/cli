import childProcess from "node:child_process";
import { stderr, stdout } from "node:process";
import { createGzip } from "node:zlib";
import { z } from "zod";

import * as colors from "./colors.js";
import { GlobalConfig } from "./config.js";
import {
  BuildError,
  DeploymentError,
  DockerBuildError,
  DockerNotFoundError,
  ImageTooLargeError,
  ImageUploadError,
  ResponseBodyError,
} from "./errors.js";
import { bytesToHuman, endProgress, request, showTimer, writeProgress } from "./util.js";

const isDockerInstalled = (): Promise<boolean> => {
  return new Promise((fulfill) => {
    const docker = childProcess.spawn("docker", ["version"]);
    docker.on("close", (code) => {
      fulfill(code === 0);
    });
    docker.on("error", () => {});
  });
};

const createBuild = async (
  config: GlobalConfig,
  projectId: string,
): Promise<{ id: string; uploadPartUrls: string[] }> => {
  const response = await request({
    body: { project_id: projectId },
    config,
    path: "build/create/1",
  });
  const result = z
    .object({ result: z.object({ id: z.string(), upload_part_urls: z.array(z.string()) }) })
    .safeParse(await response.json());
  if (!result.success) {
    throw new ResponseBodyError();
  }
  return {
    id: result.data.result.id,
    uploadPartUrls: result.data.result.upload_part_urls,
  };
};

const completeBuild = async (
  config: GlobalConfig,
  id: string,
  uploadPartEtags: string[],
): Promise<void> => {
  const response = await request({
    body: { id, upload_part_etags: uploadPartEtags },
    config,
    path: "build/complete/1",
  });
  const result = z.object({ result: z.null() }).safeParse(await response.json());
  if (!result.success) {
    throw new ResponseBodyError();
  }
};

const waitForBuild = async (config: GlobalConfig, id: string): Promise<string> => {
  while (true) {
    const response = await request({
      body: { id },
      config,
      path: "build/get/1",
    });
    const result = z
      .object({
        result: z.union([
          z.object({
            id: z.string(),
            image_id: z.null(),
            status: z.union([z.literal("failed"), z.literal("initialized"), z.literal("started")]),
          }),
          z.object({
            id: z.string(),
            image_id: z.string(),
            status: z.literal("completed"),
          }),
        ]),
      })
      .safeParse(await response.json());
    if (!result.success) {
      throw new ResponseBodyError();
    }
    if (result.data.result.status === "completed") {
      return result.data.result.image_id;
    } else if (result.data.result.status === "failed") {
      throw new BuildError();
    } else {
      await new Promise((fulfill) => setTimeout(fulfill, 5000));
    }
  }
};

const uploadPart = async (url: string, body: Uint8Array<ArrayBuffer>): Promise<string> => {
  const response = await fetch(url, { body, method: "put" });
  if (response.status !== 200) {
    throw new ImageUploadError();
  }
  const etag = response.headers.get("etag");
  if (!etag) {
    throw new ImageUploadError();
  }
  return etag.replace(/"/g, "");
};

const build = ({
  context,
  dockerfile,
  projectId,
}: {
  context: string;
  dockerfile: string;
  projectId: string;
}): Promise<void> => {
  return new Promise((fulfill, reject) => {
    const command = childProcess.spawn("docker", [
      "buildx",
      "build",
      "-f",
      dockerfile,
      "--load",
      "--platform",
      "linux/amd64",
      "--pull",
      "--tag",
      `supermatic:${projectId}`,
      context,
    ]);
    command.stderr.on("data", (chunk) => {
      stderr.write(colors.stderr.dim(String(chunk)));
    });
    command.stdout.on("data", async (chunk) => {
      stdout.write(colors.stdout.dim(String(chunk)));
    });
    command.on("close", async () => {
      if (command.exitCode === 0) {
        fulfill();
      } else {
        reject(new DockerBuildError(command.exitCode));
      }
    });
  });
};

const upload = async ({
  buildId,
  config,
  projectId,
  uploadPartUrls,
}: {
  buildId: string;
  config: GlobalConfig;
  projectId: string;
  uploadPartUrls: string[];
}): Promise<number> => {
  const size = 50 * 1000 * 1000;
  const maxByteCount = uploadPartUrls.length * size;
  const array = new Uint8Array(size);
  let byteCount = 0;
  let offset = 0;
  let part = 0;
  const etags: string[] = [];
  const command = childProcess.spawn("docker", [
    "save",
    "--platform",
    "linux/amd64",
    `supermatic:${projectId}`,
  ]);
  const exited = new Promise<number | null>((fulfill) => command.on("close", fulfill));
  const gzip = createGzip();
  command.stderr.on("data", (chunk) => {
    stderr.write(colors.stderr.dim(String(chunk)));
  });
  command.stdout.pipe(gzip);
  for await (const chunk of gzip) {
    if (byteCount + offset + chunk.byteLength > maxByteCount) {
      endProgress();
      throw new ImageTooLargeError();
    }
    let chunkOffset = 0;
    while (chunkOffset < chunk.byteLength) {
      const max = Math.min(size - offset, chunk.byteLength - chunkOffset);
      array.set(chunk.subarray(chunkOffset, chunkOffset + max), offset);
      offset += max;
      chunkOffset += max;
      if (offset === size) {
        etags.push(await uploadPart(uploadPartUrls[part], array));
        byteCount += offset;
        offset = 0;
        part += 1;
        writeProgress(`${bytesToHuman(byteCount)} uploaded...`);
      }
    }
  }
  endProgress();
  const exitCode = await exited;
  if (exitCode !== 0) {
    throw new DockerBuildError(exitCode);
  }
  if (offset > 0) {
    etags.push(await uploadPart(uploadPartUrls[part], array.subarray(0, offset)));
    byteCount += offset;
  }
  await completeBuild(config, buildId, etags);
  return byteCount;
};

const createDeployment = async (
  config: GlobalConfig,
  {
    commandConcurrency,
    egressDisabled,
    imageId,
    imageName,
    machineType,
    projectId,
    sessionTimeout,
  }: {
    commandConcurrency?: number | null;
    egressDisabled?: boolean | null;
    imageId?: string;
    imageName?: string;
    machineType: string;
    projectId: string;
    sessionTimeout?: number | null;
  },
): Promise<{ id: string }> => {
  const response = await request({
    body: {
      command_concurrency: commandConcurrency ?? null,
      egress_disabled: egressDisabled ?? null,
      image_id: imageId,
      image_name: imageName,
      machine_type: machineType,
      project_id: projectId,
      session_timeout: sessionTimeout ?? null,
    },
    config,
    path: "deployment/create/1",
  });
  const result = z
    .object({ result: z.object({ id: z.string() }) })
    .safeParse(await response.json());
  if (!result.success) {
    throw new ResponseBodyError();
  }
  return {
    id: result.data.result.id,
  };
};

const waitForDeployment = async (
  config: GlobalConfig,
  id: string,
): Promise<"failed" | "started" | "stopped"> => {
  while (true) {
    const response = await request({
      body: { id },
      config,
      path: "deployment/get/1",
    });
    const result = z
      .object({
        result: z.object({
          id: z.string(),
          status: z.union([
            z.literal("failed"),
            z.literal("initialized"),
            z.literal("started"),
            z.literal("stopped"),
          ]),
        }),
      })
      .safeParse(await response.json());
    if (!result.success) {
      throw new ResponseBodyError();
    }
    if (result.data.result.status === "initialized") {
      await new Promise((fulfill) => setTimeout(fulfill, 5000));
    } else {
      return result.data.result.status;
    }
  }
};

export const deploy = async (
  config: GlobalConfig,
  options: {
    commandConcurrency?: number | null;
    egressDisabled?: boolean;
    machineType: string;
    projectId: string;
    sessionTimeout?: number | null;
  } & ({ build: { context: string; dockerfile: string } } | { imageName?: string }),
): Promise<void> => {
  let imageId: string | undefined = undefined;
  if ("build" in options) {
    if (await isDockerInstalled()) {
      await build({
        context: options.build.context,
        dockerfile: options.build.dockerfile,
        projectId: options.projectId,
      });
      const { id: buildId, uploadPartUrls } = await createBuild(config, options.projectId);
      const byteCount = await upload({
        buildId,
        config,
        projectId: options.projectId,
        uploadPartUrls,
      });
      console.log(`Upload finished (${bytesToHuman(byteCount)}).`);
      const timer = showTimer((seconds: number) => {
        return `Deploying image. ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} elapsed.`;
      });
      imageId = await waitForBuild(config, buildId);
      timer.abort();
      endProgress();
    } else {
      throw new DockerNotFoundError();
    }
  }
  const { id: deploymentId } = await createDeployment(config, { ...options, imageId });
  const timer = showTimer((seconds: number) => {
    return `Deploying configuration. ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} elapsed.`;
  });
  const status = await waitForDeployment(config, deploymentId);
  timer.abort();
  endProgress();
  if (status === "started") {
    console.log("Deploy finished.");
  } else {
    throw new DeploymentError();
  }
};
