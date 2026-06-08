# OpenClaw 产品文档

## 一、产品定位

### 1.1 一句话定义

**OpenClaw 是一个运行在用户自有设备上的个人 AI 助手网关**——一个单一控制平面将 20+ 消息渠道连接到 AI 代理，让用户在已有的通讯工具（WhatsApp、Telegram、Slack、Discord、Signal、iMessage 等）中直接与 AI 对话、执行任务。

### 1.2 核心价值主张

| 维度 | 传统 AI 助手 | OpenClaw |
|------|-------------|----------|
| 部署模型 | 云端托管 | **本地优先**，运行在用户设备上 |
| 交互界面 | 单一 Web 界面 | **全渠道**——用户已有的 IM 工具 |
| 模型锁定 | 绑定单一模型商 | **30+ 提供商**，动态切换+自动故障转移 |
| 扩展性 | 封闭 API | **开源插件系统**——渠道、工具、技能均可扩展 |
| 隐私控制 | 数据在第三方 | **零数据外泄**——会话、配置、凭据全部本地存储 |
| 代理能力 | 仅对话 | **真正执行任务**——代码、文件、浏览器、定时任务 |

### 1.3 产品愿景

> "一个在你的设备上运行、在你的渠道中回应、按你的规则运作的 AI。"

OpenClaw 不是又一个 chatbot——它是个人 AI 基础设施。目标是让每个用户拥有一个**始终在线、本地运行、支持多渠道、可执行真实任务**的私人 AI 助手。

---

## 二、目标用户与场景

### 2.1 用户画像

| 画像 | 描述 | 核心需求 |
|------|------|---------|
| **技术个人用户** | 开发者/工程师，希望 AI 助手能真正操作电脑 | 代码执行、文件操作、跨渠道通知 |
| **隐私敏感用户** | 不愿将对话数据交给第三方的个人/企业 | 本地部署、零云端依赖 |
| **多平台用户** | 日常使用多个 IM 工具的人 | 统一入口、跨渠道会话延续 |
| **自动化爱好者** | 需要 AI 执行定时任务、监控、通知的用户 | Cron 调度、Webhook、多代理编排 |
| **小团队** | 需要共享 AI 助手但不想付 SaaS 费用的团队 | 自托管、多代理路由、渠道隔离 |

### 2.2 典型使用场景

**场景 1：全渠道个人助手**
> 用户在 WhatsApp 上问 AI 查天气，在 Telegram 上让 AI 总结邮件，在 Slack 上让 AI 写代码——所有对话由同一个本地网关处理。

**场景 2：开发助手**
> 开发者通过 TUI 或 Discord 与 AI 代理交互，AI 可以读写文件、执行命令、浏览网页、运行测试。

**场景 3：定时自动化**
> 用户配置 Cron 任务，AI 每天早晨检查邮件并通过 Telegram 发送摘要。

**场景 4：多代理路由**
> 一个 Discord 服务器中，不同频道/角色的消息路由到不同的 AI 代理——客服频道用限制工具的代理，开发频道用全功能代理。

---

## 三、产品架构

### 3.1 系统架构图

```
┌────────────────────────────────────────────────────────────────┐
│                      用户交互层                                  │
│  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌───────────┐ │
│  │macOS │ │ iOS  │ │Android│ │ TUI  │ │ CLI  │ │ Control UI│ │
│  │菜单栏│ │ App  │ │ App  │ │终端UI│ │命令行│ │  Web 面板 │ │
│  └──┬───┘ └──┬───┘ └──┬───┘ └──┬───┘ └──┬───┘ └─────┬─────┘ │
│     └────────┴────────┴────────┴────────┴───────────┘         │
│                            │ WebSocket                         │
├────────────────────────────┼───────────────────────────────────┤
│                     Gateway 控制平面                             │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐       │
│  │ 认证 +   │  │ 会话管理  │  │ 路由引擎  │  │  配置    │       │
│  │ 安全审计  │  │ + 持久化  │  │ + 绑定   │  │  系统    │       │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘       │
├────────────────────────────────────────────────────────────────┤
│                     渠道适配层                                   │
│  ┌────┐┌────┐┌─────┐┌───────┐┌────┐┌───────┐┌──────┐┌─────┐ │
│  │ TG ││ WA ││ Disc ││Signal ││Slack││iMsg   ││Matrix││ ... │ │
│  └────┘└────┘└─────┘└───────┘└────┘└───────┘└──────┘└─────┘ │
├────────────────────────────────────────────────────────────────┤
│                    代理执行引擎                                   │
│  ┌───────────┐  ┌───────────┐  ┌──────────┐  ┌────────────┐  │
│  │ Pi Agent  │  │ 工具系统   │  │ 技能系统  │  │ 子代理     │  │
│  │ 嵌入运行时 │  │ (8层管道)  │  │ (50+技能) │  │ 编排/调度  │  │
│  └───────────┘  └───────────┘  └──────────┘  └────────────┘  │
├────────────────────────────────────────────────────────────────┤
│                    模型提供层                                    │
│  ┌─────────┐┌──────┐┌──────┐┌──────┐┌──────┐┌───────┐       │
│  │Anthropic││OpenAI││Gemini││Ollama││Qwen  ││30+其他│       │
│  └─────────┘└──────┘└──────┘└──────┘└──────┘└───────┘       │
└────────────────────────────────────────────────────────────────┘
```

### 3.2 核心子系统

| 子系统 | 职责 | 关键能力 |
|--------|------|---------|
| **Gateway** | WebSocket 控制平面 | 三阶段握手认证、心跳检测、事件序列号追踪 |
| **路由引擎** | 消息→代理映射 | 7 层优先级匹配、多级缓存、O(1) 查找 |
| **代理运行时** | LLM 嵌入执行 | 模型故障转移、上下文窗口管理、会话压缩 |
| **工具系统** | 代理能力管理 | 8 层组合式策略管道、深度递减能力收缩 |
| **渠道系统** | IM 平台适配 | Plugin+Dock 双层抽象、热加载 |
| **插件系统** | 可扩展性 | 10 类扩展点、运行时注册、错误隔离 |
| **配置系统** | 层化配置管理 | JSON5、环境变量替换、合并补丁、遗留迁移 |
| **安全系统** | 纵深安全 | 70+ 自动审计项、DM 配对、沙箱隔离 |

