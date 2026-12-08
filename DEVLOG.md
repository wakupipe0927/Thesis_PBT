# dsh-pbt 工作日志

> 毕业设计题目：《大语言模型辅助的代码单元性质测试生成方法》
> 作者：Zichang Zhou
> 开始时间：2026-11-28

---

## 一、项目目的

大模型能生成测试代码，但一次性生成的 PBT（属性测试）质量不稳定——属性规格可能不完整、输入范围可能不合理、脚本可能直接跑不起来。

本工具的目标是让大模型不只是"生成"测试，而是能"执行→观察→修正"，形成闭环。

**核心论点：** 加入执行反馈的修正循环，比一次性生成能显著提升测试的可执行率和属性正确性。

---

## 二、整体流程

```
用户输入：需求说明 + 函数接口 + 被测代码
        ↓
  [生成阶段] LLM 生成三样东西：
              - 属性规格（程序应满足的规则）
              - 输入策略（输入范围与边界）
              - 测试脚本（可执行的 Hypothesis 代码）
        ↓
  [执行阶段] Python 子进程运行 Hypothesis + pytest
        ↓
        ├── passed       → 进入属性审查
        ├── property_failed → 判断：代码 bug？还是属性写错了？
        └── run_error    → 进入自动修复循环
                ↓
  [修复阶段] LLM 读取错误信息，修复测试脚本（最多 N 轮）
        ↓
  [审查阶段] LLM 对照需求检查属性是否完整、输入范围是否合理
        ↓
  [报告阶段] 输出结构化报告：版本历史 + 最终状态 + 建议
```

---

## 三、模块划分

```
dsh-pbt/
  python/
    runner.py        执行测试，返回结构化 JSON 结果
    parser.py        解析反例，提取错误上下文（进阶）
  src/               TypeScript Cordis 插件
    index.ts         插件入口，向 ctx.tools 注册工具
    tool.ts          工具定义：参数 schema，调用流程
    llm.ts           LLM 调用：生成/修复/审查的 prompt
    subprocess.ts    调用 Python runner 的封装
  fixtures/          实验用被测函数
  tests/             单元测试
  DEVLOG.md          本文件
```

---

## 四、功能列表

### 基础功能（12 月 20 日前）

- [x] `runner.py`：执行测试，返回三种结果（passed / property_failed / run_error）
- [x] TypeScript 插件骨架：能加载进 dsh，注册最简工具
- [x] 生成测试脚本：给定函数代码+需求，调用 LLM 生成 Hypothesis 测试
- [x] 错误修复循环：run_error 时喂错误信息给 LLM，重新生成，最多 3 轮
- [x] 基础报告：返回最终状态、反例、版本历史

### 进阶功能（1 月底前）

- [ ] 属性审查：测试通过后，LLM 对照需求检查属性是否遗漏重要规则
- [ ] 失败分类：property_failed 时区分"代码有 bug"和"属性写错了"
- [ ] 版本快照：每轮修改保存脚本版本，记录修改原因
- [ ] 人工确认：属性含义有修改时暂停，等用户确认

### 明确不做

- 多文件项目、类方法、异步函数
- 多 Agent 协作
- 专用 Web 界面
- 自动修复被测代码（只报告 bug）

---

## 五、实验设计

### 三组对比方案

| 组别 | 做法 |
|---|---|
| A：一次性生成 | LLM 生成测试，不执行，不修复 |
| B：执行修复 | 生成后执行，有错误自动修复 |
| C：完整流程 | B + 属性审查 + 失败分类 |

### 测试集（10 个函数）

覆盖：纯数学函数、字符串操作、列表操作、含已知 bug 的实现

### 评价指标

| 指标 | 说明 |
|---|---|
| 可执行率 | 生成的测试能跑通的比例 |
| 属性正确性 | 人工判断测试是否真正表达了需求 |
| 缺陷检出率 | 对有 bug 的函数，能发现的比例 |
| 误报率 | 把代码 bug 误判为测试错误的比例 |
| 修复轮数 | 平均几轮修复达到可执行 |
| Token 消耗 | 三组对比的 API 调用成本 |
| 人工参与量 | 需要用户手动确认的次数 |

**方法论说明：** 评估所用的正确性判据独立于工具本身制定，避免测试和评价互相迎合（即不能用工具自己的输出来判断工具输出是否正确）。

---

## 六、时间节点

