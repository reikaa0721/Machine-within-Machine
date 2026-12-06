const hello=`
  MOV R0, message
  CALL SYS_STR
  RET
message: .string "你好！这里是 MWM-16。\\n"
`;

const fib=`
  MOV R4, 0
  MOV R5, 1
  MOV R6, 12
again: MOV R0, R4
  CALL SYS_NUM
  MOV R0, 32
  OUT TTY, R0
  MOV R0, R4
  ADD R0, R5
  MOV R4, R5
  MOV R5, R0
  SUB R6, 1
  JNZ again
  JMP SYS_NL
`;

const sort=`
  MOV R4, 5
outer: MOV R5, values
  MOV R6, R4
inner: LD R0, [R5]
  LD R1, [R5+1]
  CMP R0, R1
  JL keep
  ST [R5], R1
  ST [R5+1], R0
keep: ADD R5, 1
  SUB R6, 1
  JNZ inner
  SUB R4, 1
  JNZ outer
  MOV R5, values
  MOV R6, 6
show: LD R0, [R5]
  CALL SYS_NUM
  MOV R0, 32
  OUT TTY, R0
  ADD R5, 1
  SUB R6, 1
  JNZ show
  JMP SYS_NL
values: .word 29, 5, 17, 3, 42, 11
`;

const calc=`
  MOV R0, prompt
  CALL SYS_STR
  CALL readnum
  MOV R4, R1
  MOV R5, R0
  CALL readnum
  CMP R0, 10
  JNZ bad
  CMP R5, '+'
  JZ plus
  CMP R5, '-'
  JZ minus
  CMP R5, '*'
  JZ times
  CMP R5, '/'
  JNZ bad
  CMP R1, 0
  JZ bad
  DIV R4, R1
  JMP output
plus: ADD R4, R1
  JMP output
minus: SUB R4, R1
  JMP output
times: MUL R4, R1
output: MOV R0, R4
  CALL SYS_NUM
  JMP SYS_NL
readnum: MOV R1, 0
  MOV R6, 0
readmore: CALL SYS_KEY
  OUT TTY, R0
  CMP R0, 48
  JL endnum
  CMP R0, 58
  JGE endnum
  SUB R0, 48
  MUL R1, 10
  ADD R1, R0
  ADD R6, 1
  JMP readmore
endnum: CMP R6, 0
  JNZ have_digits
  MOV R0, 0
have_digits: RET
bad: MOV R0, invalid
  JMP SYS_STR
prompt: .string "calc> 输入 A+B、A-B、A*B 或 A/B，然后按回车。\\n"
invalid: .string "表达式无效或除数为零。\\n"
`;

const edit=`
  MOV R0, prompt
  CALL SYS_STR
  MOV R4, 0
  MOV R5, 0x8100
edit_read: CALL SYS_KEY
  CMP R0, 10
  JZ save
  CMP R0, 8
  JZ erase
  CMP R0, 32
  JNC edit_read
  CMP R4, 255
  JZ edit_read
  ST [R5], R0
  OUT TTY, R0
  ADD R4, 1
  ADD R5, 1
  JMP edit_read
erase: CMP R4, 0
  JZ edit_read
  SUB R4, 1
  SUB R5, 1
  MOV R0, 8
  OUT TTY, R0
  JMP edit_read
save: MOV R0, 0
  ST [R5], R0
  MOV R0, 0x8100
  CALL SYS_SAVE
  CALL SYS_NL
  MOV R0, saved
  JMP SYS_STR
prompt: .string "edit> 输入一行文字，按回车保存到 note.txt。\\n"
saved: .string "已保存 note.txt。\\n"
`;

