import { Command } from "commander";

import { identify } from "../authentication.js";
import { readGlobalConfig } from "../config.js";

export const command = new Command("whoami")
  .description("Identify the current authenticated user or project.")
  .action(async () => {
    const config = await readGlobalConfig();
    const result = await identify(config);
    if ("project" in result) {
      console.log(`Project:\n  Name: ${result.project.name}`);
    } else {
      console.log(`User:\n  Email: ${result.user.email}\n  Name: ${result.user.name}`);
    }
  });
