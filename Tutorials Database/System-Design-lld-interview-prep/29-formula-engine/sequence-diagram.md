# Formula Engine — Sequence Diagrams

## 1. Parse + Eval

```mermaid
sequenceDiagram
    participant Caller
    participant Lex as Lexer
    participant Pars as Parser
    participant Eval
    participant Reg as Registry
    Caller->>Lex: tokenize("SUM(A1:A3)+B1")
    Lex-->>Caller: tokens
    Caller->>Pars: parse(tokens)
    Pars-->>Caller: AST
    Caller->>Eval: eval(AST, ctx)
    Eval->>Reg: lookup SUM
    Reg-->>Eval: SumFn
    Eval->>Eval: visit args → resolve cell refs
    Eval->>Eval: SumFn.call(args, ctx)
    Eval-->>Caller: value
```
