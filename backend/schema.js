import { pgTable, pgEnum, text, integer, timestamp } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { createId } from '@paralleldrive/cuid2';

// --- ENUMS ---
export const interviewStatusEnum = pgEnum('InterviewStatus', ['STARTED', 'COMPLETED', 'ABANDONED']);
export const messageSenderEnum = pgEnum('MessageSender', ['USER', 'AI']);

// --- CORE MODELS ---

export const users = pgTable('User', {
  id:           text('id').primaryKey().$defaultFn(() => createId()),
  email:        text('email').notNull().unique(),
  passwordHash: text('passwordHash').notNull(),
  name:         text('name').notNull(),
  targetRole:   text('targetRole').notNull().default('Full-Stack Developer'),
  createdAt:    timestamp('createdAt', { mode: 'date' }).notNull().defaultNow(),
  updatedAt:    timestamp('updatedAt', { mode: 'date' }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const mockInterviews = pgTable('MockInterview', {
  id:        text('id').primaryKey().$defaultFn(() => createId()),
  userId:    text('userId').notNull().references(() => users.id, { onDelete: 'cascade' }),
  role:      text('role').notNull(),
  status:    interviewStatusEnum('status').notNull().default('STARTED'),
  score:     integer('score'),
  feedback:  text('feedback'),
  createdAt: timestamp('createdAt', { mode: 'date' }).notNull().defaultNow(),
  updatedAt: timestamp('updatedAt', { mode: 'date' }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const interviewMessages = pgTable('InterviewMessage', {
  id:               text('id').primaryKey().$defaultFn(() => createId()),
  interviewId:      text('interviewId').notNull().references(() => mockInterviews.id, { onDelete: 'cascade' }),
  sender:           messageSenderEnum('sender').notNull(),
  text:             text('text').notNull(),
  questionScore:    integer('questionScore'),
  questionFeedback: text('questionFeedback'),
  createdAt:        timestamp('createdAt', { mode: 'date' }).notNull().defaultNow(),
});

// --- RELATIONS (for relational query API: db.query.*) ---

export const usersRelations = relations(users, ({ many }) => ({
  interviews: many(mockInterviews),
}));

export const mockInterviewsRelations = relations(mockInterviews, ({ one, many }) => ({
  user: one(users, {
    fields: [mockInterviews.userId],
    references: [users.id],
  }),
  messages: many(interviewMessages),
}));

export const interviewMessagesRelations = relations(interviewMessages, ({ one }) => ({
  interview: one(mockInterviews, {
    fields: [interviewMessages.interviewId],
    references: [mockInterviews.id],
  }),
}));
