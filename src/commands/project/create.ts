import { Command } from "commander";
import fs from "node:fs/promises";
import { resolve } from "node:path";
import process from "node:process";

import * as colors from "../../colors.js";
import { readGlobalConfig } from "../../config.js";
import { RequestError } from "../../errors.js";
import { createProject } from "../../project.js";
import { Project } from "../../types.js";
import { prettify } from "../../util.js";

export const command = new Command("create")
  .description("Create a new project.")
  .option("-f, --file <path>", "Where to save the project file (./supermatic.json by default).")
  .argument("<name>")
  .action(async (name: string, { file }: { file?: string }) => {
    const filePath = resolve(file ?? "supermatic.json");
    const config = await readGlobalConfig();
    let project: Project | undefined;
    try {
      project = await createProject(config, name);
    } catch (error) {
      if (error instanceof RequestError && error.type === "project_name_taken") {
        process.exitCode = 1;
        console.error(colors.stderr.error("Project name isn't unique within your organization."));
        return;
      } else {
        throw error;
      }
    }
    console.log(colors.stdout.success(`Project with ID ${project.id} created.`));
    const content = prettify({
      id: project.id,
      image: "supermatic/debian:0.1-trixie",
      machine_type: "1x-shared-256mb",
      name,
    });
    try {
      await fs.writeFile(filePath, `${content}\n`, { flag: "wx" });
      console.log(colors.stdout.success(`Project file at ${filePath} created.`));
    } catch {
      console.log(
        colors.stdout.error(
          `Could not create project file at ${filePath}. Copy the following configuration to a suitable place:\n`,
        ),
      );
      console.log(content);
    }
  });
