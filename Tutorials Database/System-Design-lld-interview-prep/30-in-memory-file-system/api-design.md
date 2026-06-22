# In-Memory FS (slim) — API

```ts
interface FileSystem {
  ls(path: string): string[];
  mkdir(path: string): void;
  addContentToFile(path: string, content: string): void;
  readContentFromFile(path: string): string;
}
```