| 日期 | 目标 |
|---|---|
| 2026-12-20 | 最小原型跑通 |
| 2027-01-初 | 开题 |
| 2027-01-底 | 核心功能完整，A/B 组实验数据收集完 |
| 2027-02-上旬 | C 组完整流程，三组数据对比分析完成 |
| 2027-02-28 | 论文完整初稿 |
| 2027-03 | 提交论文 |

---

## 七、最终交付物

| 交付物 | 内容 |
|---|---|
| 论文 | 背景→设计→实现→实验→结论，约 30 页 |
| 插件代码 | dsh-pbt 完整仓库，可安装到 dsh |
| 实验数据 | 10 个函数 × 3 组方案的完整记录 |
| 演示 | 可运行的 demo，供导师查看效果 |

---

## 八、参考材料

| 材料 | 来源 | 用途 |
|---|---|---|
| PBT 教程仓库 | ksaaskil/introduction-to-property-based-testing | 理解 PBT 基础写法；注意其排序示例存在重复次数检查不足的问题 |
| Claude 验证文章 | — | 强调实际执行证据、验证规则独立性，指导属性审查设计 |
| CANDOR 论文 | — | 多智能体生成 JUnit 测试并依据需求纠正判据；"End-to-End"指完整生成流程；借鉴判据纠正和实验设计 |
| DeepSeek Harness 文档 | 官方中文 README、插件开发与安装文档 | 插件接入层实现参考 |

---

## 八、修改日志

---

### 2026-11-28

**环境准备**

- 安装 Python 依赖：`hypothesis 6.170.23`、`pytest 9.2.0`
- 创建项目目录结构：`dsh-pbt/python/`、`dsh-pbt/fixtures/`

**完成 `python/runner.py`**

核心功能：接收一段测试脚本字符串，写入临时文件，调用 pytest 执行，解析输出，返回结构化 JSON。

返回结构：

```json
{ "status": "passed|property_failed|run_error", "summary": "...", "counterexample": {...}|null, "error": {...}|null, "raw_output": "..." }
```

验证结果：

| 场景 | 输入 | 输出 |
|---|---|---|
| 正确实现 | `add` 交换律 | `passed` ✓ |
| 有 bug | `buggy_sort` | `property_failed`，反例 `[0,-1]` ✓ |
| 语法错误 | 缺少 `:` | `run_error`，SyntaxError ✓ |

**修复记录**：初版用 `Falsifying example` 匹配，Hypothesis 6.x 实际输出改为 `Failing test case`，导致误判。已更新为同时兼容两种格式。

**完成 `fixtures/sample.py`**

三个示例函数：`add(a, b)` 正确实现、`buggy_sort(lst)` 返回原列表（有 bug）、`buggy_abs(x)` 对 `x < -100` 返回错误值（有 bug）。

**完成 TypeScript 插件骨架**

阅读 `deepseek-harness/packages/core/tools/` 源码，了解 `ctx.tools.register` 和 `defineTool` 的用法，确定插件接入模式。

- `src/index.ts`：Cordis 函数插件入口。遵循 harness 规范：`name` / `inject` / `apply` 具名导出，无 default export（有 default export 时 Loader 会丢掉 inject）。`inject = ['tools']` 声明依赖。
- `src/subprocess.ts`：用 `child_process.spawn` 调 `python/runner.py --stdin`，解析 JSON，定义 `RunnerResult` 类型。路径用 `import.meta.url` 推导，不依赖 `cwd()`。

---

### 2026-11-28（续）

**完成 TypeScript LLM 层**

工具参数从"传脚本"改为"传函数代码+需求"，工具内部自己调 LLM 生成脚本。

**新增 / 修改文件**：

- `src/llm.ts`：两个函数：
  - `generateScript(funcCode, requirements)`：LLM 生成 Hypothesis 脚本
  - `fixScript(script, result)`：喂入错误信息，LLM 修复脚本
  - 用 Node.js 原生 `fetch` 调 DeepSeek API，`temperature: 0.1`，自动剥 markdown 代码围栏
- `src/tool.ts`：`run_pbt` 完整定义，内置 generate → execute → fix 循环（`MAX_FIX_ROUNDS = 3`），每轮保存脚本版本快照，返回结构化 JSON 报告
- `src/index.ts`（更新）：精简为 3 行，只做 `ctx.tools.register(pbtTool)`

**E2E 验证**

用 Python 脚本模拟 `llm.ts + subprocess.ts` 完整链路，完成端到端验证。

| 场景 | 函数 | 期望 | 实际 |
|---|---|---|---|
| 正确实现 | `add` 加法 | `passed` | `passed`，LLM 生成了交换律/加零恒等/结果值三个属性，全通 ✓ |
| 有 bug | `buggy_sort` 返回原列表 | `property_failed` | `property_failed`，LLM 生成五个属性，第一个就命中 bug，反例 `[0,-1]` ✓ |