const snake=`
  MOV R0, intro
  CALL SYS_STR
  MOV R0, 1
  OUT SCREEN_MODE, R0
  OUT SCREEN_CLEAR, R0
  MOV R4, 0
  MOV R5, 2
  MOV R6, 110
  MOV R7, 1
  MOV R0, 108
  ST [0x8200], R0
  MOV R0, 109
  ST [0x8201], R0
  ST [0x8202], R6
  MOV R1, SCREEN+108
  MOV R0, 111
  ST [R1], R0
  ST [R1+1], R0
  ST [R1+2], R0
  MOV R0, 114
  ST [0x8300], R0
  CALL place
next: CALL SYS_KEY
  CMP R0, 'q'
  JZ quit
  CMP R0, 'w'
  JZ up
  CMP R0, 's'
  JZ down
  CMP R0, 'a'
  JZ left
  CMP R0, 'd'
  JNZ next
  CMP R7, -1
  JZ move
  MOV R7, 1
  JMP move
up: CMP R7, 20
  JZ move
  MOV R7, -20
  JMP move
down: CMP R7, -20
  JZ move
  MOV R7, 20
  JMP move
left: CMP R7, 1
  JZ move
  MOV R7, -1
move: MOV R0, R6
  MOD R0, 20
  CMP R7, 1
  JNZ check_left
  CMP R0, 19
  JZ lost
check_left: CMP R7, -1
  JNZ step
  CMP R0, 0
  JZ lost
step: ADD R6, R7
  CMP R6, 240
  JC lost
  MOV R2, SCREEN
  ADD R2, R6
  LD R3, [R2]
  CMP R3, '*'
  JZ grow
  MOV R1, 0x8200
  ADD R1, R4
  LD R0, [R1]
  ADD R0, SCREEN
  MOV R1, 0
  ST [R0], R1
  ADD R4, 1
  AND R4, 255
  LD R3, [R2]
  CMP R3, 'o'
  JZ lost
grow: MOV R0, 'o'
  ST [R2], R0
  ADD R5, 1
  AND R5, 255
  MOV R0, 0x8200
  ADD R0, R5
  ST [R0], R6
  CMP R3, '*'
  JNZ next
  MOV R0, R5
  SUB R0, R4
  AND R0, 255
  CMP R0, 239
  JZ won
  LD R0, [0x8300]
  ADD R0, 53
  MOD R0, 240
  ST [0x8300], R0
  CALL place
  JMP next
place: LD R0, [0x8300]
find: MOV R1, SCREEN
  ADD R1, R0
  LD R2, [R1]
  CMP R2, 0
  JZ found
  ADD R0, 1
  MOD R0, 240
  JMP find
found: ST [0x8300], R0
  MOV R0, '*'
  ST [R1], R0
  RET
won: MOV R0, won_msg
  CALL SYS_STR
  JMP score
lost: MOV R0, lost_msg
  CALL SYS_STR
  JMP score
quit: MOV R0, quit_msg
  CALL SYS_STR
score: MOV R0, R5
  SUB R0, R4
  AND R0, 255
  SUB R0, 2
  CALL SYS_NUM
  CALL SYS_NL
  MOV R0, 0
  OUT SCREEN_MODE, R0
  RET
intro: .string "贪吃蛇 / WASD 每次移动一格，Q 退出。\\n"
won_msg: .string "已填满棋盘。得分："
lost_msg: .string "发生碰撞。得分："
quit_msg: .string "游戏结束。得分："
`;

export const apps=[
  {id:'hello',number:'01',title:'你好，世界',type:'输出',description:'观察一个字符如何从 ROM 写入终端。',source:hello},
  {id:'calc',number:'02',title:'四则计算器',type:'算术',description:'使用虚拟机的 ALU 对两个数进行四则运算。',source:calc},
  {id:'sort',number:'03',title:'冒泡排序',type:'算法',description:'在 RAM 中原地排序六个数，并在终端查看升序结果。',source:sort},
  {id:'fib',number:'04',title:'斐波那契数列',type:'数列',description:'用原生指令计算斐波那契数列的前十二项。',source:fib},
  {id:'edit',number:'05',title:'便笺编辑器',type:'存储',description:'编辑一行文本并保存到可持久化的虚拟磁盘。',source:edit},
  {id:'snake',number:'06',title:'贪吃蛇',type:'游戏',description:'在 20 × 12 格的内存映射字符屏上移动。',source:snake}
];