---

## 四、功能矩阵

### 4.1 消息渠道（22 个）

| 渠道 | 类型 | DM | 群聊 | 媒体 | 线程 | 状态 |
|------|------|:--:|:---:|:---:|:---:|------|
| WhatsApp | 核心 | ✅ | ✅ | ✅ | ❌ | 稳定 |
| Telegram | 核心 | ✅ | ✅ | ✅ | ✅ | 稳定 |
| Discord | 核心 | ✅ | ✅ | ✅ | ✅ | 稳定 |
| Slack | 核心 | ✅ | ✅ | ✅ | ✅ | 稳定 |
| Signal | 核心 | ✅ | ✅ | ✅ | ❌ | 稳定 |
| iMessage | 核心 | ✅ | ✅ | ✅ | ❌ | 稳定 (macOS) |
| Google Chat | 核心 | ✅ | ✅ | ❌ | ❌ | 稳定 |
| LINE | 核心 | ✅ | ✅ | ✅ | ❌ | 稳定 |
| IRC | 核心 | ✅ | ✅ | ❌ | ❌ | 稳定 |
| BlueBubbles | 扩展 | ✅ | ✅ | ✅ | ❌ | 推荐 (iMsg) |
| Matrix | 扩展 | ✅ | ✅ | ✅ | ❌ | 稳定 |
| MS Teams | 扩展 | ✅ | ✅ | ❌ | ✅ | 稳定 |
| Feishu/飞书 | 扩展 | ✅ | ✅ | ✅ | ❌ | 稳定 |
| Mattermost | 扩展 | ✅ | ✅ | ❌ | ✅ | 稳定 |
| Nextcloud Talk | 扩展 | ✅ | ✅ | ❌ | ❌ | 新 |
| Nostr | 扩展 | ✅ | ❌ | ❌ | ❌ | 新 |
| Synology Chat | 扩展 | ✅ | ✅ | ❌ | ❌ | 新 |
| Tlon | 扩展 | ✅ | ✅ | ❌ | ❌ | 新 |
| Twitch | 扩展 | ❌ | ✅ | ❌ | ❌ | 新 |
| Zalo | 扩展 | ✅ | ✅ | ✅ | ❌ | 新 |
| Zalo Personal | 扩展 | ✅ | ✅ | ✅ | ❌ | 新 |
| WebChat | 内建 | ✅ | ❌ | ✅ | ❌ | 稳定 |

### 4.2 AI 代理工具

| 工具组 | 包含工具 | 说明 |
|--------|---------|------|
| 文件系统 | read, write, edit, apply_patch | 代理可读写项目文件 |
| 运行时 | exec, process | 执行命令、管理进程 |
| 网络 | web_search, web_fetch | 搜索+抓取网页内容 |
| 浏览器 | browser | Playwright 驱动的浏览器自动化 |
| 会话 | sessions_list, sessions_send, sessions_spawn | 跨会话通信、子代理 |
| 消息 | message | 向任意渠道发送消息 |
| 记忆 | memory_search, memory_get | 语义搜索长期记忆 |
| 自动化 | cron, gateway | 定时任务、网关控制 |
| 媒体 | image, tts | 图像理解、语音合成 |
| 画布 | canvas | 实时可视化工作区 |
| 节点 | nodes | 跨设备操作（相机、录屏等） |

### 4.3 捆绑技能（50+）

| 类别 | 技能 |
|------|------|
| **生产力** | Notion、Obsidian、Bear Notes、Apple Notes、Apple Reminders、Trello、Things |
| **开发** | GitHub Issues、Coding Agent、Skill Creator |
| **通讯** | Slack、Discord、iMessage、Himalaya (email) |
| **媒体** | Video Frames、CamSnap、GifGrep、Spotify、SongSee |
| **AI/ML** | OpenAI Image Gen、OpenAI Whisper、Gemini |
| **系统** | 1Password、Canvas、Tmux、Healthcheck |
| **语音** | Voice Call、Sherpa ONNX TTS |

### 4.4 模型提供商（30+）

| 分类 | 提供商 |
|------|--------|
| **国际主流** | Anthropic (Claude)、OpenAI (GPT)、Google (Gemini)、Mistral、Meta (Llama) |
| **聚合平台** | OpenRouter、Together AI、Chutes、Venice |
| **企业云** | AWS Bedrock、Azure OpenAI、GitHub Copilot |
| **中国区** | Qwen (通义)、Volcengine (豆包)、Minimax、Moonshot (Kimi)、百度千帆、GLM (智谱)、ModelStudio (商汤)、Xiaomi |
| **本地/自托管** | Ollama、vLLM、LiteLLM、自定义 OpenAI 兼容端点 |

---

## 五、用户旅程

### 5.1 首次安装 → 发送第一条消息

```
1. npm install -g openclaw@latest
   │
2. openclaw onboard --install-daemon
   │
   ├─ 风险确认
   ├─ 网关配置 (端口、绑定、认证)
   ├─ 工作区选择
   ├─ LLM 提供商选择 + API Key 配置
   ├─ 渠道连接 (例：Telegram Bot Token)
   └─ 完成 → 自动启动网关守护进程
   │
3. 在 Telegram 中向 Bot 发送消息
   │
   ├─ DM Pairing (首次需配对批准)
   │   └─ openclaw pairing approve telegram <code>
   │
   └─ AI 回复到 Telegram ✅
```

### 5.2 日常使用流

