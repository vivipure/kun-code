# kun-code

A local AI coding agent powered by [pi-agent-core](https://github.com/mariozechner/pi-agent). It reads, edits, and runs code in your project — just like Claude Code, but built on an open framework with support for 15+ LLM providers.

## Features

- **File operations** — read, write, and surgically edit files
- **Shell execution** — run commands with automatic confirmation for dangerous operations
- **Code search** — grep across your codebase with optional file pattern filtering
- **Multi-model** — switch between any provider supported by `pi-ai` (Anthropic, OpenAI, Kimi, and more) via environment variable
- **Safety guardrails** — prompts before executing destructive commands (`rm -rf`, `git push`, `git reset --hard`, etc.)

## Project Structure

```
kun-code/
├── packages/
│   ├── core/       # Shared agent tools (read_file, write_file, edit_file, list_dir, run_shell, search_code)
│   └── cli/        # Terminal interface
```

## Getting Started

**Prerequisites:** Node.js 18+, pnpm

```bash
# Install dependencies
pnpm install

# Copy and configure environment
cp .env.example .env
# Set LLM_API_KEY and LLM_MODEL in .env
```

### Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `LLM_API_KEY` | ✅ | — | API key for your LLM provider |
| `LLM_MODEL` | — | `anthropic/claude-opus-4-6` | Model in `provider/model-id` format |

**Examples:**

```env
# Anthropic
LLM_API_KEY=sk-ant-...
LLM_MODEL=anthropic/claude-opus-4-6

# OpenAI
LLM_API_KEY=sk-...
LLM_MODEL=openai/gpt-4o

# Kimi
LLM_API_KEY=...
LLM_MODEL=kimi/k2p5
```

### Run

```bash
# Development (no build needed)
pnpm dev

# Production
pnpm build
pnpm --filter @kun-code/cli start
```

## Usage

```
kun-code agent ready (anthropic/claude-opus-4-6). Type your message (Ctrl+C to exit).

You: read src/index.ts and tell me what it does
Agent: [Running: read_file]
...

You: create a hello.ts file with console.log('hello')
Agent: [Running: write_file]
...

You: run npm run build
Agent: [Running: run_shell]
...

You: delete the dist folder
Agent: [Running: run_shell]
⚠️  Dangerous command detected: rm -rf dist
Confirm? (y/N):
```

## Available Tools

| Tool | Description |
|------|-------------|
| `read_file` | Read file contents |
| `write_file` | Create or overwrite a file |
| `edit_file` | Replace an exact string in a file (unique match required) |
| `list_dir` | List directory contents |
| `run_shell` | Execute shell commands (dangerous ones require confirmation) |
| `search_code` | Search for keywords with grep, supports file glob patterns |

## Roadmap

- [x] CLI — terminal interactive chat
- [ ] Web — browser-based UI
- [ ] Desktop — native app (Electron / Tauri)
- [ ] Context management — auto project scan, session history
- [ ] Slash commands — `/model`, `/clear`, `/help`

## License

MIT
