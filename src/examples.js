export const sample=`// Compute the first eight Fibonacci numbers.
fn fib(n: word): word {
    let a = 0;
    let b = 1;
    let i = 0;
    while i < n {
        let next = a + b;
        a = b;
        b = next;
        i = i + 1;
    }
    return a;
}

fn main() {
    let n = 0;
    while n < 8 {
        print(fib(n));
        putc(32);
        n = n + 1;
    }
    putc(10);
    return 0;
}
`;
export const asmSample=`; Add two words and print the result.
MOV R0, 21
MOV R1, 34
ADD R0, R1
CALL SYS_NUM
CALL SYS_NL
RET
`;
