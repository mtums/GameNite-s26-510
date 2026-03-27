import { type SafeUserInfo } from "@gamenite/shared";
import { FriendRepo } from "../repository.ts";
import { getUserByUsername } from "./auth.service.ts";
import { populateSafeUserInfo } from "./user.service.ts";
import type { FriendRecord, RecordId } from "../models.ts";

export interface FriendRequestInfo {
  requestId: RecordId;
  from: SafeUserInfo;
  status: "pending" | "accepted" | "declined";
  createdAt: Date;
}

/**
 * Sends a friend request from one user to another.
 *
 * @param requesterId - The user sending the request
 * @param toUsername - The username of the user to send the request to
 * @returns The ID of the newly created friend request
 * @throws If the target user is not found, is the same user, or a request already exists
 */
export async function sendFriendRequest(
  requesterId: RecordId,
  toUsername: string,
): Promise<{ requestId: RecordId }> {
  const addressee = await getUserByUsername(toUsername);
  if (!addressee) throw new Error(`User ${toUsername} not found`);
  if (addressee.userId === requesterId) throw new Error("Cannot send a friend request to yourself");

  // Check for an existing active or pending relationship
  const keys = await FriendRepo.getAllKeys();
  for (const key of keys) {
    const record = await FriendRepo.get(key);
    const involves =
      (record.requesterId === requesterId && record.addresseeId === addressee.userId) ||
      (record.requesterId === addressee.userId && record.addresseeId === requesterId);
    if (involves && (record.status === "accepted" || record.status === "pending")) {
      throw new Error("Friend request already exists or players are already friends");
    }
  }

  const record: FriendRecord = {
    requesterId,
    addresseeId: addressee.userId,
    status: "pending",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  const requestId = await FriendRepo.add(record);
  return { requestId };
}

/**
 * Accepts or declines an incoming friend request.
 *
 * @param requestId - The ID of the friend request to respond to
 * @param addresseeId - The user responding to the request (must match the addressee)
 * @param accept - Whether to accept or decline
 * @throws If the request is not found, the user is not the addressee, or it is not pending
 */
export async function respondToFriendRequest(
  requestId: RecordId,
  addresseeId: RecordId,
  accept: boolean,
): Promise<void> {
  const record = await FriendRepo.find(requestId);
  if (!record) throw new Error("Friend request not found");
  if (record.addresseeId !== addresseeId)
    throw new Error("Not authorized to respond to this request");
  if (record.status !== "pending") throw new Error("Request has already been responded to");

  await FriendRepo.set(requestId, {
    ...record,
    status: accept ? "accepted" : "declined",
    updatedAt: new Date().toISOString(),
  });
}

/**
 * Returns all accepted friends for a given user.
 *
 * @param userId - The user whose friends to retrieve
 * @returns A list of SafeUserInfo objects for each accepted friend
 */
export async function getFriends(userId: RecordId): Promise<SafeUserInfo[]> {
  const keys = await FriendRepo.getAllKeys();
  const friends: SafeUserInfo[] = [];

  for (const key of keys) {
    const record = await FriendRepo.get(key);
    if (record.status !== "accepted") continue;

    let friendId: RecordId | null = null;
    if (record.requesterId === userId) friendId = record.addresseeId;
    else if (record.addresseeId === userId) friendId = record.requesterId;

    if (friendId) {
      friends.push(await populateSafeUserInfo(friendId));
    }
  }
  return friends;
}

/**
 * Returns all pending incoming friend requests for a given user.
 *
 * @param userId - The user whose incoming requests to retrieve
 * @returns A list of FriendRequestInfo objects for each pending request
 */
export async function getIncomingRequests(userId: RecordId): Promise<FriendRequestInfo[]> {
  const keys = await FriendRepo.getAllKeys();
  const requests: FriendRequestInfo[] = [];

  for (const key of keys) {
    const record = await FriendRepo.get(key);
    if (record.addresseeId === userId && record.status === "pending") {
      requests.push({
        requestId: key,
        from: await populateSafeUserInfo(record.requesterId),
        status: record.status,
        createdAt: new Date(record.createdAt),
      });
    }
  }
  return requests;
}

/**
 * Removes an accepted friendship by marking the record as declined.
 *
 * @param userId - The user removing the friend
 * @param friendUsername - The username of the friend to remove
 * @throws If the target user is not found or no active friendship exists
 */
export async function removeFriend(userId: RecordId, friendUsername: string): Promise<void> {
  const friend = await getUserByUsername(friendUsername);
  if (!friend) throw new Error(`User ${friendUsername} not found`);

  const keys = await FriendRepo.getAllKeys();
  for (const key of keys) {
    const record = await FriendRepo.get(key);
    const isThisFriendship =
      ((record.requesterId === userId && record.addresseeId === friend.userId) ||
        (record.requesterId === friend.userId && record.addresseeId === userId)) &&
      record.status === "accepted";

    if (isThisFriendship) {
      await FriendRepo.set(key, {
        ...record,
        status: "declined",
        updatedAt: new Date().toISOString(),
      });
      return;
    }
  }
  throw new Error("Friend relationship not found");
}

/**
 * Checks whether two users are currently friends.
 *
 * @param userId - The first user
 * @param otherUserId - The second user
 * @returns True if an accepted friendship exists between the two users
 */
export async function areFriends(userId: RecordId, otherUserId: RecordId): Promise<boolean> {
  const keys = await FriendRepo.getAllKeys();
  for (const key of keys) {
    const record = await FriendRepo.get(key);
    if (record.status !== "accepted") continue;
    if (
      (record.requesterId === userId && record.addresseeId === otherUserId) ||
      (record.requesterId === otherUserId && record.addresseeId === userId)
    ) {
      return true;
    }
  }
  return false;
}