```
用户在任意渠道发消息
  → 网关接收 → 路由到对应代理+会话
  → 代理执行 (调用工具、搜索、编写代码...)
  → 流式回复到原渠道

同时可通过：
  - TUI (openclaw tui) 实时交互
  - Control UI (浏览器) 管理配置
  - CLI (openclaw message send) 脚本化操作
```

### 5.3 问题诊断流

```
openclaw doctor
  → 配置检查 (语法、遗留状态、认证)
  → 网关检查 (端口、连接、内存)
  → 渠道检查 (凭据、连通性)
  → 安全检查 (硬编码密钥、OAuth)
  → 输出发现 + 修复建议

openclaw doctor --fix
  → 自动修复可修复项
```

---

## 六、平台覆盖

### 6.1 客户端

| 平台 | 界面 | 状态 | 特殊能力 |
|------|------|------|---------|
| macOS | 菜单栏 App | 稳定 | Voice Wake、Talk Mode、Canvas |
| iOS | 原生 App | Beta | Voice Wake、Camera、Canvas |
| Android | 原生 App | Beta | Talk Mode、Camera |
| Linux | CLI + TUI | 稳定 | systemd 守护进程 |
| Windows | CLI (WSL2) | 支持 | 需要 WSL2 |
| Web | Control UI | 稳定 | 浏览器管理面板 |

### 6.2 部署方式

| 方式 | 推荐场景 |
|------|---------|
| npm 全局安装 | 个人设备（推荐） |
| Docker | 服务器/VPS 部署 |
| Nix | NixOS 用户 |
| 源码构建 | 开发者/贡献者 |

---

## 七、安全模型

### 7.1 信任边界

```
┌─────────────────────────────────────────┐
│           受信任操作者边界               │
│                                         │
│  ┌──────────┐  ┌──────────┐            │
│  │ 网关进程  │  │ 插件进程  │            │
│  │ (可信)   │  │ (可信)   │            │
│  └──────────┘  └──────────┘            │
│                                         │
│  ┌──────────┐  ┌──────────┐            │
│  │ 本地配置  │  │ 凭据存储  │            │
│  │ (~/.openclaw) │ (可信)  │            │
│  └──────────┘  └──────────┘            │
│                                         │
├─────────────────────────────────────────┤
│           非受信边界                     │
│                                         │
│  ┌──────────┐  ┌──────────┐            │
│  │ LLM 模型  │  │ 入站消息  │            │
│  │ (不可信)  │  │ (不可信)  │            │
│  └──────────┘  └──────────┘            │
└─────────────────────────────────────────┘
```

### 7.2 关键安全能力

- **DM 配对**: 未知发件人需配对码批准后才能与 AI 交互
- **沙箱隔离**: 可选 Docker 沙箱限制代理执行环境
- **工具策略**: 4 级预设 (minimal/coding/messaging/full) + 自定义 allow/deny
- **执行批准**: 危险命令需用户交互确认
- **安全审计**: `openclaw security audit --deep` 执行 70+ 自动检查
- **速率限制**: 认证端点内建限流
- **SSRF 防护**: 媒体获取的 DNS 绑定 + IP 白名单

---

## 八、竞品对比

| 特性 | OpenClaw | ChatGPT | Claude Desktop | Siri/Alexa |
|------|----------|---------|---------------|------------|
| 本地运行 | ✅ | ❌ | 部分 | ❌ |
| 多渠道 | 22+ | 仅 Web/App | 仅 App | 语音为主 |
| 多模型 | 30+ 提供商 | GPT 仅 | Claude 仅 | 固定 |
| 代码执行 | ✅ 本地 | ✅ 沙箱 | ✅ 沙箱 | ❌ |
| 文件操作 | ✅ 本地 | ❌ | 有限 | ❌ |
| 定时任务 | ✅ Cron | ❌ | ❌ | 有限 |
| 多代理 | ✅ 隔离工作区 | ✅ GPTs | ❌ | ❌ |
| 开源 | ✅ MIT | ❌ | ❌ | ❌ |
| 插件生态 | ✅ 50+ 技能 | ✅ Actions | ❌ | ✅ Skills |
| 数据隐私 | 零外泄 | 云端 | 云端 | 云端 |
| 价格 | 免费 (自付 API) | $20/月 | $20/月 | 免费 |

### 差异化定位

**OpenClaw 不做什么：**
- 不提供自有 LLM 模型——它是编排层，非模型层
- 不托管用户数据——一切都在用户设备上
- 不做多租户 SaaS——它是个人/小团队工具
- 不内建 MCP 运行时——通过 `mcporter` 桥接

---

## 九、发展路线（基于 VISION.md）

### 当前优先级

| 优先级 | 方向 |
|--------|------|
| P0 | 安全默认值和安全加固 |
| P0 | Bug 修复和稳定性 |
| P0 | 首次运行体验 (Setup UX) |

### 下一阶段优先级

| 方向 | 说明 |
|------|------|
| 模型覆盖 | 支持所有主流模型提供商 |
| 渠道改进 | 改善现有渠道 + 添加高需求渠道 |
| 性能基建 | 测试覆盖率、性能优化 |
| Computer Use | 更强的代理操作能力 |
| CLI + Web UX | 交互体验优化 |
| 跨平台 App | macOS、iOS、Android、Windows、Linux |

### 明确不会做的事

- 核心中添加新技能（应发布到 ClawHub）
- 全文档翻译集（计划用 AI 自动生成）
- 核心中内建 MCP 运行时
- 复杂的代理层级框架（manager-of-managers）

---

## 十、关键指标（建议跟踪）

| 指标 | 说明 | 当前基线 |
|------|------|---------|
| 首次设置成功率 | onboard 完成率 | — |
| 日活用户/网关 | 每日至少发送 1 条消息 | — |
| 渠道连接数 | 平均每个网关连接的渠道数 | — |
| 模型切换频率 | 用户主动切换模型的频率 | — |
| 代理任务完成率 | 工具调用成功/失败比 | — |
| Doctor 修复命中率 | `--fix` 自动修复的成功率 | — |
| 插件/技能安装数 | 平均每个安装的扩展数 | — |
| 模型故障转移触发率 | 自动降级到备选模型的频率 | — |
| P95 首字节延迟 | 从发送消息到收到第一个 token | — |
| GitHub Stars 增长率 | 社区关注度 | — |

