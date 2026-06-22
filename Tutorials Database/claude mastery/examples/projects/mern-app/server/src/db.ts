// In-memory data store with a Mongoose-like interface.
//
// Per mongodb-expert ("model for access patterns") and the root README's
// "Why in-memory instead of real MongoDB?" section: this exposes the same
// shape a Mongoose model would (`find`, `findById`, `findByIdAndUpdate`) so
// that swapping in real MongoDB later only touches this file.

import type { User, UserProfileUpdate } from "../../shared/types/user.js";

const users: User[] = [
  {
    id: "1",
    name: "Ada Lovelace",
    email: "ada@example.com",
    bio: "Mathematician and writer, first computer programmer.",
  },
  {
    id: "2",
    name: "Alan Turing",
    email: "alan@example.com",
    bio: "Mathematician and computer scientist.",
  },
];

export const UserModel = {
  /** Returns all users. Mirrors `Model.find()`. */
  async find(): Promise<User[]> {
    return users;
  },

  /** Returns a user by id, or null if not found. Mirrors `Model.findById()`. */
  async findById(id: string): Promise<User | null> {
    return users.find((u) => u.id === id) ?? null;
  },

  /**
   * Applies a partial update and returns the updated document, or null if
   * not found. Mirrors `Model.findByIdAndUpdate(id, update, { new: true })`.
   */
  async findByIdAndUpdate(
    id: string,
    update: UserProfileUpdate
  ): Promise<User | null> {
    const user = users.find((u) => u.id === id);
    if (!user) return null;

    if (update.name !== undefined) user.name = update.name;
    if (update.bio !== undefined) user.bio = update.bio;

    return user;
  },
};
