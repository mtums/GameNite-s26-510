## Current Game logic implementation and how it applies to Connect4

`server/src/games/gameLogic.ts` `gameLogic` interface contains:

- `maxPlayers`: 2
- `minPlayers`: 2 --> an extension for user story 2 is to allow a player to
  play against a low-level AI opponent. Will need to update minPlayers if we
  implement this \
  \
  Functions include, with appropriate logic for Connect4:
- `start`: render an empty board, 7 columns x 6 rows
- `update`: add a player's piece to the board, we'll need to make sure that
  the piece falls to the bottom of the board, whether that's the bottom or on
  another piece
- `isDone`: check if a player has 4 spots in a row or if the board is
  completely full
- `viewAs`: create view for a given player, same visibility for everyone (same
  as other games)
- `tagView`: adds the correct game key to the game view (will need a new type
  for connnect4)
- `describeMove`: generates suffix for human readable move (either "p1 drops",
  "p2 drops", "p1 wins", "p2 wins", or "tie)\
  Will need to define a new type of state for connect4:
- `board`: 2D array, 6 rows x 7 cols
- `nextPlayer`: 0 or 1
- `winner`: 0 | 1 | "tie" | null\
  **Use `shared/src/games/nim.types.ts` as a reference for the types**

## Game types

`shared/src/game.types.ts/GameInfo` GameMakeMovePayload: takes in gameId and
move which is unknown. Move will likely be a coordinate for connect4\
Pattern for connect4:

- import new view type for connect4 into GameInfo
- add a new GameKey for connect4 (zliteral("connect")) or something similar
- add a new type for connect4 to TaggedGameView

## Web socket info

`shared/src/socket.types.ts`

#### Game related socket types for client to server communication

- `gameJoinAsPlayer: (payload: WithAuth<string>) => void;` \
  Join the game lobby as a player
- `gameMakeMove: (payload: WithAuth<GameMakeMovePayload>) => void;` \
  Send a move
- `gameStart: (payload: WithAuth<string>) => void;`\
  Start the game once enough players have joined
- `gameWatch: (payload: WithAuth<string>) => void;`\
  Join the game as a spectator\
  \
  All of these take a WithAtuh object

#### Game related socket types for server to client communication

- `gamePlayersUpdated: (payload: SafeUserInfo[]) => void;`\
  fires when players join/leave the lobby
- `gameStateUpdated: (payload: TaggedGameView & { forPlayer: boolean }) => void;`\
  Fires
  after every move, sends a game-specific view and a boolean to say if it's a
  player or spectator
- `gameWatched: (payload: GamePlayInfo) => void;`\
  confirms that a user has joined as a spectator\
  \
  \
  General flow:
- player calls gameMakeMove with their move
- server processes it, updates state
- server sends gameStateUpdated to everyone in the game
- react re-renders it with a new view

## New Game steps from readme

To create a new game `example`, you need to take the following steps:

- In a new file `shared/src/games/example.types.ts`, define the game's state:
  what gets stored on the server as an ExampleState, what gets sent to players
  as an ExampleView, and what players send as moves as an ExampleMove.
- In the existing file `shared/src/game.types.ts`:
- The ExampleView needs to be imported from
  `shared/src/games/example.types.ts`.
- Everything in `shared/src/games/example.ts` file needs be exported (so it
  can be used in other files that import `game.types.ts`).
- The GameKey example needs to be added to `zGameKey` and
  `{ type: 'example'; view: ExampleView }` needs to be added to
  `TaggedGameView`.
- In a new file `server/src/games/example.ts`, the rules of the game, which
  are evaluated in the backend server, need to be added. This file should
  export `exampleLogic` and `exampleGameService`.
- In the existing file `server/src/services/game.service.ts`, the mapping from
  example to `exampleGameService` needs to be added to `gameServices`.
- In a new file `client/src/games/ExampleGame.tsx`, a React component
  `ExampleGame` needs to be defined, which takes
  `GameProps<ExampleView, ExampleMove>` as its props.
- In the existing file `client/src/games/GameDispatch.tsx`, a case statement
  for 'example' needs to be added.
- In the existing file `client/src/util/consts.ts`, a mapping from example to
  the user-facing name for the game needs to be added.
