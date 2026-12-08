

# dsh-pbt

> 毕业设计：《大语言模型辅助的代码单元性质测试生成方法》
>
> 作者：Zichang Zhou

LLM 驱动的属性测试生成工具，作为 [DeepSeek Harness](../deepseek-harness) 插件运行。给定一个 Python 函数和需求描述，工具自动生成 Hypothesis 测试脚本、执行、在遇到运行错误时自动修复，最终返回结构化报告。

---

## 核心流程

```
用户：函数代码 + 需求描述
       ↓
  [生成] LLM 编写 Hypothesis 测试脚本
       ↓
  [执行] Python 子进程运行 pytest + Hypothesis
       ↓
   passed          → 返回报告
   property_failed → 返回报告（含反例）
   run_error       → LLM 修复脚本，重试（最多 3 轮）
```

---

## 项目结构

```
dsh-pbt/
  python/
    runner.py         执行测试脚本，返回 JSON 结果
  src/
    index.ts          Cordis 插件入口
    tool.ts           run_pbt 工具定义（generate → execute → fix 循环）
    llm.ts            DeepSeek API 调用（generateScript / fixScript）
    subprocess.ts     调用 runner.py 的 Node.js 封装
  fixtures/
    sample.py         实验用示例函数（add / buggy_sort / buggy_abs）
  dsh-pbt.overlay.yml Cordis overlay（供 dsh-harness 使用）
  DEVLOG.md           技术开发日志
  CHATLOG.md          与 AI 助手的对话记录
```

---

## 当前状态（2026-12-04）

### 已完成

| 功能 | 状态 |
|---|---|
| `runner.py`：三种结果（passed / property_failed / run_error）| ✓ |
| `subprocess.ts`：Node.js 调用 Python 子进程 | ✓ |
| `llm.ts`：generateScript + fixScript | ✓ |
| `tool.ts`：generate → execute → fix 循环（最多 3 轮）| ✓ |
| Cordis 插件接入 dsh-harness workspace | ✓ |
| 完整 E2E 验证（Node 24 + 真实 DeepSeek API）| ✓ |

**E2E 测试结果（2026-11-29）**：测试 `add(a, b) = a + b`，LLM 生成 5 个属性（定义、交换律、加零恒等、结合律、返回类型），全部通过，0 次修复，耗时 0.78s。

### 待完成

| 功能 | 计划时间 |
|---|---|
| 属性审查（`reviewScript`）：通过后检查属性是否遗漏 | 1 月底前 |
| 失败分类：区分「代码 bug」vs「属性写错了」 | 1 月底前 |
| 10 函数 × 3 组方案实验数据收集 | 2 月前 |
| 论文完整初稿 | 2027-02-28 |

---

## 安装与运行

### 环境要求

- Node.js 24.22.3+（`/tmp/node-v24.22.3-darwin-arm64/bin/node` 或系统安装）
- Python 3.x + `hypothesis` + `pytest`
- DeepSeek API key

### 运行方式

在 `deepseek-harness/` 目录下：

```bash
DEEPSEEK_API_KEY=<key> node --import tsx/esm apps/cli/src/bin.ts headless \
  --patch dsh-pbt.overlay.yml \
  "use the run_pbt tool to test the add function. function code: def add(a, b): return a + b. requirements: should return the sum of two integers"
```

### 安装依赖（首次）

```bash
# 1. 编译 workspace TypeScript 包
cd deepseek-harness
node --max-old-space-size=8192 ./node_modules/typescript/bin/tsc -p tsconfig.host.json

# 2. 编译 native addon
pnpm run build:native-system

# 3. 在 dsh 配置文件夹建立 symlink
ln -sf /path/to/dsh-pbt ~/.dsh/profiles/headless/node_modules/dsh-pbt
```

---

## 工具参数

工具名：`run_pbt`

| 参数 | 类型 | 说明 |
|---|---|---|
| `func_code` | string | 被测 Python 函数的完整源码 |
| `requirements` | string | 函数应满足的需求（自然语言） |

返回 JSON：

```json
{
  "status": "passed | property_failed | run_error",
  "summary": "pytest 统计行",
  "counterexample": { "raw": "...", "args": { "a": 0, "b": -1 } },
  "fix_rounds": 0,
  "versions": [{ "round": 0, "script": "...", "result": {...} }]
}
```

---

## 论文实验设计

### 三组对比方案

| 组别 | 做法 |
|---|---|
| A：一次性生成 | LLM 生成后不执行、不修复 |
| B：执行修复 | 生成后执行，有错自动修复 |
| C：完整流程 | B + 属性审查 + 失败分类 |

### 评价指标

可执行率 / 属性正确性 / 缺陷检出率 / 误报率 / 修复轮数 / Token 消耗
