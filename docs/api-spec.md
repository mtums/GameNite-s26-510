# API Specification – GameNite Competitive Mode

**Version:** Sprint 0

---

## Overview

This document defines the REST API endpoints for GameNite's competitive mode
features, covering ranked matchmaking, league progression, Elo-based rating
updates, and the friends system. All endpoints are prefixed with `/api/v1`.
Requests and responses use `application/json`. Authentication is assumed via
the existing GameNite session/auth mechanism.

User stories referenced: **US1** (Ranked Mode), **US2** (Connect 4 / Games),
**US3** (Friends System).

---

## Data Models (Summary)

### Player Rating

```json
{
  "playerId": "string",
  "gameMode": "connect4 | nim",
  "eloRating": "number (default: 1000)",
  "wins": "number",
  "losses": "number",
  "leagueId": "string",
  "division": "Bronze | Silver | Gold | Platinum | Diamond",
  "seasonId": "string",
  "matchHistory": ["matchId"]
}
```

### Ranked Match

```json
{
  "matchId": "string",
  "gameMode": "connect4 | nim",
  "ranked": "boolean",
  "players": ["playerId"],
  "winnerId": "string | null",
  "eloChanges": { "playerId": "number" },
  "status": "waiting | in_progress | completed",
  "createdAt": "timestamp",
  "completedAt": "timestamp | null"
}
```

### League

```json
{
  "leagueId": "string",
  "seasonId": "string",
  "division": "Bronze | Silver | Gold | Platinum | Diamond",
  "eloMin": "number",
  "eloMax": "number",
  "players": ["playerId"]
}
```

### Friend Connection

```json
{
  "requesterId": "string",
  "addresseeId": "string",
  "status": "pending | accepted | declined",
  "createdAt": "timestamp",
  "updatedAt": "timestamp"
}
```

---

## Endpoints

---

### 1. Ranked Matchmaking

_Relates to US1: 1.1, 1.4, 1.5, 1.7, 1.9_

#### `POST /ranked/match`

Create or join a ranked match queue for a given game mode.

**Request Body:**

```json
{
  "playerId": "string",
  "gameMode": "connect4 | nim"
}
```

**Response `201`:**

```json
{
  "matchId": "string",
  "status": "waiting | in_progress",
  "players": ["playerId"],
  "gameMode": "string"
}
```

**Response `400`:** Player already in an active match.

---

#### `GET /ranked/match/:matchId`

Get the current state of a ranked match.

**Response `200`:**

```json
{
  "matchId": "string",
  "gameMode": "string",
  "ranked": true,
  "players": ["playerId"],
  "status": "waiting | in_progress | completed",
  "winnerId": "string | null",
  "eloChanges": { "playerId": "number" },
  "createdAt": "timestamp",
  "completedAt": "timestamp | null"
}
```

---

#### `POST /ranked/match/:matchId/result`

Submit the result of a completed ranked match. Triggers Elo rating updates

**Request Body:**

```json
{
  "winnerId": "string"
}
```

**Response `200`:**

```json
{
  "matchId": "string",
  "winnerId": "string",
  "eloChanges": {
    "playerId1": "+18",
    "playerId2": "-18"
  },
  "updatedRatings": {
    "playerId1": 1018,
    "playerId2": 982
  }
}
```

**Response `404`:** Match not found. **Response `409`:** Match already
completed.

---

### 2. Player Rating & Stats

_Relates to US1: 1.2, 1.3, 1.6, 1.7, 1.9, 1.13, 1.16_

#### `GET /players/:playerId/rating`

Get a player's Elo rating and ranked stats for all game modes

**Response `200`:**

```json
{
  "playerId": "string",
  "ratings": [
    {
      "gameMode": "connect4",
      "eloRating": 1050,
      "wins": 10,
      "losses": 4,
      "division": "Silver",
      "leagueId": "string"
    }
  ]
}
```

---

#### `GET /players/:playerId/history`

Get a player's ranked match history. _Relates to US1: 1.16_

**Query Params:** `gameMode` (optional), `limit` (default 20), `offset`
(default 0)

**Response `200`:**

```json
{
  "playerId": "string",
  "matches": [
    {
      "matchId": "string",
      "gameMode": "string",
      "opponentId": "string",
      "result": "win | loss",
      "eloChange": 18,
      "playedAt": "timestamp"
    }
  ]
}
```

---

#### `GET /rankings`

Get a global leaderboard of all players ordered by Elo rating. _Relates to
US1: 1.13_

**Query Params:** `gameMode` (required), `limit` (default 50), `offset`
(default 0)

