# Parking Lot — Implementation Notes

Reference implementations in **TypeScript** (canonical) and **JavaScript (Node.js)** (mechanical port).

---

## TypeScript

### Types & Enums

```typescript
// types.ts
export enum VehicleType { MOTORCYCLE = 'MOTORCYCLE', CAR = 'CAR', TRUCK = 'TRUCK', EV = 'EV' }
export enum SpotType    { MOTORCYCLE = 'MOTORCYCLE', COMPACT = 'COMPACT', LARGE = 'LARGE', ELECTRIC = 'ELECTRIC' }
export enum SpotStatus  { AVAILABLE = 'AVAILABLE', RESERVED = 'RESERVED', OCCUPIED = 'OCCUPIED', OUT_OF_SERVICE = 'OUT_OF_SERVICE' }
export enum TicketStatus { ACTIVE = 'ACTIVE', PAID = 'PAID', LOST = 'LOST', LOST_PAID = 'LOST_PAID', CANCELLED = 'CANCELLED' }
export enum PaymentMethod { CASH = 'CASH', CARD = 'CARD', UPI = 'UPI', WALLET = 'WALLET' }

export interface Money { amount: number; currency: 'INR' | 'USD' | 'EUR'; }
```

### Domain Entities

```typescript
// vehicle.ts
export abstract class Vehicle {
  constructor(public readonly licensePlate: string, public readonly type: VehicleType) {}
}
export class Motorcycle extends Vehicle { constructor(p: string) { super(p, VehicleType.MOTORCYCLE); } }
export class Car        extends Vehicle { constructor(p: string) { super(p, VehicleType.CAR); } }
export class Truck      extends Vehicle { constructor(p: string) { super(p, VehicleType.TRUCK); } }
export class ElectricCar extends Vehicle { constructor(p: string) { super(p, VehicleType.EV); } }
```

```typescript
// parking-spot.ts
export abstract class ParkingSpot {
  public status: SpotStatus = SpotStatus.AVAILABLE;
  public currentVehicle: Vehicle | null = null;
  public reservedAt: Date | null = null;
  public version = 0;

  constructor(public readonly id: string, public readonly type: SpotType, public readonly floorNumber: number) {}

  abstract canFit(vehicleType: VehicleType): boolean;

  reserve(v: Vehicle): boolean {
    if (this.status !== SpotStatus.AVAILABLE) return false;
    if (!this.canFit(v.type)) return false;
    this.status = SpotStatus.RESERVED;
    this.currentVehicle = v;
    this.reservedAt = new Date();
    this.version++;
    return true;
  }

  confirmEntry(): void {
    if (this.status !== SpotStatus.RESERVED) throw new Error('Spot not reserved');
    this.status = SpotStatus.OCCUPIED;
    this.version++;
  }

  release(): void {
    this.status = SpotStatus.AVAILABLE;
    this.currentVehicle = null;
    this.reservedAt = null;
    this.version++;
  }
}

export class MotorcycleSpot extends ParkingSpot {
  constructor(id: string, fn: number) { super(id, SpotType.MOTORCYCLE, fn); }
  canFit(t: VehicleType) { return t === VehicleType.MOTORCYCLE; }
}
export class CompactSpot extends ParkingSpot {
  constructor(id: string, fn: number) { super(id, SpotType.COMPACT, fn); }
  canFit(t: VehicleType) { return t === VehicleType.MOTORCYCLE || t === VehicleType.CAR; }
}
export class LargeSpot extends ParkingSpot {
  constructor(id: string, fn: number) { super(id, SpotType.LARGE, fn); }
  canFit(_t: VehicleType) { return true; }
}
export class ElectricSpot extends ParkingSpot {
  constructor(id: string, fn: number, public readonly chargerType: 'TYPE2' | 'CCS') {
    super(id, SpotType.ELECTRIC, fn);
  }
  canFit(t: VehicleType) { return t === VehicleType.EV; }
}
```

### Strategies

