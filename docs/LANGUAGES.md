# 汇编与 Loom

## 汇编

工具使用两遍汇编。第一遍计算地址、定义标签，第二遍解析操作数、生成机器码和地址到源码行的对应。助记符和符号大小写等价。分号引入注释，双引号包住字符串。常量接受十进制、0x 十六进制、0b 二进制、单字符或符号，以及简单的加减表达式。

| 指令 | 示例 |
|---|---|
| 定义立即符号 | `.equ COUNT, 7` |
| 放入字数据 | `.word 1, 2, COUNT` |
| 放入 NUL 结尾的 UTF-16 数据 | `.string "hello\n"` |
| 预留并清零 | `.space 8` |
| 前移到绝对位置 | `.org 0x2100` |

用户工作台默认起点为 0x2000。OS 执行 CALL 进入应用。用 RET 返回，HALT 则停止 CPU。用 `CALL SYS_NUM` 输出 R0 的无符号十进制值，`CALL SYS_NL` 输出换行。

```asm
MOV R0, 21
ADD R0, 34
CALL SYS_NUM
CALL SYS_NL
RET
```

## Loom

Loom 包含三个静态类型。 `word` 是 16 位字，`bool` 是 0/1，`str` 是指向 NUL 结尾常量的字地址。变量从初始化器推断类型，亦可加声明。函数参数和返回类型默认是 word。没有显式返回值的 word/bool 函数返回零。str 函数要求每条路径返回。入口须为无参数的 `main`。

```text
fn square(x: word): word {
    return x * x;
}

fn main() {
    let n = 0;
    while n < 5 {
        print(square(n));
        putc(10);
        n = n + 1;
    }
    return 0;
}
```

- 普通局部变量保存在函数栈帧，具有块作用域。内层声明可遮蔽外层变量。函数参数从左到右压栈，结果用 R0 返回。R7 保存帧基址，调用者回收参数。支持递归。
- `if expression { ... } else { ... }` 和 `while expression { ... }` 要求 bool 条件。`&&` 和 `||` 短路。
- 加减乘及按位运算按 16 位回绕，除法和取模按无符号计算，关系比较按二进制补码解释。除零由 CPU 停机。括号覆盖运算优先级。
- `print(value)` 输出 word、bool 或 str。`putc(word)` 写一个字符。`key()` 等待并返回键盘字符。`clock()` 读取定时器低字。
- 编译步骤为 tokens、AST、作用域与类型检查、汇编生成、两遍汇编和镜像加载。汇编行及 AST 节点带有原始源码位置。编译错误以行和列定位。

Loom 目前以字和字符串常量为内存单位，扩展数组、堆及带符号除法前需要明确相应的新语义。
