import { Command } from "commander";

import { readGlobalConfig } from "../../config.js";
import { listProjects } from "../../project.js";

export const command = new Command("list").description("List projects.").action(async () => {
  const config = await readGlobalConfig();
  const projects = await listProjects(config);
  if (projects.length > 0) {
    for (const project of projects) {
      console.log(`${project.name}:`);
      console.log(`  ID: ${project.id}`);
      console.log(`  Organization: ${project.organization.name}`);
    }
  } else {
    console.log("No projects.");
  }
});