```typescript
// strategies.ts
export interface ISpotAllocationStrategy {
  findSpot(floors: ParkingFloor[], vehicleType: VehicleType): ParkingSpot | null;
}

export class FirstAvailableStrategy implements ISpotAllocationStrategy {
  findSpot(floors: ParkingFloor[], vehicleType: VehicleType): ParkingSpot | null {
    for (const f of floors) {
      const s = f.spots.find(s => s.status === SpotStatus.AVAILABLE && s.canFit(vehicleType));
      if (s) return s;
    }
    return null;
  }
}

export class NearestToEntryStrategy implements ISpotAllocationStrategy {
  constructor(private readonly entryFloor: number) {}
  findSpot(floors: ParkingFloor[], vehicleType: VehicleType): ParkingSpot | null {
    const sorted = [...floors].sort(
      (a, b) => Math.abs(a.floorNumber - this.entryFloor) - Math.abs(b.floorNumber - this.entryFloor)
    );
    for (const f of sorted) {
      const s = f.spots.find(s => s.status === SpotStatus.AVAILABLE && s.canFit(vehicleType));
      if (s) return s;
    }
    return null;
  }
}

export interface IPricingStrategy {
  computeFee(entryAt: Date, exitAt: Date, spotType: SpotType): Money;
}

export class FlatHourlyPricing implements IPricingStrategy {
  constructor(private readonly rates: Record<SpotType, number>, private readonly currency: 'INR' | 'USD' = 'INR') {}
  computeFee(entryAt: Date, exitAt: Date, spotType: SpotType): Money {
    const ms = exitAt.getTime() - entryAt.getTime();
    const hours = Math.max(1, Math.ceil(ms / 3_600_000));
    return { amount: hours * this.rates[spotType], currency: this.currency };
  }
}
```

### Aggregate Root

```typescript
// parking-lot.ts
import { Mutex } from 'async-mutex'; // npm install async-mutex

export class ParkingFloor {
  constructor(public readonly floorNumber: number, public readonly spots: ParkingSpot[]) {}
}

export class Ticket {
  public exitAt: Date | null = null;
  public status: TicketStatus = TicketStatus.ACTIVE;
  public fee: Money | null = null;
  constructor(
    public readonly id: string,
    public readonly vehicle: Vehicle,
    public readonly spot: ParkingSpot,
    public readonly entryAt: Date = new Date(),
  ) {}
}

export class ParkingLot {
  private readonly mutex = new Mutex();          // in-process; prod uses DB CAS
  private readonly tickets = new Map<string, Ticket>();

  constructor(
    public readonly id: string,
    public readonly floors: ParkingFloor[],
    private readonly allocator: ISpotAllocationStrategy,
    private readonly pricing: IPricingStrategy,
  ) {}

  async issueTicket(vehicle: Vehicle): Promise<Ticket> {
    return this.mutex.runExclusive(() => {
      const spot = this.allocator.findSpot(this.floors, vehicle.type);
      if (!spot) throw new LotFullError(vehicle.type);
      const reserved = spot.reserve(vehicle);
      if (!reserved) throw new SpotConflictError(spot.id);
      spot.confirmEntry();
      const ticket = new Ticket(generateId(), vehicle, spot);
      this.tickets.set(ticket.id, ticket);
      return ticket;
    });
  }

  async processExit(ticketId: string, _paymentMethod: PaymentMethod): Promise<{ ticket: Ticket; fee: Money }> {
    return this.mutex.runExclusive(() => {
      const ticket = this.tickets.get(ticketId);
      if (!ticket) throw new TicketNotFoundError(ticketId);
      if (ticket.status !== TicketStatus.ACTIVE) throw new TicketNotActiveError(ticketId);
      const exitAt = new Date();
      const fee = this.pricing.computeFee(ticket.entryAt, exitAt, ticket.spot.type);
      ticket.exitAt = exitAt;
      ticket.fee = fee;
      ticket.status = TicketStatus.PAID;
      ticket.spot.release();
      return { ticket, fee };
    });
  }

  getAvailabilityByType(): Record<SpotType, number> {
    const out: Record<SpotType, number> = {
      [SpotType.MOTORCYCLE]: 0, [SpotType.COMPACT]: 0, [SpotType.LARGE]: 0, [SpotType.ELECTRIC]: 0
    };
    for (const f of this.floors)
      for (const s of f.spots)
        if (s.status === SpotStatus.AVAILABLE) out[s.type]++;
    return out;
  }
}

export class LotFullError extends Error { constructor(t: VehicleType) { super(`No spot for ${t}`); } }
export class SpotConflictError extends Error { constructor(id: string) { super(`Spot ${id} not reservable`); } }
export class TicketNotFoundError extends Error { constructor(id: string) { super(`Ticket ${id} not found`); } }
export class TicketNotActiveError extends Error { constructor(id: string) { super(`Ticket ${id} not active`); } }

function generateId(): string { return 'tkt_' + Math.random().toString(36).slice(2, 14); }
```

