import { Command } from "commander";
import { dirname, resolve } from "node:path";

import { readGlobalConfig, readProjectConfig, resolveProjectFilename } from "../config.js";
import { deploy } from "../deploy.js";
import { MissingSettingError } from "../errors.js";
import { parseBoolean, parseInteger } from "../util.js";

export const command = new Command("deploy")
  .description("Deploy a project.")
  .option("-b, --build", "Build new image.")
  .option("-c, --context <path>", "Path to build context.")
  .option(
    "--egress-disabled <boolean>",
    "Whether egress network traffic is disabled.",
    parseBoolean,
  )
  .option(
    "--command-concurrency <count>",
    "The maximum number of concurrent commands allowed in a single session.",
    parseInteger,
  )
  .option("--dockerfile <path>", "Path to Dockerfile.")
  .option("-i, --image <name>", "Name of prebuilt image.")
  .option("-m, --machine-type <type>", "Machine type.")
  .option(
    "--session-timeout <seconds>",
    "The number of seconds to keep a session running after its last command.",
    parseInteger,
  )
  .action(
    async (
      {
        build,
        commandConcurrency,
        context,
        egressDisabled,
        dockerfile,
        image,
        machineType,
        sessionTimeout,
      }: {
        build?: boolean;
        commandConcurrency?: number;
        context?: string;
        egressDisabled?: boolean;
        dockerfile?: string;
        image?: string;
        machineType?: string;
        sessionTimeout?: number;
      },
      command,
    ) => {
      const globalConfig = await readGlobalConfig();
      const projectFilename = resolveProjectFilename(command.parent!.opts().file);
      const projectConfig = await readProjectConfig(
        command.parent!.opts().file,
        command.parent!.opts().project,
      );
      commandConcurrency = commandConcurrency ?? projectConfig.commandConcurrency;
      egressDisabled = egressDisabled ?? projectConfig.egressDisabled;
      machineType = machineType ?? projectConfig.machineType;
      sessionTimeout = sessionTimeout ?? projectConfig.sessionTimeout;
      if (!machineType) {
        throw new MissingSettingError("No machine type provided.");
      }
      if (build) {
        let buildContext = context;
        if (!buildContext && projectFilename && projectConfig.build?.context) {
          buildContext = resolve(dirname(projectFilename), projectConfig.build?.context);
        }
        if (!buildContext) {
          throw new MissingSettingError("No build context provided.");
        }
        buildContext = resolve(buildContext);
        let buildDockerfile = dockerfile;
        if (buildDockerfile) {
          buildDockerfile = resolve(buildDockerfile);
        } else {
          buildDockerfile = resolve(buildContext, projectConfig.build?.dockerfile ?? "Dockerfile");
        }
        await deploy(globalConfig, {
          build: {
            context: buildContext,
            dockerfile: buildDockerfile,
          },
          commandConcurrency,
          egressDisabled,
          machineType,
          projectId: projectConfig.id,
          sessionTimeout,
        });
      } else {
        await deploy(globalConfig, {
          commandConcurrency,
          egressDisabled,
          imageName: image ?? projectConfig.image,
          machineType,
          projectId: projectConfig.id,
          sessionTimeout,
        });
      }
    },
  );