---

## 十一、技术规格摘要

| 项目 | 值 |
|------|-----|
| 语言 | TypeScript (ESM) |
| 运行时 | Node.js 22+ (Bun 亦支持) |
| 包管理 | pnpm |
| 构建 | tsdown (esbuild) |
| 测试 | Vitest (V8 coverage, 70% 阈值) |
| 代码风格 | Oxlint + Oxfmt |
| 原生 App | SwiftUI (macOS/iOS), Kotlin (Android) |
| Web UI | Lit Web Components |
| 协议 | WebSocket (自定义三帧协议) |
| 许可 | MIT |

---

## 十二、模块详细说明

### 12.1 Gateway 控制平面

**源码位置**: `src/gateway/`

Gateway 是 OpenClaw 的核心控制平面，负责 WebSocket 连接管理、认证、会话编排、事件广播和配置热重载。

#### 12.1.1 启动流程

```
startGatewayServer(port, options)
├── 配置加载与遗留迁移
├── 秘密激活（运行时快照）
├── 认证初始化（token/password/Tailscale）
├── HTTP/WebSocket 服务器创建
├── 插件加载（Gateway 方法 + Channel 方法）
├── 节点注册表初始化
├── Cron 服务启动
├── 渠道健康监控启动
├── 心跳运行器启动
├── 配置重载监听器启动
└── 出站交付恢复
```

启动时还会执行 `BOOT.md`（如果存在），通过 Agent 命令执行一次性初始化任务。

#### 12.1.2 WebSocket 协议与连接握手

采用自定义三帧协议（Request/Response/Event），连接生命周期：

```
客户端发起 WebSocket 连接
  ↓
Gateway 发送 connect.challenge（nonce + 时间戳）
  ↓
客户端发送 hello 帧（ConnectParams）
  ├─ client: { id, mode, platform, displayName }
  ├─ auth:   { token | password | deviceToken }
  ├─ device: { id, signature, publicKey }（可选）
  ├─ role:   "operator" 等
  └─ scopes: ["operator.admin", ...]
  ↓
Gateway 认证检查 + 配对流程
  ↓
发送 hello.ok 或错误码
  ↓
进入消息循环（请求处理 + 事件接收 + 心跳）
```

**握手超时**: 默认 15 秒。**速率限制**: 按 IP 跟踪失败尝试，支持指数退避。

#### 12.1.3 认证系统

支持四种认证模式：

| 模式 | 说明 | 适用场景 |
|------|------|---------|
| `token` | 加密安全令牌 | 默认，推荐 |
| `password` | 人类可记忆密码 | 便捷访问 |
| `trusted-proxy` | 信任反向代理头 | 企业部署 |
| Tailscale | Tailnet 身份自动验证 | 远程访问 |

另外支持**设备令牌认证**（Ed25519 签名验证），用于原生 App 配对连接。

#### 12.1.4 事件系统与广播

```typescript
// 事件帧结构
{
  type: "event",
  event: string,        // 事件名称
  payload: unknown,     // 事件数据
  seq: number,          // 广播序号
  stateVersion: {
    presence: number,   // 在线状态版本
    health: number      // 健康状态版本
  }
}
```

**关键事件**: `connect.challenge`、`agent`、`chat`、`presence`、`tick`、`health`、`shutdown`、`exec.approval.requested`、`node.pair.requested`

**作用域保护**: 敏感事件（如执行批准、设备配对）仅推送给拥有对应作用域的客户端。

#### 12.1.5 HTTP 路由

| 路径 | 用途 |
|------|------|
| `/health`, `/healthz` | 存活探针 |
| `/ready`, `/readyz` | 就绪探针 |
| `/v1/chat/completions` | OpenAI 兼容 API |
| `/v1/responses` | OpenResponses API |
| `/hooks/*` | 外部 Webhook 集成 |
| `/canvas/*` | A2UI 画布渲染 |
| `/` | Control UI Web 面板 |

#### 12.1.6 配置热重载

支持三种重载模式：`hot`（热更新）、`restart`（重启）、`hybrid`（优先热更新，必要时重启）。

- 通过 chokidar 监听配置文件变更
- 防抖 300ms，防止临时文件状态触发
- 自动判断变更影响范围：认证变更可热更新，TLS 变更需重启

#### 12.1.7 节点注册表

管理远程设备（iOS/Android/macOS App）的连接和命令调用：

```
节点连接 → 注册能力列表和命令列表
  ↓
Gateway 需要调用设备能力时
  → node.invoke.request 事件 → 节点执行 → 返回结果
  → 120 秒超时自动清理
```

#### 12.1.8 RPC 方法

Gateway 暴露 100+ 个 RPC 方法，按功能分组：

- **配置**: `config.get`、`config.set`、`config.patch`、`config.schema`
- **聊天**: `chat.send`、`chat.abort`、`chat.history`
- **会话**: `sessions.list`、`sessions.patch`、`sessions.delete`、`sessions.reset`
- **节点**: `node.pair`、`node.invoke`、`node.event`
- **设备**: `device.pair.list`、`device.pair.approve`、`device.pair.reject`
- **执行**: `exec.approval.resolve`
- **定时**: `cron.list`、`cron.add`、`cron.update`
- **技能**: `skills.status`、`skills.install`、`skills.update`

插件可通过 `registerGatewayMethod` 添加自定义方法。

---

### 12.2 代理执行引擎

**源码位置**: `src/agents/`

代理引擎是 OpenClaw 的 AI 执行核心，负责 LLM 调用、工具执行、会话管理和子代理编排。

#### 12.2.1 Pi Agent 运行时

**入口函数**: `runEmbeddedPiAgent()` (`src/agents/pi-embedded-runner/run.ts`)

执行流程：

