import process from "node:process";
import { styleText } from "node:util";

const createColors = (stream: NodeJS.WriteStream) => ({
  dim: (text: string): string => styleText("dim", text, { stream }),
  error: (text: string): string => styleText("redBright", text, { stream }),
  success: (text: string): string => styleText("greenBright", text, { stream }),
});

export const stderr = createColors(process.stderr);

export const stdout = createColors(process.stdout);
