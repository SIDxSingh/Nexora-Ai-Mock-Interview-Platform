import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { createServer } from 'http';

// --- Import the Separated WebSocket Service ---
import { setupInterviewSocket } from './services/interviewSocket.js';

// --- Route Imports ---
import interviewRoutes from './routes/interviews.js';
import authRoutes from './routes/auth.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5001;

// --- Global Middlewares ---
app.use(helmet());
app.use(express.json());
app.use(cookieParser());
app.use(cors({
  // Dynamically accepts whatever local port your frontend happens to be running on
  origin: function (origin, callback) {
    callback(null, true);
  },
  credentials: true,
}));

// --- REST API Routes ---
app.use('/api/auth', authRoutes);
app.use('/api/interviews', interviewRoutes);

app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'Nexora Backend is Live!' });
});

// --- Server & WebSocket Initialization ---
// 1. Create a native HTTP server wrapping your Express app
const httpServer = createServer(app);

// 2. Attach the live interview WebSocket engine to the HTTP server
setupInterviewSocket(httpServer);

// --- Start the Engine ---
httpServer.listen(PORT, async () => {
  console.log(`🚀 REST API running on port ${PORT}`);
  console.log(`🔌 WebSocket Engine active on ws://localhost:${PORT}/ws/interview`);

  // Ensure at least one default user exists for guest interviews
  try {
    const { users } = await import('./schema.js');
    const { db } = await import('./db.js');
    const existingUsers = await db.select().from(users).limit(1);
    if (existingUsers.length === 0) {
      await db.insert(users).values({
        name: 'Guest User',
        email: 'guest@example.com',
        passwordHash: 'guest_hashed_password',
        targetRole: 'Full-Stack Developer'
      });
      console.log('👥 Created default Guest User in database.');
    }
  } catch (err) {
    console.error('⚠️ Failed to verify/create default guest user:', err);
  }
});