```
runEmbeddedPiAgent(params)
├── 1. 解析会话泳道（防止并发冲突）
├── 2. 解析工作区目录
├── 3. 确保插件已加载
├── 4. 触发 before_model_resolve 钩子
├── 5. 模型解析（提供商 + 模型 + 认证配置）
├── 6. 构建上下文窗口信息和故障转移机制
├── 7. 在泳道中排队执行 runEmbeddedAttempt
│   ├── 沙箱初始化
│   ├── 技能加载 + 环境变量注入
│   ├── 工具创建（createOpenClawCodingTools）
│   ├── 系统提示词构建
│   ├── 模型 API 流式调用
│   └── 响应处理（subscribeEmbeddedPiSession）
└── 8. 错误恢复（上下文溢出 → 压缩重试）
```

**重试机制**:
- 基础重试: 24 次迭代
- 每个认证配置: 额外 8 次
- 最大重试: 160 次
- 覆盖场景: 认证失败、速率限制、上下文溢出、超时

#### 12.2.2 工具系统 — 8 层策略管道

工具访问控制采用分层策略管道，按优先级依次过滤：

```
第1层: Tool Profile Policy        (工具配置文件策略)
第2层: Provider Profile Policy     (提供商配置文件策略)
第3层: Global Policy               (全局工具策略)
第4层: Global Provider Policy      (全局提供商策略)
第5层: Agent Policy                (Agent 特定策略)
第6层: Agent Provider Policy       (Agent 提供商策略)
第7层: Group Policy                (群组工具策略)
第8层: Owner-Only Policy           (仅所有者策略)
```

每层支持 `allow`（白名单）、`deny`（黑名单）和 `alsoAllow`（加法策略）。支持插件工具组扩展。

**工具分类**:

| 分类 | 工具 | 说明 |
|------|------|------|
| Pi 编码工具 | read, write, edit, exec, process | 文件和命令操作 |
| OpenClaw 工具 | memory_search, web_search, sessions_spawn | 平台能力 |
| Channel 工具 | telegram_send, discord_send | 渠道消息发送 |
| 插件工具 | 由 extensions 注册 | 第三方扩展 |

**工具循环检测**: `wrapToolWithBeforeToolCallHook` 监测工具调用模式，达到关键循环阈值时自动阻止执行。

#### 12.2.3 模型选择与故障转移

**模型解析链**:

```
显式指定的模型/提供商
  ↓ (未指定或失败)
Agent 配置中的默认模型
  ↓
全局默认模型
  ↓
故障转移候选列表（models.fallbacks）
```

**认证配置顺序**:

```
已使用的配置（优先）→ 显式配置的顺序 → 最近使用的 → 所有已配置 → 自动发现
```

**故障转移决策**:

| 失败原因 | 处理策略 |
|---------|---------|
| `auth_failure` | 切换到下一个认证配置，重试同一模型 |
| `rate_limit` | 指数退避后重试 |
| `billing` | 切换提供商 |
| `context_overflow` | 触发会话压缩，重试 |
| `model_not_found` | 切换到故障转移模型 |
| `timeout` | 重试或切换提供商 |

#### 12.2.4 子代理系统

**角色模型**:

| 深度 | 角色 | 能力 |
|------|------|------|
| 0 | `main` | 所有工具可用 |
| 1 ~ maxDepth-1 | `orchestrator` | 可生成子代理，但不能操作 gateway/cron |
| >= maxDepth | `leaf` | 不能生成子代理，不能列出会话 |

**深度递减能力收缩** — 始终拒绝的工具:
- `gateway`（系统管理）、`cron`（调度）、`memory_search`（应在生成提示中传递）

仅对叶节点拒绝:
- `sessions_spawn`、`sessions_list`、`subagents`

#### 12.2.5 会话管理与压缩

**压缩触发条件**: 上下文窗口接近上限、消息数量过多、手动触发

**压缩步骤**:
1. 加载会话文件，分析消息大小和 token 数
2. 保留最近 K 条消息和工具结果
3. 对历史消息生成摘要
4. 写回会话文件，记录压缩统计

**去重机制**: 追踪通过消息工具发送的文本（最多 200 条），避免代理重复发送确认消息。

#### 12.2.6 沙箱隔离

```typescript
SandboxConfig = {
  enabled: boolean
  scope: "shared" | "session" | "agent"  // 隔离粒度
  workspaceAccess: "none" | "ro" | "rw"  // 工作区权限
  docker: { /* Docker 容器配置 */ }
}
```

**安全验证**:
- 禁止挂载 `/etc`、`/proc`、`/sys`、`/dev`、`/root`、`/var/run/docker.sock` 等路径
- 禁止 `seccomp=unconfined` 和 `apparmor=unconfined`
- 文件系统桥接强制容器路径边界（防止 symlink 逃逸）

---

### 12.3 路由引擎

**源码位置**: `src/routing/`

路由引擎将入站消息（渠道 + 发送者 + 账户）映射到目标代理和会话密钥。

#### 12.3.1 7 层绑定路由算法

按优先级从高到低逐级匹配：

```
第1层: binding.peer            直接匹配对话对象 (direct/group/channel)
第2层: binding.peer.parent     线程继承（降级到父消息）
第3层: binding.guild+roles     Discord 公会+角色组合
第4层: binding.guild           仅公会约束
第5层: binding.team            Teams/Slack 团队约束
第6层: binding.account         账户级绑定
第7层: binding.channel         渠道级默认绑定
```

**性能优化**: 使用 `EvaluatedBindingsIndex` 对绑定预索引，按 peer/guild/team 分桶，实现 O(1) 查找。

#### 12.3.2 会话密钥编码

```
格式: agent:{agentId}:{channel}:{accountId}:{peerKind}:{peerId}
示例: agent:main:telegram:default:direct:123456789
```

**DM 作用域策略**:

