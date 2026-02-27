TODO: Look at codebase, start server, explore existing game architecture on
front end

## New Game steps from readme

To create a new game example, you need to take the following steps:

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
