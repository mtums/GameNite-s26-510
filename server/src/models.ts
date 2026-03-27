import type { GameKey } from "@gamenite/shared";

/**
 * Record identifiers used to look up keys in a database. This type
 * abbreviation is intended to suggest that the key should be a randomly
 * generated unique ID.
 */
export type RecordId = string;

/**
 * Actual JavaScript Date objects can't necessarily be stored in a database;
 * this type indicates that the string should be the result of taking a Date
 * object and turning it to a string with the Date.toISOString() method.
 */
export type DateISO = string;

/**
 * Represents a user's authorization record in the database.
 * - `user`: the user ID of the corresponding User model
 * - `password`: the password for this user
 */
export interface AuthRecord {
  userId: RecordId; // References User models
  password: string;
}

/**
 * Represents a chat document in the database.
 * - `messages`: the ordered list of messages in the chat
 * - `moveLog`: the ordered list of move log entries for this chat
 * - `createdAt`: when the chat was created
 */
export interface ChatRecord {
  messages: RecordId[]; // References Message models
  moveLog: MoveLogEntry[];
  createdAt: DateISO;
}

/**
 * Represents a game move log entry stored in a chat.
 * - `moveDescription`: human-readable description of the move
 * - `userId`: the user who made the move
 * - `createdAt`: when the move was made
 */
export interface MoveLogEntry {
  moveDescription: string;
  userId: RecordId;
  createdAt: DateISO;
}

/**
 * Represents a comment in the database.
 * - `text`: comment contents
 * - `createdBy`: username of the commenter
 * - `createdAt`: when the comment was made
 * - `editedAt`: when the comment was last modified
 */
export interface CommentRecord {
  text: string;
  createdBy: RecordId; // References User records
  createdAt: DateISO;
  editedAt?: DateISO;
}

/**
 * Represents a game document in the database.
 * - `type`: picks which game this is
 * - `state`: absent if the game hasn't started, or the id for the game's state
 * - `chat`: id for the game's chat
 * - `players`: active players for the game
 * - `createdAt`: when the game was created
 * - `createdBy`: username of the person who created the game
 */
export interface GameRecord {
  type: GameKey;
  state?: unknown;
  done: boolean;
  chat: RecordId; // References Chat records
  players: RecordId[]; // References User records
  createdAt: DateISO;
  createdBy: RecordId; // References User records
}

/**
 * Represents a message in the database.
 * - `text`: message contents
 * - `createdBy`: username of message sender
 * - `createdAt`: when the message was sent
 */
export interface MessageRecord {
  text: string;
  createdBy: RecordId; // References User records
  createdAt: DateISO;
}

/**
 * Represents a forum post as it's stored in the database.
 * - `title`: post title
 * - `text`: post contents
 * - `createdAt`: when the thread was posted
 * - `createdBy`: username of OP
 * - `comments`: replies to the post
 */
export interface ThreadRecord {
  title: string;
  text: string;
  createdAt: DateISO;
  createdBy: RecordId; // References User records
  comments: RecordId[]; // References Comment records
}

/**
 * Represents a user document in the database.
 * - `password`: user's password
 * - `display`: A display name
 * - `createdAt`: when this user registered.
 */
export interface UserRecord {
  username: string; // References Auth records
  display: string;
  createdAt: DateISO;
}

/**
 * Division: valid league divions for the leaderboard, lowest to highest
 */
export type Division = "Bronze" | "Silver" | "Gold" | "Platinum" | "Diamond";

/**
 * the valid game keys that support ranked play
 */
export type RankedGameKey = "nim" | "guess" | "connect4";

/**
 * represents a player's ranking record for a particular game, stored in the database
 * - `userId`: the user this ranking record belongs to
 * - `gameKey`: the game this ranking record is for
 * - `eloRating`: the player's current ELO rating for this game
 * - `wins`: the player's total wins for this game
 * - `losses`: the player's total losses for this game
 * - `leagueId`: the league this player is currently in for this game
 * - `seasonId`: the season this ranking record is for
 * - `matchHistory`: list of match records for this player and game, ordered from oldest to newest
 */
export interface RankingRecord {
  userId: RecordId; // References User records
  gameKey: RankedGameKey;
  eloRating: number;
  wins: number;
  losses: number;
  leagueId: RecordId;
  seasonId: RecordId;
  matchHistory: RecordId[];
}

/**
 * Represents a single ranked match between two players, stored in the database.
 * - `gameKey`: the game this match was for
 * - `players`: the two players in this match
 * - `winnerId`: the winner of this match, or null if it's a tie
 * - `eloChanges`: a mapping from player ID to how much their ELO changed as a result of this match
 * - `ranked`: whether this match was ranked or not (should always be true for RankedMatchRecord)
 * - `status`: the current status of the match (waiting, in_progress, or completed)
 * - `createdAt`: when the match was created
 * - `completedAt`: when the match was completed, or null if it hasn't been completed yet
 * - `challengedUsername: For challenging friends to games, represents the username invited friend
 */
export interface RankedMatchRecord {
  gameKey: RankedGameKey;
  players: RecordId[];
  winnerId: RecordId | null;
  eloChanges: Record<RecordId, number>; // userId to elo
  updatedRatings?: Record<RecordId, number>;
  ranked: true;
  status: "waiting" | "in_progress" | "completed";
  gameId?: RecordId;
  createdAt: DateISO;
  completedAt: DateISO | null;
  challengedUsername?: string; // optional - only set for friend challenges
}

/**
 * Represents a league division in a given season
 * division: the division of this league
 * gameKey: the game this league is for
 * seasonId: the season this league is part of
 * eloMin: the minimum ELO rating required to be in this league
 * eloMax: the maximum ELO rating allowed to be in this league
 * playerIds: the players currently in this league
 */
export interface LeagueRecord {
  division: Division;
  gameKey: RankedGameKey;
  seasonId: RecordId;
  eloMin: number;
  eloMax: number;
  playerIds: RecordId[]; // References User records
}

/**
 * Represents a competitive season for ranked play
 * name: the name of this season
 * startDate: when this season started
 * endDate: when this season ended, or null if it's still ongoing
 * active: whether this season is currently active (should be true if endDate is null)
 */
export interface SeasonRecord {
  name: string;
  startDate: DateISO;
  endDate: DateISO | null;
  active: boolean;
}

/**
 * Represents a friend connection or friend request between two users.
 * - `requesterId`: the user who sent the friend request
 * - `addresseeId`: the user who received the friend request
 * - `status`: the current state of the connection
 * - `createdAt`: when the request was sent
 * - `updatedAt`: when the status last changed
 */
export interface FriendRecord {
  requesterId: RecordId; // References User records
  addresseeId: RecordId; // References User records
  status: "pending" | "accepted" | "declined";
  createdAt: DateISO;
  updatedAt: DateISO;
}
