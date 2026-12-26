import { Command } from "commander";
import { Readable } from "node:stream";
import { execute } from "supermatic";

import * as colors from "../colors.js";
import { readGlobalConfig, readProjectConfig } from "../config.js";
import { parseInteger } from "../util.js";

export const command = new Command("exec")
  .description("Execute a command in a session.")
  .option("-d, --detached", "Execute in detached mode.")
  .option("-s, --session <id>", "Session ID.")
  .option("-t, --timeout <seconds>", "Command timeout.", parseInteger)
  .option("-v, --verbose", "Verbose.")
  .argument("<argv...>")
  .passThroughOptions()
  .action(
    async (
      argv: string[],
      {
        detached,
        session,
        timeout,
        verbose,
      }: {
        detached?: boolean;
        session?: string;
        timeout?: number;
        verbose?: boolean;
      },
    ) => {
      const globalConfig = await readGlobalConfig();
      const projectConfig = await readProjectConfig(
        command.parent!.opts().file,
        command.parent!.opts().project,
      );
      const options = {
        apiKey: globalConfig.apiKey,
        baseUrl: globalConfig.websocketBaseURL,
        commandTimeout: timeout,
        projectId: projectConfig.id,
        sessionId: session,
        stdin: Readable.toWeb(process.stdin),
      };
      if (detached) {
        const { result, sessionId } = await execute(argv, { ...options, detached: true });
        console.log(sessionId);
        await result;
      } else {
        const { result, sessionId, stderr, stdout } = await execute(argv, options);
        if (verbose) {
          console.error(colors.stderr.dim(`Session ID: ${sessionId}`));
        }
        await Promise.all([
          (async () => {
            for await (const chunk of stderr.content) {
              process.stderr.write(chunk);
            }
          })(),
          (async () => {
            for await (const chunk of stdout.content) {
              process.stdout.write(chunk);
            }
          })(),
        ]);
        const { code } = await result;
        process.exitCode = code;
      }
      await Promise.all([
        new Promise<void>((resolve) => process.stderr.write("", () => resolve())),
        new Promise<void>((resolve) => process.stdout.write("", () => resolve())),
      ]);
      process.exit();
    },
  );
