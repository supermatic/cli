import { Command } from "commander";
import process from "node:process";
import readline from "node:readline/promises";
import { Writable } from "node:stream";

import { signIn } from "../authentication.js";
import * as colors from "../colors.js";
import { validateAPIKey } from "../util.js";

export const command = new Command("signin")
  .description(
    "Sign in to Supermatic. This stores an API key in ~/.supermatic.json, which is used by the CLI for authentication.",
  )
  .action(async () => {
    console.log("Go to https://console.supermatic.io/api-keys to generate a new API key.\n");
    let shown: number | undefined;
    const output = new Writable({
      write: (chunk, _encoding, callback) => {
        if (shown === undefined) {
          process.stdout.write(chunk);
        } else {
          const length = rl.line.length;
          process.stdout.write(
            length > shown ? "*".repeat(length - shown) : "\b \b".repeat(shown - length),
          );
          shown = length;
        }
        callback();
      },
    });
    const rl = readline.createInterface({
      input: process.stdin,
      output,
      terminal: process.stdin.isTTY,
    });
    const question = rl.question("Enter API key: ");
    shown = 0;
    const apiKey = (await question).trim();
    rl.close();
    process.stdout.write("\n");
    if (!validateAPIKey(apiKey)) {
      console.error(
        colors.stderr.error(
          "The API key has an invalid format. Make sure to copy only the key and nothing else.",
        ),
      );
      process.exitCode = 1;
      return;
    }
    await signIn(apiKey);
    console.log(colors.stdout.success("Successfully signed in."));
  });
