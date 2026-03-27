import { createRepo } from "./keyv.ts";
import type {
  AuthRecord,
  ChatRecord,
  CommentRecord,
  FriendRecord,
  GameRecord,
  MessageRecord,
  ThreadRecord,
  UserRecord,
  RankingRecord,
  LeagueRecord,
  SeasonRecord,
  RankedMatchRecord,
} from "./models.ts";

export const AuthRepo = createRepo<AuthRecord>("auth");
export const ChatRepo = createRepo<ChatRecord>("chat");
export const CommentRepo = createRepo<CommentRecord>("comment");
export const GameRepo = createRepo<GameRecord>("game");
export const MessageRepo = createRepo<MessageRecord>("message");
export const ThreadRepo = createRepo<ThreadRecord>("thread");
export const UserRepo = createRepo<UserRecord>("user");
// task 1: create repos for ranking, league, and season
export const RankingRepo = createRepo<RankingRecord>("ranking");
export const RankedMatchRepo = createRepo<RankedMatchRecord>("rankedMatch");
export const LeagueRepo = createRepo<LeagueRecord>("league");
export const SeasonRepo = createRepo<SeasonRecord>("season");
export const FriendRepo = createRepo<FriendRecord>("friend");
