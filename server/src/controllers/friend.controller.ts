import { withAuth } from "@gamenite/shared";
import { type RestAPI } from "../types.ts";
import { checkAuth, getUserByUsername } from "../services/auth.service.ts";
import {
  sendFriendRequest,
  respondToFriendRequest,
  getFriends,
  getIncomingRequests,
  removeFriend,
} from "../services/friend.service.ts";
import { z } from "zod";

// zod validators
const zSendRequestPayload = z.object({ toUsername: z.string() });
const zRespondPayload = z.object({ accept: z.boolean() });

/**
 * GET /api/friends/:username
 * Returns the accepted friends list for the given user.
 */
export const getFriendsList: RestAPI<object, { username: string }> = async (req, res) => {
  const user = await getUserByUsername(req.params.username);
  if (!user) {
    res.status(404).send({ error: "User not found" });
    return;
  }
  res.send(await getFriends(user.userId));
};

/**
 * GET /api/friends/:username/requests/incoming
 * Returns all pending incoming friend requests for the given user.
 */
export const getIncoming: RestAPI<object, { username: string }> = async (req, res) => {
  const user = await getUserByUsername(req.params.username);
  if (!user) {
    res.status(404).send({ error: "User not found" });
    return;
  }
  res.send(await getIncomingRequests(user.userId));
};

/**
 * POST /api/friends/request
 * Sends a friend request from the authenticated user to another user.
 */
export const postSendRequest: RestAPI = async (req, res) => {
  const body = withAuth(zSendRequestPayload).safeParse(req.body);
  if (!body.success) {
    res.status(400).send({ error: "Poorly-formed request" });
    return;
  }

  const user = await checkAuth(body.data.auth);
  if (!user) {
    res.status(403).send({ error: "Invalid credentials" });
    return;
  }

  try {
    const result = await sendFriendRequest(user.userId, body.data.payload.toUsername);
    res.status(201).send(result);
  } catch (err) {
    res.status(409).send({ error: (err as Error).message });
  }
};

/**
 * POST /api/friends/request/:requestId/respond
 * Accepts or declines an incoming friend request.
 */
export const postRespondToRequest: RestAPI<object, { requestId: string }> = async (req, res) => {
  const body = withAuth(zRespondPayload).safeParse(req.body);
  if (!body.success) {
    res.status(400).send({ error: "Poorly-formed request" });
    return;
  }

  const user = await checkAuth(body.data.auth);
  if (!user) {
    res.status(403).send({ error: "Invalid credentials" });
    return;
  }

  try {
    await respondToFriendRequest(req.params.requestId, user.userId, body.data.payload.accept);
    res.send({ success: true });
  } catch (err) {
    res.status(400).send({ error: (err as Error).message });
  }
};

export const deleteFriend: RestAPI<object, { username: string }> = async (req, res) => {
  const body = withAuth(z.object({})).safeParse(req.body);
  if (!body.success) {
    res.status(400).send({ error: "Poorly-formed request" });
    return;
  }

  const user = await checkAuth(body.data.auth);
  if (!user) {
    res.status(403).send({ error: "Invalid credentials" });
    return;
  }

  try {
    await removeFriend(user.userId, req.params.username);
    res.send({ message: "Friend removed successfully." });
  } catch (err) {
    res.status(400).send({ error: (err as Error).message });
  }
};
