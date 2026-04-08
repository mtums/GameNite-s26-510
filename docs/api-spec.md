# API Specification – GameNite Competitive Mode

## Overview

This document defines the REST API endpoints for GameNite's competitive mode
features, covering ranked matchmaking, league progression, Elo-based rating
updates, and the friends system.  
All endpoints are prefixed with `/api/ranking`. Requests and responses use
`application/json`.  
Authentication is handled via the existing GameNite auth mechanism.

User stories referenced: **US1** (Ranked Mode), **US2** (Connect 4 / Games),
**US3** (Friends System).

---

## Data Models (Summary)

### Ranking Info

```json
{
  "rankingId": "string",
  "userId": "string",
  "user": {
    "username": "string",
    "display": "string",
    "createdAt": "timestamp"
  },
  "gameKey": "nim | guess | connect4",
  "eloRating": 1000,
  "wins": 0,
  "losses": 0,
  "division": "Bronze | Silver | Gold | Platinum | Diamond",
  "leagueId": "string",
  "seasonId": "string",
  "matchHistory": ["matchId"]
}
```

### Ranked Match

```json
{
  "matchId": "string",
  "gameKey": "nim | guess | connect4",
  "players": [
    {
      "userId": "string",
      "username": "string",
      "display": "string",
      "createdAt": "timestamp"
    }
  ],
  "winnerId": "string | null",
  "eloChanges": {
    "playerId": 16
  },
  "updatedRatings": {
    "playerId": 1016
  },
  "status": "waiting | in_progress | completed",
  "gameId": "string",
  "createdAt": "timestamp",
  "completedAt": "timestamp | null"
}
```

### League Summary

```json
{
  "leagueId": "string",
  "division": "Bronze | Silver | Gold | Platinum | Diamond",
  "eloMin": 0,
  "eloMax": 999,
  "playerCount": 12
}
```

### League Standings Entry

```json
{
  "rank": 1,
  "userId": "string",
  "user": {
    "username": "string",
    "display": "string",
    "createdAt": "timestamp"
  },
  "eloRating": 1216,
  "wins": 8,
  "losses": 3
}
```

### Elo Updated Result

```json
{
  "winnerId": "string",
  "loserId": "string",
  "winnerEloChange": 16,
  "loserEloChange": -16,
  "winnerNewElo": 1016,
  "loserNewElo": 984
}
```

---

## Endpoints

---

### 1. Ranked Matchmaking

_Relates to US1: 1.1, 1.4, 1.5, 1.7, 1.9_

#### `POST /api/ranking/match/create`

Creates a new ranked match for the authenticated user.

Behavior:

- challengedUsername is optional.
- If present, the match becomes a private challenge intended for that user.
- The creator automatically gets a ranking if they do not already have one.

**Request Body:**

```json
{
  "auth": {
    "username": "string",
    "password": "string"
  },
  "payload": {
    "gameKey": "nim | guess | connect4",
    "challengedUsername": "string (optional)"
  }
}
```

**Response `200`:**

```json
{
  "matchId": "string",
  "gameKey": "nim",
  "players": [
    {
      "userId": "string",
      "username": "string",
      "display": "string",
      "createdAt": "timestamp"
    }
  ],
  "winnerId": null,
  "eloChanges": {},
  "status": "waiting",
  "createdAt": "timestamp",
  "completedAt": null
}
```

**Errors:**

- `400` Poorly formed request
- `403` Invalid credentials

---

#### `POST /api/ranking/match/:matchId/join`

Joins an existing ranked match as the second player.

Behavior:

- Open matches require players to be in the same division
- Private challenges can only be joined by the challenged user
- When the second player joins, a real game is created
- The response may include a `gameId` used by the frontend

**Request Body:**

```json
{
  "auth": {
    "username": "string",
    "password": "string"
  },
  "payload": {}
}
```

**Response `200`:**

```json
{
  "matchId": "string",
  "gameKey": "connect4",
  "players": [
    { "userId": "string", "username": "player1" },
    { "userId": "string", "username": "player2" }
  ],
  "status": "in_progress",
  "gameId": "string"
}
```

**Errors:**

- `400` Match invalid, already full, division mismatch, or challenge
  restriction
- `403` Invalid credentials

---

#### `POST /api/ranking/match/:matchId/result`

Records the result of a completed match and updates Elo ratings.

Behavior:

- Only valid after the match is completed
- Updates both players’ Elo and divisions
- Stores match history

**Request Body:**

```json
{
  "auth": {
    "username": "string",
    "password": "string"
  },
  "payload": {
    "winnerId": "string"
  }
}
```

**Response `200`:**

```json
{
  "winnerId": "string",
  "loserId": "string",
  "winnerEloChange": 16,
  "loserEloChange": -16,
  "winnerNewElo": 1016,
  "loserNewElo": 984
}
```

**Errors:**

- `400` Match not found, already completed, or invalid winner
- `403` Invalid credentials

---

#### `GET /api/ranking/match/:matchId`

Returns full information about a ranked match.

**Response `200`:**

