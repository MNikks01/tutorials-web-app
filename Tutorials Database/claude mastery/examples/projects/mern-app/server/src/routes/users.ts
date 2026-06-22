// GET /api/users, GET /api/users/:id, PATCH /api/users/:id
//
// Per CLAUDE.md: "All new endpoints need: route handler, zod validation, a
// test, and an entry in docs/API_REFERENCE.md." See
// docs/API_REFERENCE.md for the documented contract this file implements.

import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { UserModel } from "../db.js";

export const usersRouter = Router();

const userProfileUpdateSchema = z
  .object({
    name: z.string().min(1).max(100).optional(),
    bio: z.string().max(500).optional(),
  })
  .strict()
  .refine((data) => data.name !== undefined || data.bio !== undefined, {
    message: "At least one of `name` or `bio` must be provided",
  });

// GET /api/users
usersRouter.get("/", async (_req: Request, res: Response) => {
  const users = await UserModel.find();
  res.json({ users });
});

// GET /api/users/:id
usersRouter.get("/:id", async (req: Request, res: Response) => {
  const user = await UserModel.findById(req.params.id);
  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }
  res.json({ user });
});

// PATCH /api/users/:id
usersRouter.patch("/:id", async (req: Request, res: Response) => {
  const parsed = userProfileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const updated = await UserModel.findByIdAndUpdate(req.params.id, parsed.data);
  if (!updated) {
    return res.status(404).json({ error: "User not found" });
  }

  res.json({ user: updated });
});
