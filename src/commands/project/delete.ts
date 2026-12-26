import { Command } from "commander";
import process from "node:process";

import * as colors from "../../colors.js";
import { readGlobalConfig } from "../../config.js";
import { deleteProject } from "../../project.js";

export const command = new Command("delete")
  .description("Delete a project.")
  .argument("<id>")
  .action(async (id: string) => {
    const config = await readGlobalConfig();
    if (await deleteProject(config, id)) {
      console.log(colors.stdout.success("Project deleted."));
    } else {
      console.error(colors.stderr.error("Couldn't find project."));
      process.exitCode = 1;
    }
  });