### Production Persistence Layer (Sketch)

Replace the in-memory mutex with a DB CAS update:

```typescript
async allocate(lotId: string, vehicleType: VehicleType, ticketId: string): Promise<string> {
  const sql = `
    WITH candidate AS (
      SELECT id FROM spots
      WHERE lot_id = $1 AND status='AVAILABLE' AND spot_type = ANY($2)
      ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED
    )
    UPDATE spots SET status='RESERVED', reserved_at=now(), current_ticket=$3, version=version+1
    FROM candidate WHERE spots.id = candidate.id
    RETURNING spots.id`;
  const { rows } = await pg.query(sql, [lotId, compatibleSpotTypes(vehicleType), ticketId]);
  if (rows.length === 0) throw new LotFullError(vehicleType);
  return rows[0].id;
}
```

### Tests

```typescript
// parking-lot.spec.ts
import { describe, it, expect } from 'vitest';

describe('ParkingLot', () => {
  function makeLot(spotCounts: Partial<Record<SpotType, number>>): ParkingLot {
    const spots: ParkingSpot[] = [];
    let i = 0;
    for (const [t, n] of Object.entries(spotCounts)) {
      for (let k = 0; k < n; k++) {
        i++;
        const id = `S${i}`;
        spots.push(
          t === SpotType.MOTORCYCLE ? new MotorcycleSpot(id, 1) :
          t === SpotType.COMPACT    ? new CompactSpot(id, 1)   :
          t === SpotType.LARGE      ? new LargeSpot(id, 1)     :
                                      new ElectricSpot(id, 1, 'TYPE2'));
      }
    }
    return new ParkingLot('L1', [new ParkingFloor(1, spots)],
      new FirstAvailableStrategy(),
      new FlatHourlyPricing({
        [SpotType.MOTORCYCLE]: 20, [SpotType.COMPACT]: 40, [SpotType.LARGE]: 60, [SpotType.ELECTRIC]: 50,
      }, 'INR'));
  }

  it('issues a ticket for a car when compact spots are available', async () => {
    const lot = makeLot({ [SpotType.COMPACT]: 1 });
    const t = await lot.issueTicket(new Car('MH12AB1234'));
    expect(t.spot.type).toBe(SpotType.COMPACT);
    expect(t.status).toBe(TicketStatus.ACTIVE);
  });

  it('rejects when no compatible spot', async () => {
    const lot = makeLot({ [SpotType.MOTORCYCLE]: 1 });
    await expect(lot.issueTicket(new Truck('MH12AB1234'))).rejects.toBeInstanceOf(LotFullError);
  });

  it('two concurrent allocations on 1 spot → exactly one succeeds', async () => {
    const lot = makeLot({ [SpotType.COMPACT]: 1 });
    const [a, b] = await Promise.allSettled([
      lot.issueTicket(new Car('PL1')),
      lot.issueTicket(new Car('PL2')),
    ]);
    const successes = [a, b].filter(r => r.status === 'fulfilled').length;
    expect(successes).toBe(1);
  });

  it('computes fee rounding up partial hours', async () => {
    const lot = makeLot({ [SpotType.COMPACT]: 1 });
    const t = await lot.issueTicket(new Car('PL'));
    // Simulate 1h 1m stay
    (t as any).entryAt = new Date(Date.now() - 3_660_000);
    const { fee } = await lot.processExit(t.id, PaymentMethod.CARD);
    expect(fee.amount).toBe(80); // 2h × 40
  });

  it('processExit releases the spot', async () => {
    const lot = makeLot({ [SpotType.COMPACT]: 1 });
    const t = await lot.issueTicket(new Car('PL'));
    await lot.processExit(t.id, PaymentMethod.CARD);
    expect(lot.getAvailabilityByType()[SpotType.COMPACT]).toBe(1);
  });

  it('double-exit rejects', async () => {
    const lot = makeLot({ [SpotType.COMPACT]: 1 });
    const t = await lot.issueTicket(new Car('PL'));
    await lot.processExit(t.id, PaymentMethod.CARD);
    await expect(lot.processExit(t.id, PaymentMethod.CARD)).rejects.toBeInstanceOf(TicketNotActiveError);
  });
});
```