**说明**：TypeScript 层尚未真正运行。尚需写 `tsconfig.json`、加入 workspace、安装依赖。

**下一步**

- [x] 写 `tsconfig.json`，把 dsh-pbt 加入 dsh-harness workspace，安装依赖，让 TypeScript 层可以真正运行
- [ ] 进阶功能：属性审查（`src/llm.ts` 新增 `reviewScript`）

---

### 2026-11-28（续2）

**接入 dsh-harness workspace**

**新增 / 修改文件**：

- `package.json`（修改）：将 name 从 `@dsh-pbt/dsh-pbt` 改为 `dsh-pbt`，遵循 workspace 包名规范。
- `tsconfig.json`（新增）：独立 TypeScript 配置，`moduleResolution: bundler`、`allowImportingTsExtensions: true`、`noEmit: true`，供 IDE 类型检查使用。
- `dsh-pbt.overlay.yml`（新增）：Cordis 配置 overlay 文件，向 headless profile 注入 dsh-pbt 插件。

**workspace 变更**（`deepseek-harness/pnpm-workspace.yaml`）：

新增 `- ../dsh-pbt` 条目，使 dsh-pbt 成为 workspace 成员。

**安装过程**：

```bash
# 在 deepseek-harness 目录运行，需指定公共 registry 绕过 SAP 内部 registry
pnpm install --config.manage-package-manager-versions=false --registry https://registry.npmjs.org
```

注意事项：
- 全局 `.npmrc` 将默认 registry 指向 SAP 内部 Artifactory（`common.repositories.cloud.sap`），导致直接 `pnpm install` 失败（401）
- pnpm 版本检查（`packageManager: "pnpm@11.28.5"`）同样触发 SAP registry 下载失败，需加 `--config.manage-package-manager-versions=false`
- 安装后 `node_modules/dsh-pbt` 未自动建立 symlink（pnpm 只链接被其他包声明为依赖的包），需手动补：`ln -sf /path/to/dsh-pbt node_modules/dsh-pbt`

**验证结果**：

```
node --import tsx/esm - <<'EOF'
import { name, inject, apply } from 'dsh-pbt'
console.log('name:', name)       // → dsh-pbt
console.log('inject:', inject)   // → ["tools"]
console.log('apply:', typeof apply)  // → function
EOF
```

运行 `--dump-config --patch dsh-pbt.overlay.yml` 确认 dsh-pbt 出现在合成配置中：

```yaml
# == /path/to/dsh-pbt/dsh-pbt.overlay.yml
- id: dsh-pbt
  name: dsh-pbt
```

**说明**：Node.js 20 不支持 `import.meta.main`（Node 22.12+ 才有），CLI 在 Node 20 下静默退出。需用包装脚本绕过：

```js
process.argv = [..., 'headless', '--patch', '...']
const { runCli } = await import('./apps/cli/src/bin.ts')
await runCli()
```

**下一步**

- [x] 升级到 Node 24+（见 2026-11-28（续3））
- [ ] 进行完整 E2E 测试（真实调用 `run_pbt` 工具，需设置 `DEEPSEEK_API_KEY`）
- [ ] 进阶功能：属性审查（`src/llm.ts` 新增 `reviewScript`）

---

### 2026-11-28（续3）

**Node 24 安装**

`brew install node` 因依赖链（LLVM 23.1.5 + OpenSSL 4.1.0 + Python 3.15 源码编译）需数小时，改为直接从 nodejs.org 下载预构建二进制：

```bash
curl -fSL https://nodejs.org/dist/v24.22.3/node-v24.22.3-darwin-arm64.tar.xz -o /tmp/node24.tar.xz
tar -xf /tmp/node24.tar.xz -C /tmp
/tmp/node-v24.22.3-darwin-arm64/bin/node --version  # → v24.22.3
```

**验证结果**：

| 测试项 | 命令 | 结果 |
|---|---|---|
| Node 版本 | `node --version` | v24.22.3 ✓ |
| `import.meta.main` | ESM 模块中打印 | `true` ✓ |
| CLI `--help` | `node --import tsx/esm apps/cli/src/bin.ts --help` | 正确打印帮助 ✓ |
| overlay 生效 | `--dump-config --patch dsh-pbt.overlay.yml` | dsh-pbt 出现在合成配置中 ✓ |
| CLI 启动（无 API key） | `headless --patch dsh-pbt.overlay.yml "test"` | 正常启动（typert-loader 警告为已有问题，非 dsh-pbt 引起）✓ |

