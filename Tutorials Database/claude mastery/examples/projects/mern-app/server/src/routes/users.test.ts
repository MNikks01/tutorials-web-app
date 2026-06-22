import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../index.js";

describe("GET /api/users", () => {
  it("returns the list of users", async () => {
    const res = await request(app).get("/api/users");
    expect(res.status).toBe(200);
    expect(res.body.users.length).toBeGreaterThan(0);
  });
});

describe("GET /api/users/:id", () => {
  it("returns a single user", async () => {
    const res = await request(app).get("/api/users/1");
    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe("1");
  });

  it("404s for an unknown id", async () => {
    const res = await request(app).get("/api/users/does-not-exist");
    expect(res.status).toBe(404);
  });
});

describe("PATCH /api/users/:id", () => {
  it("updates name and bio", async () => {
    const res = await request(app)
      .patch("/api/users/2")
      .send({ name: "Alan M. Turing", bio: "Updated bio" });

    expect(res.status).toBe(200);
    expect(res.body.user.name).toBe("Alan M. Turing");
    expect(res.body.user.bio).toBe("Updated bio");
  });

  it("rejects an empty body", async () => {
    const res = await request(app).patch("/api/users/2").send({});
    expect(res.status).toBe(400);
  });

  it("rejects unknown fields", async () => {
    const res = await request(app)
      .patch("/api/users/2")
      .send({ email: "new@example.com" });
    expect(res.status).toBe(400);
  });

  it("404s for an unknown id", async () => {
    const res = await request(app)
      .patch("/api/users/does-not-exist")
      .send({ name: "Someone" });
    expect(res.status).toBe(404);
  });
});
