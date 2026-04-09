import { describe, expect, it } from "vitest";
import supertest, { type Response } from "supertest";
import { app } from "../src/app.ts";
import { randomUUID } from "crypto";
import { areFriends } from "../src/services/friend.service.ts";
import { getUserByUsername } from "../src/services/auth.service.ts";

let response: Response;

const auth0 = { username: "user0", password: "pwd0000" };
const auth1 = { username: "user1", password: "pwd1111" };
const auth2 = { username: "user2", password: "pwd2222" };
const auth3 = { username: "user3", password: "pwd3333" };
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

describe("areFriends (tested via GET /api/friends/:username)", () => {
  it("should return false when no relationship exists", async () => {
    response = await supertest(app).get("/api/friends/user2");
    expect(response.status).toBe(200);
    const usernames = (response.body as { username: string }[]).map((f) => f.username);
    expect(usernames).not.toContain("user3");
  });

  it("should return false when request is pending", async () => {
    await createRequest("user1");

    response = await supertest(app).get("/api/friends/user0");
    const usernames = (response.body as { username: string }[]).map((f) => f.username);
    expect(usernames).not.toContain("user1");
  });

  it("should return false when request is declined", async () => {
    const requestId = await createRequest("user1");
    await supertest(app)
      .post(`/api/friends/request/${requestId}/respond`)
      .send({ auth: auth1, payload: { accept: false } });

    response = await supertest(app).get("/api/friends/user0");
    const usernames = (response.body as { username: string }[]).map((f) => f.username);
    expect(usernames).not.toContain("user1");
  });

  it("should return true from both sides when accepted", async () => {
    const requestId = await createRequest("user1");
    await supertest(app)
      .post(`/api/friends/request/${requestId}/respond`)
      .send({ auth: auth1, payload: { accept: true } });

    // Check from requester's side
    response = await supertest(app).get("/api/friends/user0");
    expect((response.body as { username: string }[]).map((f) => f.username)).toContain("user1");

    // Check from addressee's side (reverse direction)
    response = await supertest(app).get("/api/friends/user1");
    expect((response.body as { username: string }[]).map((f) => f.username)).toContain("user0");
  });

  it("should return false after friendship is removed", async () => {
    const requestId = await createRequest("user1");
    await supertest(app)
      .post(`/api/friends/request/${requestId}/respond`)
      .send({ auth: auth1, payload: { accept: true } });

    await supertest(app).delete("/api/friends/user1").send({ auth: auth0, payload: {} });

    response = await supertest(app).get("/api/friends/user0");
    const usernames = (response.body as { username: string }[]).map((f) => f.username);
    expect(usernames).not.toContain("user1");
  });
});

describe("areFriends (direct unit test)", () => {
  it("should return false when only declined records exist", async () => {
    // Creates a declined record so areFriends iterates over non-accepted records
    // hits the continue branch inside areFriends
    const requestId = await createRequest("user1");
    await supertest(app)
      .post(`/api/friends/request/${requestId}/respond`)
      .send({ auth: auth1, payload: { accept: false } });

    const user0 = await getUserByUsername("user0");
    const user1 = await getUserByUsername("user1");
    const result = await areFriends(user0!.userId, user1!.userId);
    expect(result).toBe(false);
  });

  it("should return false when the other user is in a different friendship", async () => {
    // user2 sends to user0 and it is accepted
    // areFriends(user3, user2): record.requesterId=user2=otherUserId is true,
    // but record.addresseeId=user0 !== user3=userId — hits the false branch of line 171
    const res = await supertest(app)
      .post("/api/friends/request")
      .send({ auth: auth2, payload: { toUsername: "user0" } });
    const { requestId } = res.body as { requestId: string };

    await supertest(app)
      .post(`/api/friends/request/${requestId}/respond`)
      .send({ auth: auth0, payload: { accept: true } });

    const user2 = await getUserByUsername("user2");
    const user3 = await getUserByUsername("user3");
    const result = await areFriends(user3!.userId, user2!.userId);
    expect(result).toBe(false);
  });

  it("should return true when userId is the addressee", async () => {
    // user2 sends to user3, user3 accepts
    // areFriends(user3, user2) — user3 is addressee, user2 is requester
    // hits: record.requesterId === otherUserId && record.addresseeId === userId (line 171)
    const res = await supertest(app)
      .post("/api/friends/request")
      .send({ auth: auth2, payload: { toUsername: "user3" } });
    const { requestId } = res.body as { requestId: string };

    await supertest(app)
      .post(`/api/friends/request/${requestId}/respond`)
      .send({ auth: auth3, payload: { accept: true } });

    const user2 = await getUserByUsername("user2");
    const user3 = await getUserByUsername("user3");
    const result = await areFriends(user3!.userId, user2!.userId);
    expect(result).toBe(true);
  });

  it("should return false when users are not friends", async () => {
    const user2 = await getUserByUsername("user2");
    const user3 = await getUserByUsername("user3");
    const result = await areFriends(user2!.userId, user3!.userId);
    expect(result).toBe(false);
  });

  it("should return true after a request is accepted", async () => {
    const requestId = await createRequest("user1");
    await supertest(app)
      .post(`/api/friends/request/${requestId}/respond`)
      .send({ auth: auth1, payload: { accept: true } });

    const user0 = await getUserByUsername("user0");
    const user1 = await getUserByUsername("user1");
    const result = await areFriends(user0!.userId, user1!.userId);
    expect(result).toBe(true);
  });

  it("should return true when checked in reverse direction", async () => {
    const requestId = await createRequest("user1");
    await supertest(app)
      .post(`/api/friends/request/${requestId}/respond`)
      .send({ auth: auth1, payload: { accept: true } });

    const user0 = await getUserByUsername("user0");
    const user1 = await getUserByUsername("user1");
    const result = await areFriends(user1!.userId, user0!.userId);
    expect(result).toBe(true);
  });
});

