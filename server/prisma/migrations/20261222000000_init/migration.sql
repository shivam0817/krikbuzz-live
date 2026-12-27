CREATE TYPE "Role" AS ENUM ('FAN', 'ADMIN');
CREATE TYPE "MatchStatus" AS ENUM ('LIVE', 'COMPLETE');

CREATE TABLE "User" (
  "id" TEXT PRIMARY KEY,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL UNIQUE,
  "passwordHash" TEXT NOT NULL,
  "role" "Role" NOT NULL DEFAULT 'FAN',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "Match" (
  "id" TEXT PRIMARY KEY,
  "name" TEXT NOT NULL,
  "teamA" TEXT NOT NULL,
  "teamB" TEXT NOT NULL,
  "status" "MatchStatus" NOT NULL DEFAULT 'LIVE',
  "inningsId" INTEGER NOT NULL DEFAULT 1,
  "currentOver" INTEGER NOT NULL DEFAULT 1,
  "currentBall" INTEGER NOT NULL DEFAULT 0,
  "runs" INTEGER NOT NULL DEFAULT 0,
  "wickets" INTEGER NOT NULL DEFAULT 0,
  "legalBalls" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "Innings" (
  "id" TEXT PRIMARY KEY,
  "matchId" TEXT NOT NULL,
  "innings" INTEGER NOT NULL,
  "battingTeam" TEXT NOT NULL,
  "runs" INTEGER NOT NULL DEFAULT 0,
  "wickets" INTEGER NOT NULL DEFAULT 0,
  "legalBalls" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "Innings_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  UNIQUE ("matchId","innings")
);

CREATE TABLE "Ball" (
  "id" TEXT PRIMARY KEY,
  "matchId" TEXT NOT NULL,
  "inningsId" TEXT NOT NULL,
  "seq" INTEGER NOT NULL,
  "innings" INTEGER NOT NULL,
  "overNumber" INTEGER NOT NULL,
  "ballNumber" INTEGER NOT NULL,
  "runs" INTEGER NOT NULL,
  "battingRuns" INTEGER NOT NULL DEFAULT 0,
  "wides" INTEGER NOT NULL DEFAULT 0,
  "noBalls" INTEGER NOT NULL DEFAULT 0,
  "wicket" BOOLEAN NOT NULL DEFAULT FALSE,
  "legalBall" BOOLEAN NOT NULL,
  "striker" TEXT NOT NULL,
  "bowler" TEXT NOT NULL,
  "commentary" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Ball_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "Ball_inningsId_fkey" FOREIGN KEY ("inningsId") REFERENCES "Innings"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  UNIQUE ("matchId","seq")
);
CREATE INDEX "Ball_matchId_seq_idx" ON "Ball"("matchId","seq");

CREATE TABLE "Prediction" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "matchId" TEXT NOT NULL,
  "innings" INTEGER NOT NULL,
  "overNumber" INTEGER NOT NULL,
  "bucket" TEXT NOT NULL,
  "points" INTEGER,
  "scored" BOOLEAN NOT NULL DEFAULT FALSE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Prediction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "Prediction_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  UNIQUE ("userId","matchId","innings","overNumber")
);
CREATE INDEX "Prediction_matchId_innings_overNumber_idx" ON "Prediction"("matchId","innings","overNumber");

CREATE TABLE "UserScore" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL UNIQUE,
  "matchId" TEXT NOT NULL,
  "totalPoints" INTEGER NOT NULL DEFAULT 0,
  "correctPredictions" INTEGER NOT NULL DEFAULT 0,
  "totalPredictions" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "UserScore_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  UNIQUE ("userId","matchId")
);

CREATE TABLE "ChatMessage" (
  "id" TEXT PRIMARY KEY,
  "matchId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "text" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ChatMessage_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ChatMessage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "ChatMessage_matchId_createdAt_idx" ON "ChatMessage"("matchId","createdAt");
