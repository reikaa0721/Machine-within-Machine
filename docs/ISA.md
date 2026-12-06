# MWM-16 指令集手册

每条指令占两个 16 位字，第一字格式为 `opcode[15:8] | A[7:5] | B[4:2] | mode[1:0]`，第二字为完整参数。PC 以字为单位。在正常执行结束时默认为 PC + 2，分支或调用可覆盖。内存地址加法按 16 位回绕。

| 模式 | 语法 | 解释 |
|---|---|---|
| 00 | 123、label | 立即字，用于算术、分支、端口及 PUSH |
| 01 | Rb | 来自寄存器 B |
| 10 | [label] | 直接地址，由第二字给出 |
| 11 | [Rb+offset] | B 寄存器与第二字相加 |

A 对应表中的 `Ra`。算术、逻辑、跳转目标、端口和 PUSH 都用立即数或寄存器。LD、ST、LEA 要求内存形式。无显式参数的编码字段由汇编器填 0。

| Hex | 助记符 | 语义 |
|---|---|---|
| 00 | NOP | 空操作 |
| 01 | MOV Ra, v | 复制 v |
| 02 | LD Ra, [addr] | 总线读 |
| 03 | ST [addr], Ra | 总线写 |
| 04 | ADD Ra, v | Ra + v |
| 05 | SUB Ra, v | Ra − v |
| 06 | MUL Ra, v | 无符号乘法的低字 |
| 07 | DIV Ra, v | 无符号整数商 |
| 08 | MOD Ra, v | 无符号余数 |
| 09 | AND Ra, v | 按位与 |
| 0A | OR Ra, v | 按位或 |
| 0B | XOR Ra, v | 按位异或 |
| 0C | NOT Ra | 按位取反 |
| 0D | SHL Ra, v | 左移 v 的低四位 |
| 0E | SHR Ra, v | 逻辑右移 v 的低四位 |
| 0F | CMP Ra, v | 计算减法标志，不改 Ra |
| 10 | JMP target | 无条件跳转 |
| 11 | JZ target | Z = 1 |
| 12 | JNZ target | Z = 0 |
| 13 | JL target | N XOR V = 1，有符号小于 |
| 14 | JGE target | N XOR V = 0，有符号大于等于 |
| 15 | JC target | C = 1 |
| 16 | JNC target | C = 0 |
| 17 | PUSH v | SP 减一并写入栈 |
| 18 | POP Ra | 读取栈顶并将 SP 加一 |
| 19 | CALL target | 压入下一条指令地址，跳转 |
| 1A | RET | 弹出返回地址并跳转 |
| 1B | IN Ra, port | 以 I/O 控制信号读地址 |
| 1C | OUT port, Ra | 以 I/O 控制信号写地址 |
| 1D | WAIT | 提交后等待键盘队列非空 |
| 1E | HALT | 提交后停机 |
| 1F | TRAP v | 报告带立即字或寄存器字的异常，停机 |
| 20 | LEA Ra, [addr] | 生成有效地址 |
| 21 | GETSP Ra | 复制当前 SP |

ADD 至 CMP 更新标志。FLAGS bit 0、1、2、3 分别为 Z、C、N、V。Z 表示结果为零，N 是最高位，C 表示加法进位、减法无借位、乘法高字非零或移位最后移出的位。V 对加、减、比较表示有符号溢出。其它操作清 C/V，非算术指令保留 FLAGS。移位距离为 0 时 C = 0。除零在写回前触发故障。

示例 `ADD R2, R3` 为 `044D 0000`。 `LD R4, [R7-1]` 为 `029F FFFF`。栈溢出、下溢、非法操作码、无效寻址、奇地址指令和未映射写入均会停机并保留故障上下文。
