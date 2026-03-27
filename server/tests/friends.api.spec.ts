import { describe, expect, it } from "vitest";
import supertest, { type Response } from "supertest";
import { app } from "../src/app.ts";
import { randomUUID } from "crypto";

let response: Response;

const auth0 = { username: "user0", password: "pwd0000" };
const auth1 = { username: "user1", password: "pwd1111" };
const auth2 = { username: "user2", password: "pwd2222" };
const authBad = { username: "user0", password: "wrong" };

async function createRequest(toUsername: string): Promise<string> {
  const res = await supertest(app)
    .post("/api/friends/request")
    .send({ auth: auth0, payload: { toUsername } });
  return (res.body as { requestId: string }).requestId;
}

describe("POST /api/friends/request", () => {
  it("should return 400 on ill-formed payload", async () => {
    response = await supertest(app).post("/api/friends/request").send({ auth: auth0, payload: {} });
    expect(response.status).toBe(400);
  });

  it("should return 403 with bad auth", async () => {
    response = await supertest(app)
      .post("/api/friends/request")
      .send({ auth: authBad, payload: { toUsername: "user1" } });
    expect(response.status).toBe(403);
  });

  it("should return 409 if sending a request to yourself", async () => {
    response = await supertest(app)
      .post("/api/friends/request")
      .send({ auth: auth0, payload: { toUsername: "user0" } });
    expect(response.status).toBe(409);
  });

  it("should return 409 if the target user does not exist", async () => {
    response = await supertest(app)
      .post("/api/friends/request")
      .send({ auth: auth0, payload: { toUsername: randomUUID() } });
    expect(response.status).toBe(409);
  });

  it("should create a friend request and return 201", async () => {
    response = await supertest(app)
      .post("/api/friends/request")
      .send({ auth: auth0, payload: { toUsername: "user1" } });
    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ requestId: expect.any(String) });
  });

  it("should return 409 if a pending request already exists", async () => {
    await supertest(app)
      .post("/api/friends/request")
      .send({ auth: auth0, payload: { toUsername: "user1" } });

    response = await supertest(app)
      .post("/api/friends/request")
      .send({ auth: auth0, payload: { toUsername: "user1" } });
    expect(response.status).toBe(409);
  });
});

describe("POST /api/friends/request/:requestId/respond", () => {
  it("should return 400 on ill-formed payload", async () => {
    response = await supertest(app)
      .post(`/api/friends/request/${randomUUID()}/respond`)
      .send({ auth: auth1, payload: {} });
    expect(response.status).toBe(400);
  });

  it("should return 403 with bad auth", async () => {
    response = await supertest(app)
      .post(`/api/friends/request/${randomUUID()}/respond`)
      .send({ auth: authBad, payload: { accept: true } });
    expect(response.status).toBe(403);
  });

  it("should return 400 for a nonexistent request", async () => {
    response = await supertest(app)
      .post(`/api/friends/request/${randomUUID()}/respond`)
      .send({ auth: auth1, payload: { accept: true } });
    expect(response.status).toBe(400);
  });

  it("should return 400 if the responder is not the addressee", async () => {
    const requestId = await createRequest("user1");

    response = await supertest(app)
      .post(`/api/friends/request/${requestId}/respond`)
      .send({ auth: auth2, payload: { accept: true } });
    expect(response.status).toBe(400);
  });

  it("should accept a friend request", async () => {
    const requestId = await createRequest("user1");

    response = await supertest(app)
      .post(`/api/friends/request/${requestId}/respond`)
      .send({ auth: auth1, payload: { accept: true } });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ success: true });
  });

  it("should decline a friend request", async () => {
    const requestId = await createRequest("user2");

    response = await supertest(app)
      .post(`/api/friends/request/${requestId}/respond`)
      .send({ auth: auth2, payload: { accept: false } });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ success: true });
  });

  it("should return 400 if request has already been responded to", async () => {
    const requestId = await createRequest("user1");

    await supertest(app)
      .post(`/api/friends/request/${requestId}/respond`)
      .send({ auth: auth1, payload: { accept: true } });

    // Try to respond again
    response = await supertest(app)
      .post(`/api/friends/request/${requestId}/respond`)
      .send({ auth: auth1, payload: { accept: false } });
    expect(response.status).toBe(400);
  });

  it("should return 409 if sending another request after friendship is accepted", async () => {
    const requestId = await createRequest("user1");

    await supertest(app)
      .post(`/api/friends/request/${requestId}/respond`)
      .send({ auth: auth1, payload: { accept: true } });

    response = await supertest(app)
      .post("/api/friends/request")
      .send({ auth: auth0, payload: { toUsername: "user1" } });
    expect(response.status).toBe(409);
  });
});