**说明**：typert-loader 在开发环境下报 `lib/typert.host.js` 未找到，原因是 npm 安装的 workspace 包缺少预编译产物（需 `pnpm build`）。这是 harness 本身的开发环境问题，不影响 `tools` 服务层和 dsh-pbt 插件的加载。

---

### 2026-11-28（续4）

**E2E 完整调试记录**

目标：在 Node 24 下用真实 DeepSeek API 调用 `run_pbt` 工具，完成 generate → execute → fix 闭环。

**遇到的问题及解决**：

| 问题 | 原因 | 解决 |
|---|---|---|
| `@deepseek-ai/dsh-tools` 找不到 `lib/index.js` | workspace 包未编译（无 `lib/` 目录） | `tsc -p tsconfig.host.json` 编译 TypeScript workspace 包 |
| `dsh-pbt` 包找不到（ModuleNotFoundError） | Cordis 解析器以 `~/.dsh/profiles/headless/` 为锚点，该目录下没有 `dsh-pbt` | 在 `~/.dsh/profiles/headless/node_modules/` 建立 symlink：`ln -sf /path/to/dsh-pbt ~/.dsh/profiles/headless/node_modules/dsh-pbt` |
| `system.node` 找不到（native addon 未编译） | `flock.ts` 需要 C++ native addon | `pnpm run build:native-system` 编译 darwin-arm64 addon |
| DeepSeek API 连接失败（SSL 握手失败） | SAP 企业代理拦截 HTTPS 流量 | 尚未解决，需切换到无拦截的网络环境 |

**关键发现**：Cordis 插件解析器以配置文件（`~/.dsh/profiles/headless/cordis.yml`）所在目录为锚点，用 `import.meta.resolve(specifier)` 解析包名。外部插件必须安装到该目录的 `node_modules/` 下（或其祖先目录），而不是 workspace 的 `node_modules/`。

**新增文件**：

- `deepseek-harness/dsh-pbt.overlay.yml`：overlay 文件移至 `deepseek-harness/` 下（原在 `dsh-pbt/` 下），避免路径问题（但真正的解析器锚点是 `~/.dsh/profiles/headless/`）

**当前状态**：所有技术障碍已解决，唯一剩余阻塞是网络。在无企业代理的网络下，运行以下命令即可完成 E2E 测试：

```bash
cd deepseek-harness
NODE=/tmp/node-v24.22.3-darwin-arm64/bin/node
DEEPSEEK_API_KEY=<key> $NODE --import tsx/esm apps/cli/src/bin.ts headless \
  --patch dsh-pbt.overlay.yml \
  "use the run_pbt tool to test the add function. function code: def add(a, b): return a + b. requirements: should return the sum of two integers"
```

**下一步**

- [x] 在无代理网络下完成 E2E 测试（见 2026-11-29）
- [ ] 进阶功能：属性审查（`src/llm.ts` 新增 `reviewScript`）

---

### 2026-11-29

**E2E 完整测试通过**

在无代理网络下首次完整运行 `run_pbt` 工具，验证了 generate → execute 完整流程（无需 fix 轮次）。

**测试命令**：

```bash
cd deepseek-harness
DEEPSEEK_API_KEY=<key> /tmp/node-v24.22.3-darwin-arm64/bin/node \
  --import tsx/esm apps/cli/src/bin.ts headless \
  --patch dsh-pbt.overlay.yml \
  "use the run_pbt tool to test the add function. function code: def add(a, b): return a + b. requirements: should return the sum of two integers"
```

**测试结果**：

| 指标 | 值 |
|---|---|
| 状态 | `passed` ✓ |
| 生成属性数 | 5 |
| 修复轮数 | 0 |
| 执行时间 | 0.78s |

**LLM 生成的测试属性**：

| 属性 | 测试内容 |
|---|---|
| 定义 | `add(a, b) == a + b` |
| 交换律 | `add(a, b) == add(b, a)` |
| 加零恒等 | `add(a, 0) == a` 且 `add(0, a) == a` |
| 结合律 | `add(add(a, b), c) == add(a, add(b, c))` |
| 返回类型 | `isinstance(add(a, b), int)` |

**下一步**

- [ ] 进阶功能：属性审查（`src/llm.ts` 新增 `reviewScript`）
- [ ] 进阶功能：失败分类（`property_failed` 时区分代码 bug 还是属性写错）
