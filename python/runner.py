"""
PBT Runner: 执行 Hypothesis 测试脚本，返回结构化 JSON 结果。

用法:
  python runner.py <test_script_path>
  或通过 stdin 传入脚本内容:
  echo "..." | python runner.py --stdin
"""

import sys
import json
import subprocess
import tempfile
import os
import re
from pathlib import Path


def run_test_script(script: str) -> dict:
    """
    执行一段 pytest+hypothesis 测试脚本，返回结构化结果。

    返回结构:
    {
      "status": "passed" | "property_failed" | "run_error",
      "summary": "...",
      "counterexample": {...} | null,   # 属性失败时的反例
      "error": {...} | null,            # 运行错误（语法/导入/断言）
      "raw_output": "...",              # pytest 完整输出
    }
    """
    with tempfile.NamedTemporaryFile(
        mode='w', suffix='.py', delete=False, dir=tempfile.gettempdir()
    ) as f:
        f.write(script)
        tmp_path = f.name

    try:
        result = subprocess.run(
            [sys.executable, '-m', 'pytest', tmp_path, '-v', '--tb=short', '--no-header', '-q'],
            capture_output=True,
            text=True,
            timeout=30,
        )
        output = result.stdout + result.stderr
        return _parse_output(output, result.returncode)
    except subprocess.TimeoutExpired:
        return {
            'status': 'run_error',
            'summary': '测试执行超时（30秒）',
            'counterexample': None,
            'error': {'type': 'TimeoutError', 'message': 'Test execution timed out after 30s'},
            'raw_output': '',
        }
    finally:
        os.unlink(tmp_path)


def _parse_output(output: str, returncode: int) -> dict:
    """解析 pytest 输出，分类为三种结果。"""

    # 1. 运行成功
    if returncode == 0:
        return {
            'status': 'passed',
            'summary': _extract_summary(output),
            'counterexample': None,
            'error': None,
            'raw_output': output,
        }

    # 2. 属性失败（Hypothesis 找到反例）
    if any(marker in output for marker in ('Falsifying example', 'Failing test case', 'hypothesis.errors.Flaky')):
        return {
            'status': 'property_failed',
            'summary': _extract_summary(output),
            'counterexample': _extract_counterexample(output),
            'error': None,
            'raw_output': output,
        }

    # 3. 运行错误（语法错误、导入错误、断言错误等）
    error_info = _extract_error(output)
    return {
        'status': 'run_error',
        'summary': error_info.get('message', '测试脚本运行出错'),
        'counterexample': None,
        'error': error_info,
        'raw_output': output,
    }


def _extract_summary(output: str) -> str:
    """提取 pytest 末尾的统计行，如 '1 passed' 或 '1 failed'。"""
    for line in reversed(output.splitlines()):
        line = line.strip()
        if re.search(r'\d+ (passed|failed|error)', line):
            return line
    return output.splitlines()[-1].strip() if output.strip() else '(no output)'


def _extract_counterexample(output: str) -> dict | None:
    """
    从 Hypothesis 输出里提取反例。

    Hypothesis 输出格式示例:
      Falsifying example: test_foo(
          x=0,
          y=-1,
      )
    """
    match = re.search(
        r'(?:Falsifying example|Failing test case):\s*\w+\((.*?)\)',
        output,
        re.DOTALL,
    )
    if not match:
        return {'raw': '(could not parse counterexample)'}

    raw_args = match.group(1).strip()
    result = {'raw': raw_args, 'args': {}}

    # 解析 key=value 对
    for m in re.finditer(r'(\w+)\s*=\s*(.+?)(?:,\s*\n|,?\s*$)', raw_args, re.MULTILINE):
        key = m.group(1)
        value_str = m.group(2).strip().rstrip(',')
        try:
            result['args'][key] = json.loads(value_str)
        except json.JSONDecodeError:
            result['args'][key] = value_str

    return result


def _extract_error(output: str) -> dict:
    """提取错误类型和消息。"""
    error_patterns = [
        (r'(SyntaxError):\s*(.+)', 'SyntaxError'),
        (r'(ImportError):\s*(.+)', 'ImportError'),
        (r'(ModuleNotFoundError):\s*(.+)', 'ModuleNotFoundError'),
        (r'(NameError):\s*(.+)', 'NameError'),
        (r'(TypeError):\s*(.+)', 'TypeError'),
        (r'(AssertionError):\s*(.+)', 'AssertionError'),
        (r'(ERROR)\s+.+\n.*?(\w+Error[^\n]*)', 'UnknownError'),
    ]

    for pattern, error_type in error_patterns:
        m = re.search(pattern, output)
        if m:
            return {
                'type': m.group(1) if m.lastindex >= 1 else error_type,
                'message': m.group(2).strip() if m.lastindex >= 2 else m.group(0),
            }

    # 兜底：取最后一个非空行
    lines = [l.strip() for l in output.splitlines() if l.strip()]
    return {
        'type': 'UnknownError',
        'message': lines[-1] if lines else '(no error message)',
    }


if __name__ == '__main__':
    if '--stdin' in sys.argv:
        script = sys.stdin.read()
    elif len(sys.argv) >= 2:
        script = Path(sys.argv[1]).read_text()
    else:
        print('Usage: python runner.py <script.py> | --stdin', file=sys.stderr)
        sys.exit(1)

    result = run_test_script(script)
    print(json.dumps(result, ensure_ascii=False, indent=2))
