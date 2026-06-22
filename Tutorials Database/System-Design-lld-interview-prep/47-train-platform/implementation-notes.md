# Train — Implementation (sketch)

```typescript
class BookingService {
  constructor(private pg: any) {}
  async book(req: any): Promise<{ pnr: string; status: string; position?: number }> {
    const pnr = 'PNR' + Math.random().toString(36).slice(2, 7).toUpperCase();
    return await this.pg.transaction(async (tx: any) => {
      const inv = (await tx.query('SELECT * FROM inventory WHERE train_no=$1 AND date=$2 AND class_code=$3 FOR UPDATE', [req.trainNo, req.date, req.classCode])).rows[0];
      if (inv.confirmed + req.passengers.length <= inv.authorized) {
        await tx.query('UPDATE inventory SET confirmed = confirmed + $1, version=version+1 WHERE train_no=$2 AND date=$3 AND class_code=$4', [req.passengers.length, req.trainNo, req.date, req.classCode]);
        await tx.query("INSERT INTO bookings (pnr, train_no, date, class_code, passengers, status) VALUES ($1,$2,$3,$4,$5,'CONFIRMED')", [pnr, req.trainNo, req.date, req.classCode, req.passengers]);
        return { pnr, status: 'CONFIRMED' };
      } else if (inv.wl_count < inv.wl_limit) {
        const pos = inv.wl_count + 1;
        await tx.query('UPDATE inventory SET wl_count = wl_count + 1 WHERE train_no=$1 AND date=$2 AND class_code=$3', [req.trainNo, req.date, req.classCode]);
        await tx.query("INSERT INTO bookings (pnr, train_no, date, class_code, passengers, status, wl_position) VALUES ($1,$2,$3,$4,$5,'WL',$6)", [pnr, req.trainNo, req.date, req.classCode, req.passengers, pos]);
        return { pnr, status: 'WL', position: pos };
      } else {
        throw new Error('SOLD_OUT');
      }
    });
  }
}
```