```json
{
  "matchId": "string",
  "gameKey": "guess",
  "players": [
    {
      "userId": "string",
      "username": "string",
      "display": "string",
      "createdAt": "timestamp"
    }
  ],
  "winnerId": null,
  "eloChanges": {},
  "updatedRatings": {
    "playerId": 1016
  },
  "status": "waiting | in_progress | completed",
  "gameId": "string",
  "createdAt": "timestamp",
  "completedAt": "timestamp | null"
}
```

**Errors:**

- `404` Match not found

---

#### `GET /api/ranking/match/eligible/:username/:gameKey`

Returns all matches that the player is eligible to join.

Eligibility rules:

- Match must be `waiting`
- Same game
- Not created by the user
- Not a private challenge
- Same division

If the player has no ranking yet, one is created automatically.

**Response `200`:**

```json
[
  {
    "matchId": "string",
    "gameKey": "nim",
    "players": [
      {
        "userId": "string",
        "username": "string",
        "display": "string",
        "createdAt": "timestamp"
      }
    ],
    "winnerId": null,
    "eloChanges": {},
    "status": "waiting",
    "createdAt": "timestamp",
    "completedAt": null
  }
]
```

**Errors:**

- `400` Invalid game key
- `404` User not found

---

#### `GET /api/ranking/match/challenges/:username`

Returns all pending private challenges for the user.

These are matches where:

- status is `waiting`
- challengedUsername matches the user

**Response `200`:**

```json
[
  {
    "matchId": "string",
    "gameKey": "connect4",
    "players": [
      {
        "userId": "string",
        "username": "challenger",
        "display": "challenger",
        "createdAt": "timestamp"
      }
    ],
    "winnerId": null,
    "eloChanges": {},
    "status": "waiting",
    "createdAt": "timestamp",
    "completedAt": null
  }
]
```

**Errors:**

- `404` User not found

---

### 2. Player Rating & Stats

_Relates to US1: 1.2, 1.3, 1.6, 1.7, 1.9, 1.13, 1.16_

#### `GET /api/ranking/player/:username`

Returns all rankings for the player across all games.

- One entry per game
- Returns empty array if no ranked history

**Response `200`:**

```json
[
  {
    "rankingId": "string",
    "userId": "string",
    "user": {
      "username": "string",
      "display": "string",
      "createdAt": "timestamp"
    },
    "gameKey": "nim",
    "eloRating": 1000,
    "wins": 3,
    "losses": 1,
    "division": "Silver",
    "leagueId": "string",
    "seasonId": "string",
    "matchHistory": ["matchId1", "matchId2"]
  }
]
```

**Errors:**

- `404` User not found

---

#### `GET /api/ranking/player/:username/:gameKey`

Returns ranking info for a specific game.

**Response `200`:**

```json
{
  "rankingId": "string",
  "userId": "string",
  "user": {
    "username": "string",
    "display": "string",
    "createdAt": "timestamp"
  },
  "gameKey": "guess",
  "eloRating": 1032,
  "wins": 4,
  "losses": 2,
  "division": "Silver",
  "leagueId": "string",
  "seasonId": "string",
  "matchHistory": ["matchId1", "matchId2"]
}
```

**Errors:**

- `400` Invalid game key
- `404` User or ranking not found

---

#### `GET /api/ranking/player/:username/:gameKey/history`

Returns ranked match history for a player.

**Response `200`:**

```json
[
  {
    "matchId": "string",
    "gameKey": "nim",
    "players": [
      {
        "userId": "string",
        "username": "string",
        "display": "string",
        "createdAt": "timestamp"
      }
    ],
    "winnerId": "string",
    "eloChanges": {
      "playerId1": 16,
      "playerId2": -16
    },
    "updatedRatings": {
      "playerId1": 1016,
      "playerId2": 984
    },
    "status": "completed",
    "gameId": "string",
    "createdAt": "timestamp",
    "completedAt": "timestamp"
  }
]
```

**Errors:**

- `400` Invalid game key
- `404` User not found

---

#### `GET /api/ranking/leaderboard/:gameKey`

Returns leaderboard sorted by Elo descending.

**Response `200`:**

```json
[
  {
    "rankingId": "string",
    "userId": "string",
    "user": {
      "username": "string",
      "display": "string",
      "createdAt": "timestamp"
    },
    "gameKey": "connect4",
    "eloRating": 1280,
    "wins": 12,
    "losses": 5,
    "division": "Gold",
    "leagueId": "string",
    "seasonId": "string",
    "matchHistory": ["matchId1", "matchId2"]
  }
]
```

**Errors:**

- `400` Invalid game key

---

### 3. League Standings

_Relates to US1: 1.10, 1.11, 1.12, 1.14_

#### `GET /api/ranking/leagues/:gameKey`

Returns all divisions for a game in the active season.

**Response `200`:**

```json
[
  {
    "leagueId": "string",
    "division": "Bronze",
    "eloMin": 0,
    "eloMax": 999,
    "playerCount": 14
  },
  {
    "leagueId": "string",
    "division": "Silver",
    "eloMin": 1000,
    "eloMax": 1199,
    "playerCount": 21
  }
]
```

**Errors:**

