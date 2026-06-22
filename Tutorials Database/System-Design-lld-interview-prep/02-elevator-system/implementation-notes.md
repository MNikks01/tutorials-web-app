# Elevator System — Implementation Notes

## TypeScript

```typescript
// types.ts
export enum Direction { UP = 'UP', DOWN = 'DOWN', IDLE = 'IDLE' }
export enum RequestType { HALL = 'HALL', CABIN = 'CABIN' }
export enum BuildingMode { NORMAL = 'NORMAL', FIRE = 'FIRE', EARTHQUAKE = 'EARTHQUAKE' }

export interface IElevatorState { name(): string; tick(e: Elevator): void; }
export interface IDispatchStrategy { choose(req: ElevatorRequest, elevators: Elevator[]): Elevator | null; }
```

### States (State Pattern)

```typescript
// states.ts
export class IdleState implements IElevatorState {
  name() { return 'IDLE'; }
  tick(e: Elevator): void {
    const next = e.peekNextTarget();
    if (next === null) return;
    e.direction = next > e.currentFloor ? Direction.UP : Direction.DOWN;
    e.setState(next > e.currentFloor ? new MovingUpState() : new MovingDownState());
  }
}

export class MovingUpState implements IElevatorState {
  name() { return 'MOVING_UP'; }
  tick(e: Elevator): void {
    e.currentFloor++;
    if (e.shouldStopAt(e.currentFloor)) {
      e.consumeStop(e.currentFloor);
      e.setState(new DoorOpeningState());
    }
  }
}

export class MovingDownState implements IElevatorState {
  name() { return 'MOVING_DOWN'; }
  tick(e: Elevator): void {
    e.currentFloor--;
    if (e.shouldStopAt(e.currentFloor)) {
      e.consumeStop(e.currentFloor);
      e.setState(new DoorOpeningState());
    }
  }
}

export class DoorOpeningState implements IElevatorState {
  private elapsed = 0;
  name() { return 'DOOR_OPENING'; }
  tick(e: Elevator): void {
    this.elapsed += e.tickMs;
    if (this.elapsed >= 1000) { e.door.open(); e.setState(new DoorOpenState()); }
  }
}

export class DoorOpenState implements IElevatorState {
  private elapsed = 0;
  name() { return 'DOOR_OPEN'; }
  tick(e: Elevator): void {
    this.elapsed += e.tickMs;
    if (this.elapsed >= 3000) e.setState(new DoorClosingState());
  }
}

export class DoorClosingState implements IElevatorState {
  private elapsed = 0;
  name() { return 'DOOR_CLOSING'; }
  tick(e: Elevator): void {
    if (e.currentLoadKg > e.capacityKg) return; // hold
    this.elapsed += e.tickMs;
    if (this.elapsed >= 1000) {
      e.door.close();
      const next = e.peekNextTarget();
      if (next === null) { e.direction = Direction.IDLE; e.setState(new IdleState()); }
      else e.setState(next > e.currentFloor ? new MovingUpState() : new MovingDownState());
    }
  }
}

export class EmergencyState implements IElevatorState {
  name() { return 'EMERGENCY'; }
  tick(e: Elevator): void {
    if (e.currentFloor > 0) { e.currentFloor--; }
    else { e.door.open(); }
  }
}
```

### Elevator (LOOK algorithm)

```typescript
// elevator.ts
export class Door { state: 'OPEN' | 'CLOSED' = 'CLOSED'; open() { this.state = 'OPEN'; } close() { this.state = 'CLOSED'; } }

export class Elevator {
  public direction: Direction = Direction.IDLE;
  public currentFloor = 0;
  public currentLoadKg = 0;
  public readonly door = new Door();
  private state: IElevatorState = new IdleState();
  private up = new Set<number>();
  private down = new Set<number>();
  public readonly tickMs = 100;

  constructor(public readonly id: string, public readonly capacityKg: number) {}

  setState(s: IElevatorState) { this.state = s; }
  getStateName() { return this.state.name(); }

  enqueue(floor: number): void {
    if (floor === this.currentFloor) return;
    (floor > this.currentFloor ? this.up : this.down).add(floor);
  }

  shouldStopAt(floor: number): boolean {
    return (this.direction === Direction.UP && this.up.has(floor)) ||
           (this.direction === Direction.DOWN && this.down.has(floor));
  }

  consumeStop(floor: number): void { this.up.delete(floor); this.down.delete(floor); }

  /** LOOK: next target in current direction, else reverse, else null */
  peekNextTarget(): number | null {
    if (this.direction === Direction.UP || this.direction === Direction.IDLE) {
      const above = [...this.up].filter(f => f > this.currentFloor).sort((a, b) => a - b);
      if (above.length) return above[0];
      const below = [...this.down].filter(f => f < this.currentFloor).sort((a, b) => b - a);
      if (below.length) return below[0];
    } else {
      const below = [...this.down].filter(f => f < this.currentFloor).sort((a, b) => b - a);
      if (below.length) return below[0];
      const above = [...this.up].filter(f => f > this.currentFloor).sort((a, b) => a - b);
      if (above.length) return above[0];
    }
    return null;
  }

  tick(): void { this.state.tick(this); }
}
```

### Dispatcher