| 策略 | 密钥示例 | 隔离粒度 |
|------|---------|---------|
| `main` | `agent:main:main` | 所有消息共享 |
| `per-peer` | `agent:main:direct:789` | 按发送者隔离 |
| `per-channel-peer` | `agent:main:telegram:direct:789` | 按渠道+发送者 |
| `per-account-channel-peer` | `agent:main:telegram:default:direct:789` | 最细粒度 |

支持跨渠道身份统一（`identityLinks` 映射），所有密钥转换为小写便于索引。

#### 12.3.3 缓存架构

双层缓存：

```
第1层: WeakMap<Config → EvaluatedBindingsCache>
  ├─ byChannel: Map<channel, bindings[]>
  └─ byChannelAccountIndex: Map<key, EvaluatedBindingsIndex>
      ├─ byPeer: Map<"group:id", binding[]>
      ├─ byGuild: Map<guildId, binding[]>
      └─ byTeam: Map<teamId, binding[]>

第2层: WeakMap<Config → resolvedRouteCacheByKey>
  └─ Map<routeCacheKey, ResolvedAgentRoute>
```

**容量限制**: 绑定缓存 2000 键、路由缓存 4000 键，超限时 LRU 清理。使用 `WeakMap` 绑定到配置对象，配置变更时自动 GC。

---

### 12.4 渠道系统

**源码位置**: `src/channels/`、`src/{telegram,discord,slack,...}/`、`extensions/`

#### 12.4.1 Plugin + Dock 双层抽象

**Dock**（轻量层）: 路由专用元数据，无异步 I/O
- 配置读取、allowFrom 格式化、线程默认值
- 禁止: monitors、puppeteer、登录流、任何异步操作

**Plugin**（完整层）: 渠道的完整实现

```typescript
ChannelPlugin<ResolvedAccount, Probe, Audit> = {
  // 基础
  id, meta, capabilities

  // 配置与认证
  config, configSchema, setup, pairing, auth, onboarding

  // 消息传递
  outbound, messaging, directory

  // 策略与管理
  security, groups, commands, elevated

  // 特性
  mentions, threading, streaming, actions, agentPrompt

  // 监测与诊断
  status, heartbeat, gateway

  // 工具和扩展
  agentTools, resolver, reload
}
```

#### 12.4.2 消息入站流（以 Telegram 为例）

```
Telegram 更新到达
  ↓
防抖处理
  ├─ 文本片段合并（4000字符阈值、1500ms间隔、最多12片段）
  ├─ 媒体组聚合（MEDIA_GROUP_TIMEOUT_MS）
  └─ 转发突发检测（80ms快速防抖）
  ↓
媒体收集（多媒体附件、reply-to 媒体解析）
  ↓
访问控制（DM allowlist、group policy）
  ↓
路由解析（resolveAgentRoute → 目标代理+会话）
  ↓
异步队列处理（processMessage）
```

#### 12.4.3 消息出站流

```typescript
ChannelOutboundAdapter = {
  deliveryMode: "direct" | "queued"
  sendText({ cfg, to, text, accountId, replyToId, threadId })
  sendMedia({ cfg, to, text, mediaUrl, threadId })
  sendPayload({ cfg, to, payload, threadId })
  chunker?(text, limit)        // 文本分块
  textChunkLimit?: number      // 分块大小限制
}
```

Telegram 使用 `markdownToTelegramHtmlChunks()` 将 Markdown 转换为 Telegram HTML 格式。

#### 12.4.4 扩展渠道模式

扩展渠道位于 `extensions/*`，每个是独立的 pnpm 工作区包：

```
extensions/bluebubbles/
├── package.json           # openclaw.extensions: ["./index.ts"]
├── openclaw.plugin.json   # 清单（可选）
├── index.ts               # 入口：导出 register 函数
└── src/
    ├── channel.ts         # ChannelPlugin 实现
    └── runtime.ts         # 运行时配置
```

扩展渠道与内置渠道遵循完全相同的 `ChannelPlugin` 接口，通过插件系统加载。

#### 12.4.5 渠道健康监测

```typescript
ChannelAccountSnapshot = {
  // 连接状态
  linked, configured, enabled, running, connected

  // 时间戳
  lastConnectedAt, lastDisconnect, lastMessageAt

  // 诊断
  lastError, lastStartAt, lastStopAt

  // 探针和审计结果
  probe?, audit?
}
```

---

### 12.5 插件系统

**源码位置**: `src/plugins/`、`src/plugin-sdk/`

#### 12.5.1 10 种扩展点

| 扩展点 | 方法 | 说明 |
|--------|------|------|
| 工具 | `registerTool` | 注册 AI Agent 工具 |
| 钩子 | `registerHook` | 注册生命周期/观察钩子 |
| HTTP 路由 | `registerHttpRoute` | 注册 HTTP 端点 |
| 渠道 | `registerChannel` | 注册消息通道适配器 |
| Gateway 方法 | `registerGatewayMethod` | 注册 RPC 方法 |
| CLI 命令 | `registerCli` | 注册 CLI 命令 |
| 后台服务 | `registerService` | 注册后台服务 |
| 模型提供商 | `registerProvider` | 注册 AI 模型提供商 |
| 自定义命令 | `registerCommand` | 注册绕过 LLM 的命令 |
| 上下文引擎 | `registerContextEngine` | 注册上下文引擎（单插槽） |

#### 12.5.2 插件生命周期

```
1. 发现 (Discovery)
   扫描: 内置 → 全局 (~/.openclaw/extensions/) → 工作区 → 配置路径

2. 清单验证 (Manifest)
   读取 openclaw.plugin.json 或 package.json 中的 openclaw 字段
   验证 ID、配置 schema、UI hints

3. 启用决策 (Enable Resolution)
   检查: plugins.enabled → plugins.allow[] → plugins.entries[id].enabled

4. 模块加载 (Jiti Loader)
   使用 jiti 动态导入 TypeScript 入口
   别名: openclaw/plugin-sdk → src/plugin-sdk

5. 注册执行
   调用 plugin.register(api)，插件通过 api 注册扩展点
   错误隔离: 单个插件的加载失败不影响其他插件

6. 缓存与激活
   注册表缓存键 = workspaceDir + plugins config JSON
```