- `400` Invalid game key

---

#### `GET /api/ranking/leagues/:gameKey/:division`

Returns standings for a division.

Players are sorted by Elo.

**Response `200`:**

```json
[
  {
    "rank": 1,
    "userId": "string",
    "user": {
      "username": "string",
      "display": "string",
      "createdAt": "timestamp"
    },
    "eloRating": 1350,
    "wins": 20,
    "losses": 5
  }
]
```

**Errors:**

- `400` Invalid game key, or invalid division.

---

### 4. Friends System

_Relates to US3: 3.1–3.8_

All endpoints are prefixed with `/api/friends`.

---

#### `GET /api/friends/:username`

Returns the accepted friends list for the given user.

**Response `200`:**

```json
[
  {
    "username": "string",
    "display": "string",
    "createdAt": "timestamp"
  }
]
```

**Errors:**

- `404` User not found

---

#### `GET /api/friends/:username/requests/incoming`

Returns all pending incoming friend requests for the given user.

Each request includes the request ID, the sender's safe user info, the current
status, and when the request was created.

**Response `200`:**

```json
[
  {
    "requestId": "string",
    "from": {
      "username": "string",
      "display": "string",
      "createdAt": "timestamp"
    },
    "status": "pending",
    "createdAt": "timestamp"
  }
]
```

**Errors:**

- `404` User not found

---

#### `POST /api/friends/request`

Sends a friend request from the authenticated user to another user.

Behavior:

- The target user must exist
- A user cannot send a friend request to themselves
- Duplicate pending requests are not allowed
- Existing accepted friendships also block a new request

**Request Body:**

```json
{
  "auth": {
    "username": "string",
    "password": "string"
  },
  "payload": {
    "toUsername": "string"
  }
}
```

**Response `201`:**

```json
{
  "requestId": "string"
}
```

**Errors:**

- `400` Poorly-formed request
- `403` Invalid credentials
- `409` User not found, cannot friend yourself, duplicate pending request, or
  already friends

---

#### `POST /api/friends/request/:requestId/respond`

Accepts or declines an incoming friend request.

Behavior:

- The authenticated user must be the addressee of the request
- The request must still be pending
- `accept: true` marks it as accepted
- `accept: false` marks it as declined

**Request Body:**

```json
{
  "auth": {
    "username": "string",
    "password": "string"
  },
  "payload": {
    "accept": true
  }
}
```

**Response `200`:**

```json
{
  "success": true
}
```

**Errors:**

- `400` Poorly-formed request, request not found, not authorized to respond,
  or request already handled
- `403` Invalid credentials

---

#### `DELETE /api/friends/:username`

Removes an accepted friendship with the given user.

Behavior:

- The authenticated user must already be friends with `:username`
- The backend removes the friendship by changing the stored relationship
  status

**Request Body:**

```json
{
  "auth": {
    "username": "string",
    "password": "string"
  },
  "payload": {}
}
```

**Response `200`:**

```json
{
  "message": "Friend removed successfully."
}
```

**Errors:**

- `400` Poorly-formed request, user not found, or friendship not found
- `403` Invalid credentials

---

## Elo Rating Formula

Ratings are updated after every ranked match using the backend Elo
implementation.

### Expected Score

For Player A vs Player B:

- `RA` = Player A's current Elo rating
- `RB` = Player B's current Elo rating

Expected probability that Player A wins:

```
EA = 1 / (1 + 10^((RB - RA) / 1000))
EB = 1 - EA
```

At a 1000 Elo difference, the higher-rated player has ~91% chance to win.

---

### Rating Update

After the match:

- `SA` = actual score for A (win = 1, loss = 0)
- `SB` = actual score for B (win = 1, loss = 0)
- `K` = 32 (fixed constant in backend)

New ratings:

```
RA' = RA + K * (SA - EA)
RB' = RB + K * (SB - EB)
```

### Implementation Details (Backend Behavior)

- Elo changes are **rounded to integers** before applying:
  ```
  winnerDelta = round(K * (1 - EA))
  loserDelta  = round(K * (0 - EB))
  ```
- The server returns:
  - `winnerEloChange`
  - `loserEloChange`
  - `winnerNewElo`
  - `loserNewElo`
- Ratings are clamped to a minimum of `0`
- Updates are applied in `POST /api/ranking/match/:matchId/result`
- Ratings update **only for ranked matches**
- Player division and league are automatically recalculated after each update

---

### League Division Thresholds (Current)

| Division | Elo Range   |
| -------- | ----------- |
| Bronze   | 0 – 999     |
| Silver   | 1000 – 1199 |
| Gold     | 1200 – 1399 |
| Platinum | 1400 – 1599 |
| Diamond  | 1600+       |

---

## Notes

- Ratings update **only for ranked matches**
- Elo updates are computed in `POST /api/ranking/match/:matchId/result`
- Default Elo for new players: **1000**
- All ranked games (`nim`, `guess`, `connect4`) share the same Elo system
- K-factor is **fixed at 32**
- Elo changes are **rounded to integers**
- Ratings are clamped at a minimum of `0`
- League divisions are recalculated automatically after rating updates
