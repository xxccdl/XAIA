# 🤖 XAIA (Advanced AI Coding Agent)

<p align="center">
  <img src="https://img.shields.io/badge/XAIA-v1.2.067-blue?style=for-the-badge&logo=ai" alt="XAIA Version">
  <img src="https://img.shields.io/badge/Node.js-%3E%3D18.0.0-green?style=for-the-badge&logo=node.js" alt="Node Version">
  <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20Linux%20%7C%20macOS-orange?style=for-the-badge" alt="Platform Support">
  <img src="https://img.shields.io/badge/License-MIT-red?style=for-the-badge" alt="License">
</p>

---

## 📝 项目简介

**XAIA** 是一款为开发者量身打造的**下一代 AI 编程智能助手**。它不仅仅是一个简单的聊天机器人，而是一个深度集成到您的开发工作流中的智能代理。通过强大的核心引擎（Core Engine）和多模态协作系统，XAIA 能够自主理解需求、分析代码、执行系统指令并完成复杂的编程任务。

> **"XAIA，让编码回归创意，让重复归于智能。"**

---

## 🚀 核心特性

### 🧠 深度智能感知
- **高级推理能力**：内置复杂的逻辑处理流程，能够处理多步骤、跨文件的编程任务。
- **动态上下文管理**：采用 `ContextCompressor` 技术，智能压缩长对话，确保 AI 始终掌握关键信息。
- **自动纠错与重试**：针对执行失败的操作提供 3 次自动重试机制（带指数退避），极大提升任务成功率。

### 交互式体验
- **现代化终端 UI**：基于 `Blessed` 开发的高级 TUI，支持实时输出流、动态进度条和交互式输入。
- **斜杠命令（Slash Commands）**：提供 `/help`、`/trust`、`/todos` 等快捷指令，像操作编辑器一样操作 AI。
- **工作流追踪**：内置 `WorkflowTracker`，实时显示 AI 的思考状态、已完成任务和待办事项。

### 🛠️ 全能工具箱 (Multi-Module)
- **Code 模块**：支持单文件/批量创建、编辑及精确的代码差异对比（Diff）。
- **Shell 模块**：安全执行系统命令，支持后台进程管理（`/ps`, `/kill`）。
- **Web 模块**：集成 Playwright，支持联网搜索最新技术文档并提取关键内容。
- **Git 集成**：原生支持 `git status`, `git log`, `git diff` 等常用版本控制操作。

### 🔒 安全第一 (Trust Mode)
- **危险指令识别**：自动检测 `rm -rf`, `chmod` 等高危命令。
- **信任模式切换**：通过 `/trust on/off` 精确控制 AI 的执行权限，确保系统安全。

---

## 🏗️ 架构概览

XAIA 采用模块化解耦设计，确保系统的高可扩展性和稳定性：

```mermaid
graph TD
    UI[Terminal UI / Setup Wizard] <--> Core[Core Engine]
    Core <--> Agent[AI Agent / Action Parser]
    Core <--> Modules[Modules: Code, Shell, Web, Tool]
    Core <--> Tracker[Workflow & Todo Tracker]
    Agent <--> Context[Context & Token Manager]
    Modules <--> System[OS / Git / File System]
```

---

## 🛠️ 技术栈

| 类别 | 技术 |
| :--- | :--- |
| **核心语言** | [TypeScript](https://www.typescriptlang.org/) |
| **运行时** | [Node.js](https://nodejs.org/) v18+ |
| **AI 模型** | OpenAI / Claude API (兼容主流模型) / deepseek(v3.2-thinking or v3.2)|
| **终端 UI** | Blessed, Chalk, Figlet |
| **自动化** | Playwright (Web), Execa (Shell), Simple-Git |
| **构建工具** | TSC, npm |

---

## 📥 快速开始

### 1. 环境准备
确保您的系统中已安装 **Node.js 18.0.0** 或更高版本。

### 2. 下载与安装
```bash
# 克隆仓库
git clone https://gitee.com/xxccdl/xaia.git
cd xaia

# 执行一键安装脚本
# Windows:
./install.bat
# Linux/macOS:
chmod +x install.sh && ./install.sh
```

### 3. 初始化配置
首次运行，XAIA 会引导您配置 API 密钥和模型设置：
```bash
xaia setup
```

### 4. 开启智能之旅
```bash
# 启动交互模式
xaia start

# 快速执行单条指令
xaia run "帮我写一个高效的快排函数并保存到 quicksort.ts"
```

---

## 💡 常用指令

| 指令 | 说明 |
| :--- | :--- |
| `/help` | 显示完整的命令帮助列表 |
| `/trust on` | 开启信任模式，允许 AI 执行所有命令（谨慎使用） |
| `/todos` | 查看当前任务的待办清单及其完成状态 |
| `/ps` | 查看 AI 在后台运行的进程 |
| `/model` | 查看当前配置的 AI 模型信息 |
| `/clear` | 清空终端输出，保持界面整洁 |
| `/plugin`|支持supabase1|
---

## 🤝 贡献与反馈

如果您在使用过程中发现任何问题或有更好的建议，欢迎通过以下方式参与：

1. **提交 Issue**：描述您遇到的 Bug 或提出的 Feature Request。
2. **Pull Request**：欢迎提交代码改进，请确保遵循现有的代码风格。
3. **Star 支持**：如果您觉得 XAIA 对您有帮助，请给项目点个 Star！
4. **email**开发者邮箱:6541171@qq.com or xxccdlsy@gmail.com
---

## 📄 许可证

本项目遵循 **MIT License**。详情请参阅 [MIT](LICENSE) 文件。

---

<p align="right">
  项目作者：<b>xxccdl</b> <br>
  发布日期：2026年1月14日cn
</p>
