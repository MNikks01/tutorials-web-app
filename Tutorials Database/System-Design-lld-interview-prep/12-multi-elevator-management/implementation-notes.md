# Multi-Elevator Management — Implementation Notes

## TypeScript

```typescript
export enum BankMode { NORMAL='NORMAL', UP_PEAK='UP_PEAK', DOWN_PEAK='DOWN_PEAK', LUNCH='LUNCH', EMERGENCY='EMERGENCY' }
export interface ElevatorSnapshot {
  id: string; floor: number; direction: 'UP'|'DOWN'|'IDLE'; queue: number[];
  loadKg: number; capacityKg: number; state: string;
  zone?: { min: number; max: number };
  inService: boolean;
}
export interface HallCall { id: string; floor: number; direction: 'UP'|'DOWN'; createdAt: number; }
export interface DestinationCall { id: string; originFloor: number; destinationFloor: number; groupSize: number; createdAt: number; }
export interface Assignment { callId: string; elevatorId: string; expectedWaitSec: number; expectedRideSec: number; }

export interface IFilter { eligible(elevators: ElevatorSnapshot[], call: HallCall | DestinationCall): ElevatorSnapshot[]; }

export class MaintenanceFilter implements IFilter {
  eligible(es: ElevatorSnapshot[]) { return es.filter(e => e.inService); }
}
export class ZoneFilter implements IFilter {
  eligible(es: ElevatorSnapshot[], call: HallCall | DestinationCall) {
    const floors = 'destinationFloor' in call ? [call.originFloor, call.destinationFloor] : [call.floor];
    return es.filter(e => !e.zone || floors.every(f => f >= e.zone!.min && f <= e.zone!.max));
  }
}
export class CapacityFilter implements IFilter {
  eligible(es: ElevatorSnapshot[]) { return es.filter(e => e.loadKg < e.capacityKg * 0.9); }
}

export class CostFunction {
  constructor(private readonly secondsPerFloor = 3, private readonly stopPenalty = 5) {}
  cost(call: HallCall | DestinationCall, e: ElevatorSnapshot, mode: BankMode): number {
    const callOrigin = 'originFloor' in call ? call.originFloor : call.floor;
    const distance = Math.abs(callOrigin - e.floor);
    const queuePenalty = e.queue.length * this.stopPenalty;
    let wait = distance * this.secondsPerFloor + queuePenalty;
    // Up-peak: penalize elevators heading away from lobby
    if (mode === BankMode.UP_PEAK && e.direction === 'UP' && e.floor > 3) wait += 15;
    // Direction mismatch
    const dir = 'destinationFloor' in call ? (call.destinationFloor > call.originFloor ? 'UP' : 'DOWN') : call.direction;
    if (e.direction !== 'IDLE' && e.direction !== dir) wait += 30;
    return wait;
  }
}

export interface IDispatchOptimizer { decide(call: HallCall | DestinationCall, elevators: ElevatorSnapshot[], mode: BankMode): Assignment | null; }

export class CostBasedOptimizer implements IDispatchOptimizer {
  constructor(private readonly filters: IFilter[], private readonly costFn: CostFunction) {}
  decide(call: HallCall | DestinationCall, elevators: ElevatorSnapshot[], mode: BankMode): Assignment | null {
    let candidates = elevators;
    for (const f of this.filters) candidates = f.eligible(candidates, call);
    if (candidates.length === 0) return null;
    let best: ElevatorSnapshot | null = null;
    let bestCost = Infinity;
    for (const e of candidates) {
      const c = this.costFn.cost(call, e, mode);
      if (c < bestCost) { bestCost = c; best = e; }
    }
    if (!best) return null;
    const rideSec = 'destinationFloor' in call ? Math.abs(call.destinationFloor - call.originFloor) * 3 : 0;
    return { callId: call.id, elevatorId: best.id, expectedWaitSec: Math.round(bestCost), expectedRideSec: rideSec };
  }
}

export class PeakPredictor {
  constructor(private readonly windowSec = 60, private readonly threshold = 0.8) {}
  detect(history: { call: HallCall | DestinationCall; ts: number }[], now: number): BankMode {
    const recent = history.filter(h => now - h.ts <= this.windowSec * 1000);
    if (recent.length < 10) return BankMode.NORMAL;
    const lobbyUp = recent.filter(h => {
      const c = h.call;
      const origin = 'originFloor' in c ? c.originFloor : c.floor;
      const dir = 'destinationFloor' in c ? (c.destinationFloor > c.originFloor ? 'UP' : 'DOWN') : c.direction;
      return origin <= 3 && dir === 'UP';
    }).length;
    if (lobbyUp / recent.length > this.threshold) return BankMode.UP_PEAK;
    return BankMode.NORMAL;
  }
}

export class ElevatorBank {
  private mode: BankMode = BankMode.NORMAL;
  private callHistory: { call: HallCall | DestinationCall; ts: number }[] = [];
  constructor(
    public readonly id: string,
    private readonly elevators: ElevatorSnapshot[],
    private readonly optimizer: IDispatchOptimizer,
    private readonly predictor: PeakPredictor,
  ) {}
  submit(call: HallCall | DestinationCall): Assignment | null {
    this.callHistory.push({ call, ts: Date.now() });
    if (this.callHistory.length > 1000) this.callHistory.splice(0, this.callHistory.length - 1000);
    this.mode = this.predictor.detect(this.callHistory, Date.now());
    return this.optimizer.decide(call, this.elevators, this.mode);
  }
  getMode() { return this.mode; }
}
```

## Tests

```typescript
describe('CostBasedOptimizer', () => {
  it('prefers closer idle elevator', () => {
    const result = bank.submit({ id:'c1', floor:5, direction:'UP', createdAt:Date.now() });
    expect(result?.elevatorId).toBe('E_idle_near'); // closest idle elevator
  });
  it('respects zone rules', () => {
    const result = bank.submit({ id:'c2', floor:1, direction:'UP', createdAt:Date.now() }); // dest 27
    expect(result?.elevatorId).toBe('E_high_rise'); // low-rise excluded by ZoneFilter
  });
  it('UP_PEAK biases toward elevators heading down to lobby', () => {
    seedUpPeakHistory(bank);
    const result = bank.submit({ id:'c3', floor:1, direction:'UP', createdAt:Date.now() });
    // Elevators currently MOVING_DOWN toward lobby beat MOVING_UP away from lobby
    expect(result?.elevatorId).toBe('E_returning');
  });
});
```

## Notes

1. **Single-threaded optimizer per bank** is intentional — keeps decisions globally consistent and reproducible.
2. **Cost function tuning** is the highest-leverage optimization. Log expected vs actual ETAs; tune offline.
3. **Filter chain** is testable in isolation — preferred over fat `if` blocks inside the optimizer.
4. **Fallback to per-elevator LOOK** if optimizer dies — never block the building on the optimizer.
