# kun-code 项目提案

## 背景与现状

### 现有代码
- **[src/index.ts](src/index.ts)**: 60 行，一个基础的 CLI 对话循环
  - 使用 `@mariozechner/pi-agent-core` Agent 框架
  - 使用 `@mariozechner/pi-ai` 支持多 LLM 提供商（15+）
  - 当前能力：纯文本对话，无任何文件系统或代码执行工具
  - 当前模型：Kimi `kimi-coding/k2p5`

### 核心问题
kun-code 现在只是一个"会说话的 AI"，不是真正的代码 Agent。它无法读取文件、运行代码、修改项目——缺少工具层。

---

## 项目愿景

把 kun-code 打造成一个**本地运行的 AI 编程助手**，可以：
- 理解并操作本地代码库
- 执行 shell 命令运行测试/构建
- 自主完成"读代码 → 理解 → 修改 → 验证"的完整循环

目标对标：Claude Code CLI 的核心体验，但基于 pi-agent 框架自主构建。

---

## 功能规划（3 个阶段）

### Phase 1：工具层（核心能力）
让 Agent 能够与文件系统和 shell 交互：

| 工具 | 功能 |
|------|------|
| `read_file` | 读取指定路径的文件内容 |
| `write_file` | 创建或覆写文件 |
| `list_dir` | 列出目录结构 |
| `run_shell` | 执行 shell 命令并返回输出（危险命令需确认） |
| `search_code` | 在代码库中搜索关键词（grep） |

技术实现：`pi-agent-core` 已支持 tool use，需要在 Agent 初始化时传入工具定义。

### Phase 2：上下文管理
- **项目感知**：启动时自动扫描当前目录，生成代码库摘要注入 systemPrompt
- **会话记忆**：保存对话历史到 `~/.kun-code/history.json`
- **大文件处理**：超长文件自动截断 + 提示

### Phase 3：CLI 体验优化
- 彩色输出（picocolors）
- 命令历史（readline history）
- `/help`、`/clear`、`/model` 等斜杠命令
- `--dir <path>` 参数指定工作目录

---

## 用户确认（已回答）

| 问题 | 用户选择 |
|------|----------|
| Phase 1 工具 | ✅ **全部 5 个一起**（read_file, write_file, list_dir, run_shell, search_code） |
| Shell 安全 | ✅ **危险命令需要确认**（rm, git push, git reset 等需用户确认） |
| 模型策略 | ✅ **支持多模型切换**（代码兼容多 provider，动态切换） |

---

## 关键技术决策

1. **工具安全边界**：`run_shell` 危险命令列表：`rm`, `git push`, `git reset --hard`, `git clean -f`, `rm -rf`
2. **多模型支持**：代码兼容 pi-ai 支持的 15+ 提供商，通过环境变量切换
3. **工具框架**：使用 `pi-agent-core` 内置的 tool 注册机制，无需额外依赖

---

## 需要修改的文件

| 文件 | 修改内容 |
|------|----------|
| **[src/index.ts](src/index.ts)** | 主入口，添加工具注册、模型切换逻辑、项目初始化 |
| **新建 `src/tools.ts`** | 5 个工具实现 + 危险命令检测 |
| **新建 `src/types.ts`** | 工具参数类型定义 |
| **新建 `src/utils.ts`** | 工具执行工具函数（安全确认提示） |
| **[package.json](package.json)** | 添加 `picocolors` 依赖 |

---

## 验证方式

Phase 1 完成后测试：
1. `npm run dev` 启动
2. 输入："读取 src/index.ts 并告诉我它做了什么" → Agent 调用 `read_file` 分析
3. 输入："创建 hello.ts 文件，内容 console.log('hello')" → 创建成功
4. 输入："列出当前目录结构" → 返回目录树
5. 输入："搜索代码中的 'Agent' 关键词" → 返回匹配结果
6. 输入："运行 npm run build" → 执行并返回结果
7. 输入："删除 dist 文件夹" → 提示危险命令需确认

---

## 实施计划

| 步骤 | 内容 | 预计文件 |
|------|------|----------|
| 1 | 创建工具层（tools.ts + types.ts） | 新建 2 个 |
| 2 | 安全确认工具（utils.ts） | 新建 1 个 |
| 3 | 重构 index.ts 集成工具 | 修改 1 个 |
| 4 | 添加 CLI 着色和体验优化 | 修改 2 个 |

总工作量：5 个文件，Phase 1 完整功能落地。
