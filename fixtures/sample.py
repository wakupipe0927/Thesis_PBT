# 被测函数示例，用于验证 runner 的三种结果

# ── 情况一：正确实现，测试应该通过 ──────────────────────────
def add(a: int, b: int) -> int:
    return a + b


# ── 情况二：有 bug 的实现，测试应该发现反例 ──────────────────
def buggy_sort(lst: list) -> list:
    """排序有 bug：直接返回原列表，没有真正排序。"""
    return lst


# ── 情况三：另一个有 bug 的实现 ──────────────────────────────
def buggy_abs(x: int) -> int:
    """绝对值有 bug：负数时返回错误结果。"""
    if x < -100:
        return x   # bug：应该返回 -x
    return abs(x)
