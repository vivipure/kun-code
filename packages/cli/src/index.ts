import "dotenv/config";
import { Agent } from "@mariozechner/pi-agent-core";
import { getModel } from "@mariozechner/pi-ai";
import * as readline from "readline";
import { allTools } from "@kun-code/core";

const LLM_API_KEY = process.env.LLM_API_KEY;
const LLM_MODEL = process.env.LLM_MODEL || "anthropic/claude-opus-4-6";

if (!LLM_API_KEY) {
  console.error("Error: LLM_API_KEY not set in .env");
  process.exit(1);
}

// Parse provider/model from LLM_MODEL (format: "provider/model-id")
const [provider, ...modelParts] = LLM_MODEL.split("/");
const modelId = modelParts.join("/");
if (!provider || !modelId) {
  console.error("Error: LLM_MODEL format should be 'provider/model-id'");
  process.exit(1);
}

const agent = new Agent({
  initialState: {
    systemPrompt:
      "You are kun code, a helpful code agent. Help users write, debug, and understand code. " +
      "You have access to tools: read_file, write_file, list_dir, run_shell, search_code. " +
      "Use them proactively to help the user. Current working directory: " + process.cwd(),
    model: getModel(provider as any, modelId as any),
    tools: allTools,
  },
  getApiKey: () => LLM_API_KEY,
});

agent.subscribe((event) => {
  if (event.type === "message_update" && event.assistantMessageEvent.type === "text_delta") {
    process.stdout.write(event.assistantMessageEvent.delta);
  }
  if (event.type === "agent_end") {
    process.stdout.write("\n");
  }
  if (event.type === "tool_execution_start") {
    process.stdout.write(`\n[Running: ${event.toolName}]\n`);
  }
  if (event.type === "tool_execution_end") {
    if (event.isError) {
      process.stdout.write(`[Error in ${event.toolName}]\n`);
    }
  }
});

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function promptUser(query: string): Promise<string> {
  return new Promise((resolve) => rl.question(query, resolve));
}

async function main() {
  console.log(`kun-code agent ready (${LLM_MODEL}). Type your message (Ctrl+C to exit).\n`);

  while (true) {
    const input = await promptUser("You: ");
    if (!input.trim()) continue;

    process.stdout.write("Agent: ");
    await agent.prompt(input);
  }
}

main().catch(console.error);
