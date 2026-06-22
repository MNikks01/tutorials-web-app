import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import { usersRouter } from "./routes/users.js";

const app = express();

app.use(cors());
app.use(express.json());

app.use("/api/users", usersRouter);

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

// Centralized error handler — per server/CLAUDE.md "Errors": route handlers
// call next(err) for unexpected errors, which land here.
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

const PORT = process.env.PORT ? Number(process.env.PORT) : 4000;

if (process.env.NODE_ENV !== "test") {
  app.listen(PORT, () => {
    console.log(`server listening on http://localhost:${PORT}`);
  });
}

export default app;