#### 12.5.3 钩子系统（24 种钩子）

**Agent 生命周期**: `before_model_resolve`、`before_prompt_build`、`before_agent_start`、`llm_input`、`llm_output`、`agent_end`、`before_compaction`、`after_compaction`、`before_reset`

**消息钩子**: `message_received`、`message_sending`（可修改/取消）、`message_sent`

**工具钩子**: `before_tool_call`（可阻止）、`after_tool_call`、`tool_result_persist`、`before_message_write`

**会话钩子**: `session_start`、`session_end`、`subagent_spawning`、`subagent_delivery_target`、`subagent_spawned`、`subagent_ended`

**网关钩子**: `gateway_start`、`gateway_stop`

#### 12.5.4 插件 API

```typescript
api.id                          // 插件 ID
api.config                      // 全局 OpenClaw 配置
api.pluginConfig                // 该插件的配置（已验证）
api.logger                      // 日志接口

// 注册方法
api.registerTool(tool, opts)
api.registerHook(events[], handler)
api.registerChannel(plugin)
api.registerProvider(provider)
// ... 等

// 工具函数
api.resolvePath(userPath)       // 解析用户路径
api.on(hookName, handler, opts) // 类型化钩子注册
```

---

### 12.6 配置系统

**源码位置**: `src/config/`

#### 12.6.1 分层配置管道

```
1. 解析 (Parse)         → JSON5 格式读取
2. 环境变量代换          → ${UPPERCASE_VAR} 模式匹配
3. 包含展开 (Includes)  → $include 递归处理（最大深度 10，最大 2MB）
4. 应用默认值            → 各模块默认值注入
5. 合并补丁 (Merge)     → RFC 7386 风格，null 值删除字段
6. 覆盖应用              → CLI --config-override + $OPENCLAW_CONFIG_X
7. 验证 (Validation)    → 模式验证 + 代理目录唯一性 + 遗留检查
8. 缓存                  → 运行时快照 + 源文件哈希
```

#### 12.6.2 主要配置区块

| 区块 | 说明 | 关键字段 |
|------|------|---------|
| `gateway` | 网关配置 | mode, bind, port, remote, tailscale |
| `agents` | 代理定义 | dir, models, skills, hooks |
| `channels` | 渠道配置 | telegram, discord, slack 等各渠道 |
| `models` | 模型和提供商 | providers, defaults, fallbacks, allowedModels |
| `tools` | 工具和媒体 | media, allowed, disallowed |
| `plugins` | 插件管理 | enabled, allow, entries, loadPaths, slots |
| `sessions` | 会话配置 | ttl, maxMessages, dmScope |
| `logging` | 日志配置 | level, maxFileBytes, retention |
| `routing` | 路由配置 | bindings |

#### 12.6.3 写入安全

写入时自动执行：
- 环境变量引用恢复（避免硬编码实际值）
- 路径规范化
- 安全写入（rename + fallback）
- 备份轮转
- 审计日志记录（`config-audit.jsonl`）

#### 12.6.4 遗留迁移

维护多版本迁移系统（`legacy.migrations.part-1/2/3.ts`），包括字段重命名、结构转换、新配置生成，并自动保存备份。

---

### 12.7 CLI 系统

**源码位置**: `src/cli/`、`src/commands/`

基于 Commander.js 的模块化命令结构：

#### 12.7.1 命令层级

```
openclaw
├── agent [prompt]              运行 Agent（单次交互）
├── agents                      Agent 管理
│   ├── list / add / delete / bind / identity / config
├── channels                    渠道管理
│   ├── list / add / status / logs / remove
├── config                      配置管理
│   ├── get / set / validate
├── gateway                     网关操作
│   ├── run / stop / status
├── message send                发送消息
├── tui                         终端 UI
├── onboard                     引导向导
├── doctor                      健康诊断
├── dashboard                   Web 控制台
├── pairing                     设备配对
├── security audit              安全审计
├── cron                        定时任务
├── skills                      技能管理
├── status                      系统状态
└── ... (40+ 命令)
```

#### 12.7.2 依赖注入

通过 `createDefaultDeps()` 实现渠道发送函数的懒加载：

```typescript
createDefaultDeps(): CliDeps = {
  sendMessageWhatsApp:   // 从 deps-send-whatsapp.runtime.ts 懒加载
  sendMessageTelegram:   // 从 deps-send-telegram.runtime.ts 懒加载
  sendMessageDiscord:    // ...
  sendMessageSlack:
  sendMessageSignal:
  sendMessageIMessage:
}
```

使用动态导入 + Promise 缓存，避免启动时加载不需要的渠道依赖。

---

### 12.8 媒体系统

**源码位置**: `src/media/`、`src/media-understanding/`

#### 12.8.1 媒体理解管道

```
1. 准备     → 规范化附件、解析本地根、创建缓存
2. 能力决策 → 按提供商选择处理方式（图像/音频/视频）
3. 作用域   → 按渠道、账户、聊天类型限制处理范围
4. 模型选择 → 自动选择最优提供商，支持故障转移
5. 执行     → CLI 条目（本地 ffmpeg）或提供商 API
6. 输出     → 规范化响应、缓存结果
```

#### 12.8.2 提供商支持矩阵

| 提供商 | 图像 | 音频 | 视频 |
|--------|:---:|:---:|:---:|
| Anthropic | ✅ | - | - |
| Google Gemini | ✅ | ✅ | ✅ |
| OpenAI | ✅ | ✅ (Whisper) | - |
| Deepgram | - | ✅ | - |
| Mistral | ✅ | - | - |
| Groq | ✅ | ✅ | - |
| Moonshot | ✅ | - | ✅ |

#### 12.8.3 大小限制

