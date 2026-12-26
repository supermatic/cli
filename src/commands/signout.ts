import { Command } from "commander";

import { signOut } from "../authentication.js";
import * as colors from "../colors.js";
import { readGlobalConfig } from "../config.js";

export const command = new Command("signout")
  .description(
    "Sign out from Supermatic. This removes and revokes any API key stored in ~/.supermatic.json.",
  )
  .action(async () => {
    const config = await readGlobalConfig();
    await signOut(config);
    console.log(colors.stdout.success("Successfully signed out."));
  });
