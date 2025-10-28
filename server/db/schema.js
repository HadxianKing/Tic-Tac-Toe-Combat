import { pgTable, serial, varchar, integer, timestamp, boolean } from 'drizzle-orm/pg-core';

// Players table
export const players = pgTable('players', {
  id: serial('id').primaryKey(),
  username: varchar('username', { length: 255 }).notNull().unique(),
  createdAt: timestamp('created_at').defaultNow(),
});

// Player stats table
export const playerStats = pgTable('player_stats', {
  id: serial('id').primaryKey(),
  playerId: integer('player_id').references(() => players.id).notNull(),
  wins: integer('wins').default(0),
  losses: integer('losses').default(0),
  totalFights: integer('total_fights').default(0),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// Match history table
export const matches = pgTable('matches', {
  id: serial('id').primaryKey(),
  player1Id: integer('player1_id').references(() => players.id).notNull(),
  player2Id: integer('player2_id').references(() => players.id),
  winnerId: integer('winner_id').references(() => players.id),
  isTraining: boolean('is_training').default(true),
  duration: integer('duration'),
  createdAt: timestamp('created_at').defaultNow(),
});
