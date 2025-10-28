import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { db } from './db/index.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server is running' });
});

// Player stats endpoints
app.get('/api/players/:id/stats', async (req, res) => {
  try {
    // TODO: Implement player stats retrieval from database
    res.json({ 
      playerId: req.params.id,
      wins: 0,
      losses: 0,
      totalFights: 0
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/players/:id/stats', async (req, res) => {
  try {
    // TODO: Implement player stats update in database
    res.json({ 
      success: true,
      message: 'Stats updated successfully'
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Match history endpoints
app.get('/api/matches', async (req, res) => {
  try {
    // TODO: Implement match history retrieval from database
    res.json({ matches: [] });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/matches', async (req, res) => {
  try {
    // TODO: Implement match recording in database
    res.json({ 
      success: true,
      matchId: Date.now()
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
