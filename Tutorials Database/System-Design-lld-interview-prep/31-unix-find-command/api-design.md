# Unix find — API

```ts
interface FindAPI {
  find(rootPath: string, filter: IFilter, sink: IOutputSink): void;
}
```

CLI parser builds the filter tree from arg list.