**Response `200`:**

```json
{
  "gameMode": "string",
  "rankings": [
    {
      "rank": 1,
      "playerId": "string",
      "username": "string",
      "eloRating": 1400,
      "division": "Diamond"
    }
  ]
}
```

---

### 3. League Standings

_Relates to US1: 1.10, 1.11, 1.12, 1.14_

#### `GET /leagues`

Get all active league divisions for a given season and game mode.

**Query Params:** `seasonId` (required), `gameMode` (required)

**Response `200`:**

```json
{
  "seasonId": "string",
  "gameMode": "string",
  "leagues": [
    {
      "leagueId": "string",
      "division": "Gold",
      "eloMin": 1200,
      "eloMax": 1399,
      "playerCount": 34
    }
  ]
}
```

---

#### `GET /leagues/:leagueId/standings`

Get the standings table for a specific league division. _Relates to US1: 1.12_

**Response `200`:**

```json
{
  "leagueId": "string",
  "division": "string",
  "seasonId": "string",
  "standings": [
    {
      "rank": 1,
      "playerId": "string",
      "username": "string",
      "eloRating": 1350,
      "wins": 20,
      "losses": 5
    }
  ]
}
```

---

#### `GET /players/:playerId/league`

Get the league division a player is currently assigned to. _Relates to US1:
1.10_

**Response `200`:**

```json
{
  "playerId": "string",
  "seasonId": "string",
  "gameMode": "string",
  "leagueId": "string",
  "division": "Silver",
  "eloRating": 1080
}
```

---

### 4. Friends System

_Relates to US3: 3.1–3.8_

#### `POST /friends/request`

Send a friend request to another player. _Relates to US3: 3.1, 3.2_

**Request Body:**

```json
{
  "requesterId": "string",
  "addresseeId": "string"
}
```

**Response `201`:**

```json
{
  "requestId": "string",
  "status": "pending",
  "createdAt": "timestamp"
}
```

**Response `409`:** Friend request already exists or players are already
friends.

---

#### `PATCH /friends/request/:requestId`

Accept or decline a friend request -- partial modificatiosn _Relates to US3:
3.3, 3.4_

**Request Body:**

```json
{
  "status": "accepted | declined"
}
```

**Response `200`:**

```json
{
  "requestId": "string",
  "status": "accepted | declined",
  "updatedAt": "timestamp"
}
```

---

#### `GET /players/:playerId/friends`

Get a player's full friends list. _Relates to US3: 3.6_

**Response `200`:**

```json
{
  "playerId": "string",
  "friends": [
    {
      "playerId": "string",
      "username": "string",
      "eloRating": 1100,
      "division": "Silver"
    }
  ]
}
```

---

#### `DELETE /friends/:friendshipId`

Remove a friend. _Relates to US3: 3.11_

**Response `200`:**

```json
{
  "message": "Friend removed successfully."
}
```

---

## Elo Rating Formula

Ratings are updated after every ranked match using a standard Elo-style
update.

### Expected Score

For Player A vs Player B:

- `RA` = Player A's current Elo rating
- `RB` = Player B's current Elo rating

Expected probability that Player A wins:

```
EA = 1 / (1 + 10^((RB - RA) / 1000))
EB = 1 - EA
```

This means that if a player is 1000 elo points higher then their opponent,
there is around a 91% chance of them winning

### Rating Update

After the match:

- `SA` = actual score for A (win = 1, loss = 0)
- `SB` = actual score for B (win = 1, loss = 0)
- `K` = rating adjustment constant (default: 32)

New ratings:

```
RA' = RA + K * (SA - EA)
RB' = RB + K * (SB - EB)
```

### Implementation Notes

- Ratings update **only for ranked matches**.
- The server computes `eloChanges` and `updatedRatings` in
  `POST /ranked/match/:matchId/result`.
- `K` is configurable so we can tune competitiveness after observing real
  match data.
- Ratings are clamped at a minimum of `0` to prevent negative values.
- League divisions are recalculated automatically after rating updates.

### League division thresholds (proposed):

| Division | Elo Range   |
| -------- | ----------- |
| Bronze   | 0 – 999     |
| Silver   | 1000 – 1499 |
| Gold     | 1500 – 1999 |
| Platinum | 2000 – 2499 |
| Diamond  | 2500+       |

---

## Notes & Open Questions

- WebSocket events for real-time rating/match updates are out of scope for
  this spec and will be defined separately in Sprint 1 once the go/no-go
  decision is made.
- Notification delivery (email/push) for friend requests and match readiness
  will be scoped in Sprint 2.
