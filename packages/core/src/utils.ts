import * as readline from "readline";
import { stdin, stdout } from "process";

export function confirmDangerousCommand(command: string): Promise<boolean> {
  const rl = readline.createInterface({
    input: stdin,
    output: stdout,
  });

  return new Promise((resolve) => {
    rl.question(
      `⚠️  Dangerous command detected: "${command}"\nDo you want to proceed? (y/N): `,
      (answer) => {
        rl.close();
        resolve(answer.trim().toLowerCase() === "y");
      }
    );
  });
}

export function getWorkingDirectory(): string {
  return process.cwd();
}

export function sanitizePath(inputPath: string): string {
  // Prevent directory traversal attacks
  return inputPath.replace(/\.\./g, "").replace(/\/+/g, "/");
}
