import { Command } from "commander";
import process from "node:process";

import packageJson from "../../package.json" with { type: "json" };
import * as colors from "../colors.js";
import {
  APIKeyError,
  AuthenticationError,
  FileError,
  ImageTooLargeError,
  MissingSettingError,
  ProjectIDConflictError,
  ProjectIDError,
  RateLimitError,
} from "../errors.js";
import { command as deployCommand } from "./deploy.js";
import { command as execCommand } from "./exec.js";
import { command as projectCreateCommand } from "./project/create.js";
import { command as projectDeleteCommand } from "./project/delete.js";
import { command as projectListCommand } from "./project/list.js";
import { command as signinCommand } from "./signin.js";
import { command as signoutCommand } from "./signout.js";
import { command as whoamiCommand } from "./whoami.js";

const command = new Command();

command
  .description("The Supermatic command line interface.")
  .enablePositionalOptions()
  .name("supermatic")
  .option("-f, --file <path>", "Project file (supermatic.json).")
  .option("-p, --project <id>", "Project ID.")
  .version(packageJson.version, "--version", "Print the version.");

command.addCommand(deployCommand);

command.addCommand(execCommand);

const projectCommand = command.command("project").description("Manage projects.");

projectCommand.addCommand(projectCreateCommand);

projectCommand.addCommand(projectDeleteCommand);

projectCommand.addCommand(projectListCommand);

command.addCommand(signinCommand);

command.addCommand(signoutCommand);

command.addCommand(whoamiCommand);

export const run = async (argv?: readonly string[]) => {
  for (const stream of [process.stdout, process.stderr]) {
    stream.on("error", (error: NodeJS.ErrnoException) => {
      if (error.code === "EPIPE") {
        process.exit(141);
      }
      throw error;
    });
  }
  try {
    if (argv) {
      await command.parseAsync(argv, { from: "user" });
    } else {
      await command.parseAsync();
    }
  } catch (error) {
    if (error instanceof APIKeyError) {
      console.error(colors.stderr.error("Couldn't find API key. Run `supermatic signin`."));
    } else if (error instanceof AuthenticationError) {
      console.error(colors.stderr.error("Your API key isn't valid. Run `supermatic signin`."));
    } else if (error instanceof FileError) {
      console.error(colors.stderr.error(`Couldn't parse ${error.path}:`));
      console.error(error.message);
    } else if (error instanceof ImageTooLargeError) {
      console.error(colors.stderr.error("The image is too large."));
    } else if (error instanceof MissingSettingError) {
      console.error(colors.stderr.error(error.message));
    } else if (error instanceof ProjectIDConflictError) {
      console.error(
        colors.stderr.error("The provided project ID doesn't match the ID in the project file."),
      );
    } else if (error instanceof ProjectIDError) {
      console.error(colors.stderr.error("Couldn't find project ID."));
    } else if (error instanceof RateLimitError) {
      console.error(
        colors.stderr.error(
          "Your request was rate limited. Try again or contact us at support@supermatic.io to request a quota increase.",
        ),
      );
    } else {
      console.error(error);
    }
    process.exit(1);
  }
};