| 类型 | 最大文件大小 | 最大响应字符 |
|------|------------|------------|
| 图像 | 20 MB | 1024 字符 |
| 音频 | 25 MB | 2000 字符 |
| 视频 | 200 MB | 2000 字符 |

**SSRF 防护**: 媒体获取使用 DNS 绑定 + IP 白名单，分块读取防止内存爆炸。

**并发控制**: 默认并发 2 个请求，按能力队列化，防止提供商 API 限流。

---

### 12.9 安全系统

**源码位置**: `src/security/`

#### 12.9.1 安全审计引擎（70+ 检查）

采用同步-异步分离架构：

| 检查类别 | 包含检查 |
|---------|---------|
| **模型卫生** | 遗留模型检测（GPT-3.5、Claude 2）、弱模型警告 |
| **网关安全** | HTTP 未认证暴露、会话密钥覆盖风险 |
| **沙箱配置** | Docker 危险配置、禁止挂载路径、网络模式 |
| **通道安全** | DM/Group 策略、可变允许列表检测、允许列表条目验证 |
| **工具策略** | 危险 Node 命令、自定义 allow/deny 验证 |
| **基础设施** | 配置中的硬编码密钥、状态目录权限、云同步文件夹检测 |
| **钩子加固** | PreToolUse 安全检查 |
| **攻击面矩阵** | 渠道 x 权限组合评估 |

#### 12.9.2 DM 配对机制

```
未知发送者发送消息
  ↓
创建配对请求（requestId, deviceId, publicKey, displayName）
  ↓
TTL: 5 分钟
  ↓
操作者批准/拒绝
  ↓
批准 → 添加到已配对设备列表 → 后续消息直接通过
拒绝 → 阻止
```

**访问决策返回值**: `allow`、`block`、`pairing`，附带 13 种原因代码（OPEN、ALLOWLISTED、PAIRING_REQUIRED 等）。

#### 12.9.3 三层访问控制

| 层级 | 机制 | 位置 |
|------|------|------|
| **网关层** | 认证（token/password/device-auth） | `src/gateway/auth.ts` |
| **渠道层** | DM/Group 策略 + 允许列表 | `src/security/dm-policy-*` |
| **工具层** | 工具策略（allow/deny/preset） | `src/agents/pi-tools.policy.ts` |

#### 12.9.4 执行批准系统

对危险命令的交互式确认机制：

```typescript
ExecApprovalRequest = {
  command: string
  commandPreview?: string
  host?: "sandbox" | "gateway" | "node"
  security?: "deny" | "allowlist" | "full"
  ask?: "off" | "on-miss" | "always"
}
```

- 超时: 120 秒
- 恩典期: 已解决条目保留 15 秒
- 防重放: 跟踪 connId、deviceId、clientId

---

### 12.10 原生应用

**源码位置**: `apps/`

#### 12.10.1 macOS 应用（SwiftUI 菜单栏）

```
apps/macos/Sources/OpenClaw/
├── AppState.swift              @Observable 主状态
├── GatewayConnection.swift     单例 WebSocket 连接（Actor）
├── GatewayProcessManager       网关进程生命周期管理
├── ConfigStore                 配置监视 + 热重载
├── ChannelsStore               渠道配置管理
├── CanvasManager               A2UI Web 桥接
├── CronJobsStore               定时任务编辑器
├── VoiceWakeRuntime            语音唤醒引擎
├── ExecApprovals*              执行批准流程
└── TalkMode*                   对话模式
```

**关键能力**: Voice Wake、Talk Mode、Canvas 画布、执行批准 UI、配置管理、渠道状态监控

#### 12.10.2 iOS 应用（SwiftUI）

```
apps/ios/Sources/
├── Model/NodeAppModel          @Observable @MainActor 主模型
│   ├── nodeGateway             设备能力 + node.invoke
│   └── operatorGateway         chat/talk/config/voicewake
├── Gateway/                    WebSocket 会话管理
└── Node/                      设备能力路由
    ├── Camera, Calendar, Contacts, Location
    ├── Motion, Notifications, Photos
    └── Reminders, Screen, SMS
```

**双连接模式**: 同时维护设备能力连接和操作者连接。

#### 12.10.3 Android 应用（Kotlin）

```
apps/android/app/src/main/java/ai/openclaw/app/
├── MainActivity                主活动
├── NodeForegroundService       前台服务（保持连接）
├── GatewaySession              WebSocket 会话
├── GatewayDiscovery            Bonjour/mDNS 服务发现
└── node/                       设备能力处理器
    ├── CameraHandler, LocationHandler
    ├── ContactsHandler, CalendarHandler
    └── SmsHandler, NotificationsHandler
```

#### 12.10.4 应用连接机制

所有原生应用通过以下流程连接到 Gateway：

```
1. 服务发现（Bonjour/mDNS）或手动配置 URL
2. 设备认证（Ed25519 签名 / token / password）
3. WebSocket 升级
4. 心跳维持
5. RPC 调用序列化（30+ 方法）
```

---

### 12.11 基础设施

**源码位置**: `src/infra/`

#### 12.11.1 执行安全策略

**安全二进制策略** (`exec-safe-bin-policy.ts`):
- Profile: `safe-bins`、`ai-approved`、`restricted`
- 命令模式分析和混淆检测（base64、hex 编码检测）

**环境变量安全**: 维护禁止传递的变量列表（如 `SSH_AUTH_SOCK`），运行时自动清理。

#### 12.11.2 设备配对

```typescript
DevicePairingPendingRequest = {
  requestId, deviceId, publicKey,
  displayName?, platform?, role?,
  scopes?, ts
}
```

配对状态持久化到本地文件，支持角色和作用域分配。

#### 12.11.3 日志系统

按子系统分离的日志器：

```
gateway          主网关
gateway:ws       WebSocket
gateway:health   健康检查
gateway:channels 渠道适配器
gateway:plugins  插件
gateway:secrets  秘密解析
```

WebSocket 日志记录方向（in/out）、类型（open/close/message/error）和连接元数据。