describe("branch coverage", () => {
  it("should block a request when the reverse relationship already exists", async () => {
    // user1 sends to user0 first
    await supertest(app)
      .post("/api/friends/request")
      .send({ auth: auth1, payload: { toUsername: "user0" } });

    // user0 now tries to send to user1 — hits the reverse-direction involves check (line 35)
    response = await supertest(app)
      .post("/api/friends/request")
      .send({ auth: auth0, payload: { toUsername: "user1" } });
    expect(response.status).toBe(409);
  });

  it("should return friends list correctly when the user is the addressee", async () => {
    // user2 sends to user3, user3 accepts — user3 is the addressee
    // hits the else if (record.addresseeId === userId) true branch in getFriends (lines 94-97)
    const res = await supertest(app)
      .post("/api/friends/request")
      .send({ auth: auth2, payload: { toUsername: "user3" } });
    const { requestId } = res.body as { requestId: string };

    await supertest(app)
      .post(`/api/friends/request/${requestId}/respond`)
      .send({ auth: auth3, payload: { accept: true } });

    response = await supertest(app).get("/api/friends/user3");
    expect(response.status).toBe(200);
    expect((response.body as { username: string }[]).map((f) => f.username)).toContain("user2");
  });

  it("should return empty list for a user not involved in any friendship", async () => {
    // user2 and user3 are friends; calling getFriends for user0 iterates over that record
    // where user0 is neither requester nor addressee — hits the else if false branch (line 94)
    const res = await supertest(app)
      .post("/api/friends/request")
      .send({ auth: auth2, payload: { toUsername: "user3" } });
    const { requestId } = res.body as { requestId: string };

    await supertest(app)
      .post(`/api/friends/request/${requestId}/respond`)
      .send({ auth: auth3, payload: { accept: true } });

    response = await supertest(app).get("/api/friends/user0");
    expect(response.status).toBe(200);
    const usernames = (response.body as { username: string }[]).map((f) => f.username);
    expect(usernames).not.toContain("user2");
    expect(usernames).not.toContain("user3");
  });

  it("should return 400 when removing a non-accepted friendship", async () => {
    // user2 sends to user3 but it stays pending — the right users but status !== accepted
    // hits the isThisFriendship false branch where users match but status check fails (line 147)
    await supertest(app)
      .post("/api/friends/request")
      .send({ auth: auth2, payload: { toUsername: "user3" } });

    response = await supertest(app).delete("/api/friends/user3").send({ auth: auth2, payload: {} });
    expect(response.status).toBe(400);
  });

  it("should remove a friend when the remover is the addressee", async () => {
    // user2 sends to user3, user3 accepts, then user3 removes user2
    // hits: record.requesterId === friend.userId && record.addresseeId === userId (lines 142+)
    const res = await supertest(app)
      .post("/api/friends/request")
      .send({ auth: auth2, payload: { toUsername: "user3" } });
    const { requestId } = res.body as { requestId: string };

    await supertest(app)
      .post(`/api/friends/request/${requestId}/respond`)
      .send({ auth: auth3, payload: { accept: true } });

    response = await supertest(app).delete("/api/friends/user2").send({ auth: auth3, payload: {} });
    expect(response.status).toBe(200);

    response = await supertest(app).get("/api/friends/user3");
    expect((response.body as { username: string }[]).map((f) => f.username)).not.toContain("user2");
  });

  it("should return 400 when removing a friend with a nonexistent username", async () => {
    response = await supertest(app)
      .delete(`/api/friends/${randomUUID()}`)
      .send({ auth: auth0, payload: {} });
    expect(response.status).toBe(400);
  });
});
