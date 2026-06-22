# Phone Directory — API

```ts
class PhoneDirectory {
  constructor(maxNumbers: number);
  get(): number;          // returns -1 if exhausted
  check(number: number): boolean;
  release(number: number): void;
}
```