describe("GET /api/friends/:username/requests/incoming", () => {
  it("should return 404 for a nonexistent user", async () => {
    response = await supertest(app).get(`/api/friends/${randomUUID()}/requests/incoming`);
    expect(response.status).toBe(404);
  });

  it("should return an empty array when there are no incoming requests", async () => {
    response = await supertest(app).get("/api/friends/user3/requests/incoming");
    expect(response.status).toBe(200);
    expect(response.body).toStrictEqual([]);
  });

  it("should return pending incoming requests with correct shape", async () => {
    await createRequest("user1");

    response = await supertest(app).get("/api/friends/user1/requests/incoming");
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBeGreaterThan(0);
    expect(response.body[0]).toMatchObject({
      requestId: expect.any(String),
      from: expect.objectContaining({ username: "user0" }),
      status: "pending",
    });
  });

  it("should not include accepted requests", async () => {
    const requestId = await createRequest("user1");
    await supertest(app)
      .post(`/api/friends/request/${requestId}/respond`)
      .send({ auth: auth1, payload: { accept: true } });

    response = await supertest(app).get("/api/friends/user1/requests/incoming");
    expect(response.status).toBe(200);
    const statuses = (response.body as { status: string }[]).map((r) => r.status);
    expect(statuses).not.toContain("accepted");
  });
});

describe("GET /api/friends/:username", () => {
  it("should return 404 for a nonexistent user", async () => {
    response = await supertest(app).get(`/api/friends/${randomUUID()}`);
    expect(response.status).toBe(404);
  });

  it("should return an empty array when the player has no friends", async () => {
    response = await supertest(app).get("/api/friends/user3");
    expect(response.status).toBe(200);
    expect(response.body).toStrictEqual([]);
  });

  it("should not include users from pending requests", async () => {
    await createRequest("user1");

    response = await supertest(app).get("/api/friends/user0");
    expect(response.status).toBe(200);
    const usernames = (response.body as { username: string }[]).map((f) => f.username);
    expect(usernames).not.toContain("user1");
  });

  it("should return friends after a request is accepted", async () => {
    const requestId = await createRequest("user1");
    await supertest(app)
      .post(`/api/friends/request/${requestId}/respond`)
      .send({ auth: auth1, payload: { accept: true } });

    response = await supertest(app).get("/api/friends/user0");
    expect(response.status).toBe(200);
    expect((response.body as { username: string }[]).map((f) => f.username)).toContain("user1");

    response = await supertest(app).get("/api/friends/user1");
    expect((response.body as { username: string }[]).map((f) => f.username)).toContain("user0");
  });

  it("should return SafeUserInfo shape for each friend", async () => {
    const requestId = await createRequest("user1");
    await supertest(app)
      .post(`/api/friends/request/${requestId}/respond`)
      .send({ auth: auth1, payload: { accept: true } });

    response = await supertest(app).get("/api/friends/user0");
    expect(response.status).toBe(200);
    expect(response.body[0]).toMatchObject({
      username: expect.any(String),
      display: expect.any(String),
    });
  });
});

describe("DELETE /api/friends/:username", () => {
  it("should return 400 on ill-formed payload", async () => {
    response = await supertest(app).delete("/api/friends/user1").send({});
    expect(response.status).toBe(400);
  });

  it("should return 403 with bad auth", async () => {
    response = await supertest(app)
      .delete("/api/friends/user1")
      .send({ auth: authBad, payload: {} });
    expect(response.status).toBe(403);
  });

  it("should return 400 if no friendship exists", async () => {
    response = await supertest(app).delete("/api/friends/user1").send({ auth: auth0, payload: {} });
    expect(response.status).toBe(400);
  });

  it("should remove an accepted friend", async () => {
    const requestId = await createRequest("user1");
    await supertest(app)
      .post(`/api/friends/request/${requestId}/respond`)
      .send({ auth: auth1, payload: { accept: true } });

    response = await supertest(app).delete("/api/friends/user1").send({ auth: auth0, payload: {} });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ message: expect.any(String) });

    // Verify no longer in friends list
    response = await supertest(app).get("/api/friends/user0");
    const usernames = (response.body as { username: string }[]).map((f) => f.username);
    expect(usernames).not.toContain("user1");
  });

  it("should allow sending a new request after removal", async () => {
    const requestId = await createRequest("user1");
    await supertest(app)
      .post(`/api/friends/request/${requestId}/respond`)
      .send({ auth: auth1, payload: { accept: true } });
    await supertest(app).delete("/api/friends/user1").send({ auth: auth0, payload: {} });

    response = await supertest(app)
      .post("/api/friends/request")
      .send({ auth: auth0, payload: { toUsername: "user1" } });
    expect(response.status).toBe(201);
  });
});
