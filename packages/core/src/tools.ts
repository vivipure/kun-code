import { readFile, writeFile, readdir } from "fs/promises";
import { exec } from "child_process";
import { promisify } from "util";
import { resolve, relative } from "path";
import { Type } from "@sinclair/typebox";
import type { AgentTool } from "@mariozechner/pi-agent-core";
import { confirmDangerousCommand } from "./utils.js";

const execAsync = promisify(exec);

// Dangerous commands that require user confirmation
const DANGEROUS_PATTERNS = [
  /^rm\s+-rf/i,
  /^rm\s+.*\*/,
  /^git\s+push/i,
  /^git\s+reset\s+--hard/i,
  /^git\s+clean\s+-f/i,
];

function isDangerousCommand(command: string): boolean {
  const trimmed = command.trim();
  return DANGEROUS_PATTERNS.some((pattern) => pattern.test(trimmed));
}

// Schema definitions
const ReadFileSchema = Type.Object({ path: Type.String({ description: "Path to the file to read" }) });
const WriteFileSchema = Type.Object({
  path: Type.String({ description: "Path to the file to write" }),
  content: Type.String({ description: "Content to write to the file" }),
});
const ListDirSchema = Type.Object({ path: Type.String({ description: "Path to the directory to list" }) });
const RunShellSchema = Type.Object({
  command: Type.String({ description: "The shell command to execute" }),
  cwd: Type.Optional(Type.String({ description: "Working directory for the command" })),
});
const SearchCodeSchema = Type.Object({
  keyword: Type.String({ description: "The keyword to search for" }),
  path: Type.Optional(Type.String({ description: "Directory to search in (default: current directory)" })),
  glob: Type.Optional(Type.String({ description: "File pattern to match, e.g. '*.ts'" })),
});
const EditFileSchema = Type.Object({
  path: Type.String({ description: "Path to the file to edit" }),
  old_string: Type.String({ description: "The exact text to search for (must match exactly)" }),
  new_string: Type.String({ description: "The replacement text" }),
});

export const readFileTool: AgentTool<typeof ReadFileSchema> = {
  name: "read_file",
  label: "Read File",
  description: "Read the contents of a file at the specified path",
  parameters: ReadFileSchema,
  execute: async (_id, params) => {
    const filePath = resolve(params.path);
    const content = await readFile(filePath, "utf-8");
    return {
      content: [{ type: "text", text: content }],
      details: { path: filePath },
    };
  },
};

export const writeFileTool: AgentTool<typeof WriteFileSchema> = {
  name: "write_file",
  label: "Write File",
  description: "Write content to a file at the specified path (creates or overwrites)",
  parameters: WriteFileSchema,
  execute: async (_id, params) => {
    const filePath = resolve(params.path);
    await writeFile(filePath, params.content, "utf-8");
    return {
      content: [{ type: "text", text: `File written successfully: ${filePath}` }],
      details: { path: filePath },
    };
  },
};

export const listDirTool: AgentTool<typeof ListDirSchema> = {
  name: "list_dir",
  label: "List Directory",
  description: "List the contents of a directory",
  parameters: ListDirSchema,
  execute: async (_id, params) => {
    const dirPath = resolve(params.path);
    const entries = await readdir(dirPath, { withFileTypes: true });
    const lines = entries.map((entry) => {
      const icon = entry.isDirectory() ? "📁" : "📄";
      return `${icon} ${entry.name}`;
    });
    const output = lines.join("\n") || "(empty directory)";
    return {
      content: [{ type: "text", text: output }],
      details: { path: dirPath, count: entries.length },
    };
  },
};

export const runShellTool: AgentTool<typeof RunShellSchema> = {
  name: "run_shell",
  label: "Run Shell Command",
  description:
    "Execute a shell command and return the output. Dangerous commands require user confirmation.",
  parameters: RunShellSchema,
  execute: async (_id, params) => {
    if (isDangerousCommand(params.command)) {
      const confirmed = await confirmDangerousCommand(params.command);
      if (!confirmed) {
        return {
          content: [{ type: "text", text: "Command cancelled by user." }],
          details: { cancelled: true },
        };
      }
    }

    const cwd = params.cwd ? resolve(params.cwd) : process.cwd();
    try {
      const { stdout, stderr } = await execAsync(params.command, { cwd });
      const output = stdout || stderr || "(no output)";
      return {
        content: [{ type: "text", text: output }],
        details: { command: params.command, exitCode: 0 },
      };
    } catch (error) {
      const execError = error as { stdout?: string; stderr?: string; message: string };
      const output = execError.stdout || execError.stderr || execError.message;
      throw new Error(`Command failed: ${output}`);
    }
  },
};

export const searchCodeTool: AgentTool<typeof SearchCodeSchema> = {
  name: "search_code",
  label: "Search Code",
  description: "Search for a keyword in the codebase using grep",
  parameters: SearchCodeSchema,
  execute: async (_id, params) => {
    const searchPath = params.path ? resolve(params.path) : process.cwd();
    const glob = params.glob || "*";
    const safeKeyword = params.keyword.replace(/"/g, '\\"');
    const command = `grep -r -n --include="${glob}" "${safeKeyword}" "${searchPath}" 2>/dev/null || true`;

    const { stdout } = await execAsync(command);

    if (!stdout.trim()) {
      return {
        content: [{ type: "text", text: "No matches found." }],
        details: { matches: 0 },
      };
    }

    const lines = stdout.trim().split("\n").slice(0, 50);
    const formatted = lines.map((line) => {
      const parts = line.split(":");
      const filePath = parts[0];
      const lineNum = parts[1];
      const content = parts.slice(2).join(":");
      const relPath = relative(process.cwd(), filePath);
      return `${relPath}:${lineNum}: ${content}`;
    });

    return {
      content: [{ type: "text", text: formatted.join("\n") }],
      details: { matches: lines.length },
    };
  },
};

export const editFileTool: AgentTool<typeof EditFileSchema> = {
  name: "edit_file",
  label: "Edit File",
  description:
    "Make a targeted edit to a file by replacing old_string with new_string. The old_string must match exactly (including whitespace and indentation).",
  parameters: EditFileSchema,
  execute: async (_id, params) => {
    const filePath = resolve(params.path);
    const content = await readFile(filePath, "utf-8");

    // Count occurrences
    const occurrences = content.split(params.old_string).length - 1;

    if (occurrences === 0) {
      throw new Error(
        `Could not find the text to replace in ${params.path}. ` +
          `The old_string must match exactly (including indentation). ` +
          `Consider using read_file first to see the exact content.`
      );
    }

    if (occurrences > 1) {
      throw new Error(
        `Found ${occurrences} occurrences of the text in ${params.path}. ` +
          `This tool requires a unique match. Please make the old_string more specific.`
      );
    }

    const newContent = content.replace(params.old_string, params.new_string);
    await writeFile(filePath, newContent, "utf-8");

    return {
      content: [{ type: "text", text: `File edited successfully: ${filePath}` }],
      details: { path: filePath, replaced: true },
    };
  },
};

export const allTools: AgentTool<any>[] = [
  readFileTool,
  writeFileTool,
  listDirTool,
  runShellTool,
  searchCodeTool,
  editFileTool,
];