---

## JavaScript (Node.js)

Same shape, no type annotations, JSDoc on the public surface.

```javascript
// parking-lot.js
const { Mutex } = require('async-mutex');

const VehicleType = Object.freeze({ MOTORCYCLE:'MOTORCYCLE', CAR:'CAR', TRUCK:'TRUCK', EV:'EV' });
const SpotType    = Object.freeze({ MOTORCYCLE:'MOTORCYCLE', COMPACT:'COMPACT', LARGE:'LARGE', ELECTRIC:'ELECTRIC' });
const SpotStatus  = Object.freeze({ AVAILABLE:'AVAILABLE', RESERVED:'RESERVED', OCCUPIED:'OCCUPIED', OUT_OF_SERVICE:'OUT_OF_SERVICE' });
const TicketStatus= Object.freeze({ ACTIVE:'ACTIVE', PAID:'PAID', LOST:'LOST', LOST_PAID:'LOST_PAID', CANCELLED:'CANCELLED' });

class Vehicle { constructor(plate, type) { this.licensePlate = plate; this.type = type; } }
class Car        extends Vehicle { constructor(p) { super(p, VehicleType.CAR); } }
class Motorcycle extends Vehicle { constructor(p) { super(p, VehicleType.MOTORCYCLE); } }
class Truck      extends Vehicle { constructor(p) { super(p, VehicleType.TRUCK); } }

class ParkingSpot {
  constructor(id, type, floorNumber) {
    this.id = id; this.type = type; this.floorNumber = floorNumber;
    this.status = SpotStatus.AVAILABLE; this.currentVehicle = null; this.version = 0;
  }
  canFit(_t) { throw new Error('abstract'); }
  reserve(v) {
    if (this.status !== SpotStatus.AVAILABLE || !this.canFit(v.type)) return false;
    this.status = SpotStatus.RESERVED; this.currentVehicle = v; this.version++; return true;
  }
  confirmEntry() { if (this.status !== SpotStatus.RESERVED) throw new Error('not reserved'); this.status = SpotStatus.OCCUPIED; this.version++; }
  release() { this.status = SpotStatus.AVAILABLE; this.currentVehicle = null; this.version++; }
}
class MotorcycleSpot extends ParkingSpot { constructor(id, fn) { super(id, SpotType.MOTORCYCLE, fn); } canFit(t) { return t === VehicleType.MOTORCYCLE; } }
class CompactSpot    extends ParkingSpot { constructor(id, fn) { super(id, SpotType.COMPACT, fn); }    canFit(t) { return t === VehicleType.CAR || t === VehicleType.MOTORCYCLE; } }
class LargeSpot      extends ParkingSpot { constructor(id, fn) { super(id, SpotType.LARGE, fn); }      canFit(_t) { return true; } }
class ElectricSpot   extends ParkingSpot { constructor(id, fn) { super(id, SpotType.ELECTRIC, fn); }   canFit(t) { return t === VehicleType.EV; } }

class FirstAvailableStrategy {
  findSpot(floors, vehicleType) {
    for (const f of floors) {
      const s = f.spots.find(s => s.status === SpotStatus.AVAILABLE && s.canFit(vehicleType));
      if (s) return s;
    }
    return null;
  }
}
class FlatHourlyPricing {
  constructor(rates, currency = 'INR') { this.rates = rates; this.currency = currency; }
  computeFee(entryAt, exitAt, spotType) {
    const hours = Math.max(1, Math.ceil((exitAt - entryAt) / 3600000));
    return { amount: hours * this.rates[spotType], currency: this.currency };
  }
}

class Ticket {
  constructor(id, vehicle, spot, entryAt = new Date()) {
    this.id = id; this.vehicle = vehicle; this.spot = spot; this.entryAt = entryAt;
    this.exitAt = null; this.status = TicketStatus.ACTIVE; this.fee = null;
  }
}

class ParkingLot {
  constructor(id, floors, allocator, pricing) {
    this.id = id; this.floors = floors; this.allocator = allocator; this.pricing = pricing;
    this.mutex = new Mutex(); this.tickets = new Map();
  }
  async issueTicket(vehicle) {
    return this.mutex.runExclusive(() => {
      const spot = this.allocator.findSpot(this.floors, vehicle.type);
      if (!spot) { const e = new Error(`No spot for ${vehicle.type}`); e.code = 'LOT_FULL'; throw e; }
      if (!spot.reserve(vehicle)) { const e = new Error(`Spot ${spot.id} conflict`); e.code = 'SPOT_CONFLICT'; throw e; }
      spot.confirmEntry();
      const t = new Ticket('tkt_' + Math.random().toString(36).slice(2, 14), vehicle, spot);
      this.tickets.set(t.id, t);
      return t;
    });
  }
  async processExit(ticketId) {
    return this.mutex.runExclusive(() => {
      const t = this.tickets.get(ticketId);
      if (!t) { const e = new Error('not found'); e.code = 'TICKET_NOT_FOUND'; throw e; }
      if (t.status !== TicketStatus.ACTIVE) { const e = new Error('not active'); e.code = 'TICKET_NOT_ACTIVE'; throw e; }
      const exitAt = new Date();
      t.fee = this.pricing.computeFee(t.entryAt, exitAt, t.spot.type);
      t.exitAt = exitAt; t.status = TicketStatus.PAID; t.spot.release();
      return { ticket: t, fee: t.fee };
    });
  }
}

module.exports = { ParkingLot, ParkingSpot, MotorcycleSpot, CompactSpot, LargeSpot, ElectricSpot,
  Car, Motorcycle, Truck, FirstAvailableStrategy, FlatHourlyPricing, VehicleType, SpotType };
```

---

## Implementation Notes

1. **Why `async-mutex`?** Node.js is single-threaded per process, but `await` boundaries allow interleaving. A mutex enforces "critical section" semantics across `await`.
2. **Why CAS in production but mutex locally?** Mutex doesn't survive a process restart and isn't shared across nodes. CAS is durable and distributed for free.
3. **Why throw instead of return null on errors?** Errors are the abnormal path; throwing lets the controller layer map error codes to HTTP. Return-null at the strategy level (where "no spot" is normal) is the right call — only the controller throws.
4. **Why version on every spot?** It's the optimistic-lock token if you later move to CAS without status-based gating (e.g., `UPDATE ... WHERE id=? AND version=?`).
5. **Why ULID/UUID for ticket IDs?** Sortable, globally unique, no central counter, friendly in URLs.
6. **What about extracting a `Repository`?** In a full app, swap `this.tickets.set/get` for `ticketRepo.save/findById`. Kept inline here for clarity.