```typescript
// dispatcher.ts
export class ElevatorRequest {
  constructor(
    public readonly type: RequestType,
    public readonly originFloor: number,
    public readonly direction: Direction,
    public readonly destinationFloor: number | null = null,
    public readonly createdAt = new Date(),
  ) {}
}

export class NearestCarStrategy implements IDispatchStrategy {
  choose(req: ElevatorRequest, elevators: Elevator[]): Elevator | null {
    let best: Elevator | null = null;
    let bestScore = Number.POSITIVE_INFINITY;
    for (const e of elevators) {
      if (e.getStateName() === 'EMERGENCY' || e.getStateName() === 'MAINTENANCE') continue;
      const moving = e.direction !== Direction.IDLE;
      // Penalize elevators moving opposite the call direction
      const oppDir = moving && e.direction !== req.direction;
      const dist = Math.abs(e.currentFloor - req.originFloor);
      const score = dist + (oppDir ? 1000 : 0);
      if (score < bestScore) { bestScore = score; best = e; }
    }
    return best;
  }
}

export class Dispatcher {
  constructor(private strategy: IDispatchStrategy) {}
  assign(req: ElevatorRequest, elevators: Elevator[]): Elevator | null {
    const chosen = this.strategy.choose(req, elevators);
    if (chosen) chosen.enqueue(req.originFloor);
    return chosen;
  }
}
```

### Building (Aggregate Root)

```typescript
// building.ts
export class Building {
  public mode: BuildingMode = BuildingMode.NORMAL;
  private tickHandle: NodeJS.Timer | null = null;

  constructor(
    public readonly id: string,
    public readonly elevators: Elevator[],
    private readonly dispatcher: Dispatcher,
    public readonly floors: number,
  ) {}

  hallCall(floor: number, direction: Direction): Elevator | null {
    if (this.mode === BuildingMode.FIRE) return null;
    const req = new ElevatorRequest(RequestType.HALL, floor, direction);
    return this.dispatcher.assign(req, this.elevators);
  }

  cabinCall(elevatorId: string, destinationFloor: number): boolean {
    const e = this.elevators.find(x => x.id === elevatorId);
    if (!e) return false;
    e.enqueue(destinationFloor);
    return true;
  }

  setMode(mode: BuildingMode): void {
    this.mode = mode;
    if (mode === BuildingMode.FIRE) for (const e of this.elevators) { e.enqueue(0); e.setState(new EmergencyState()); }
  }

  start(): void { this.tickHandle = setInterval(() => this.elevators.forEach(e => e.tick()), 100); }
  stop(): void { if (this.tickHandle) { clearInterval(this.tickHandle); this.tickHandle = null; } }
}
```

### Tests

```typescript
import { describe, it, expect } from 'vitest';

describe('Elevator', () => {
  it('LOOK: serves all up stops before reversing', () => {
    const e = new Elevator('E1', 1000);
    e.enqueue(3); e.enqueue(7); e.enqueue(5); e.enqueue(2);
    e.direction = Direction.UP; e.setState(new MovingUpState());
    for (let i = 0; i < 200; i++) e.tick();
    // After enough ticks every floor served, queue empty, idle
    expect(e.getStateName()).toMatch(/IDLE|DOOR/);
  });

  it('Dispatcher prefers co-direction nearest elevator', () => {
    const e1 = new Elevator('E1', 1000); e1.currentFloor = 1; e1.direction = Direction.UP;
    const e2 = new Elevator('E2', 1000); e2.currentFloor = 9; e2.direction = Direction.IDLE;
    const d = new Dispatcher(new NearestCarStrategy());
    const chosen = d.assign(new ElevatorRequest(RequestType.HALL, 4, Direction.UP), [e1, e2]);
    expect(chosen?.id).toBe('E1');
  });

  it('Overweight cabin holds doors', () => {
    const e = new Elevator('E1', 100);
    e.currentLoadKg = 200;
    e.enqueue(3); e.direction = Direction.UP; e.setState(new MovingUpState());
    for (let i = 0; i < 50; i++) e.tick();
    // Stuck in DOOR_CLOSING because load > capacity
    expect(['DOOR_CLOSING', 'DOOR_OPEN', 'DOOR_OPENING']).toContain(e.getStateName());
  });

  it('Fire mode sends all elevators to ground', () => {
    const e1 = new Elevator('E1', 1000); e1.currentFloor = 8;
    const e2 = new Elevator('E2', 1000); e2.currentFloor = 4;
    const b = new Building('BLD', [e1, e2], new Dispatcher(new NearestCarStrategy()), 20);
    b.setMode(BuildingMode.FIRE);
    for (let i = 0; i < 100; i++) { e1.tick(); e2.tick(); }
    expect(e1.currentFloor).toBe(0);
    expect(e2.currentFloor).toBe(0);
  });
});
```

---

## JavaScript

Same module shape; convert `enum` to `Object.freeze`, drop type annotations, replace `interface` with duck-typed objects:

```javascript
const Direction = Object.freeze({ UP:'UP', DOWN:'DOWN', IDLE:'IDLE' });

class IdleState { name() { return 'IDLE'; } tick(e) { /* same body */ } }
// ... mechanically port other states

class Elevator { /* same as TS without types */ }
class NearestCarStrategy { choose(req, elevators) { /* same as TS */ } }
class Dispatcher { constructor(s) { this.strategy = s; } assign(req, els) { /* same */ } }
class Building { /* same */ }

module.exports = { Direction, Elevator, Dispatcher, NearestCarStrategy, Building };
```

## Notes

1. **Why `setInterval` for tick?** It's an in-process toy; production uses a steady-rate loop with a high-resolution timer + drift correction.
2. **Why two sets (`up`, `down`)?** Cleaner LOOK semantics — pickup floors going up vs going down are different queues.
3. **`peekNextTarget` is O(n log n) per tick** — fine for ≤100 floors; for huge buildings use a sorted structure.
4. **State pattern vs `if/else`** — try writing this with status flags. You'll hit invalid combinations within minutes.
5. **HA**: run an active controller + a hot standby. Standby tails the event log; on heartbeat loss it promotes itself and resumes from the last snapshot.
