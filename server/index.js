
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
const server = http.createServer(app);

// Enable CORS for development
app.use(cors());

// Serve static files from the dist directory (when built)
app.use(express.static(path.join(__dirname, '../dist')));

// Catch-all route for SPA (must be after static files)
// Using regex /.*/ to avoid PathError in Express 5 with path-to-regexp
app.get(/.*/, (req, res, next) => {
  // If it's a request for a file (like .js or .css), don't serve index.html
  if (req.path.includes('.')) {
    return next();
  }
  res.sendFile(path.join(__dirname, '../dist/index.html'));
});

const io = new Server(server, {
  cors: {
    origin: "*", // Allow all origins for local network access
    methods: ["GET", "POST"]
  }
});

// Store the current score in memory
let currentScore = {
  status: 'SETUP',
  runs: 0,
  wickets: 0,
  overs: 0,
  balls: 0,
  recentThisOver: [],
  inningsOver: false,
  targetOvers: 20,
  maxWickets: 10,
  matchSettings: {
    format: 'T20',
    targetOvers: 20,
    maxWickets: 10,
    playersPerTeam: 11,
    isUnlimitedOvers: false,
    rules: 'STANDARD'
  },
  teams: {
    teamA: { name: 'Team A', players: [] },
    teamB: { name: 'Team B', players: [] }
  },
  scorerId: null // ID of the connected socket that has scorer privileges
};

io.on('connection', (socket) => {
  console.log('A user connected:', socket.id);

  // Send the current score to the new client immediately
  socket.emit('scoreUpdated', currentScore);

  // Handle Scorer Request
  socket.on('requestScorer', () => {
    if (!currentScore.scorerId || currentScore.scorerId === socket.id) {
      currentScore.scorerId = socket.id;
      io.emit('scoreUpdated', currentScore);
      socket.emit('scorerGranted');
    } else {
      socket.emit('scorerDenied', { currentScorerId: currentScore.scorerId });
    }
  });

  socket.on('releaseScorer', () => {
    if (currentScore.scorerId === socket.id) {
      currentScore.scorerId = null;
      io.emit('scoreUpdated', currentScore);
    }
  });

  // Listen for score updates from the scorer
  socket.on('updateScore', (newScore) => {
    // Only allow update if sender is the scorer
    if (currentScore.scorerId === socket.id) {
      console.log('Score updated by scorer');
      currentScore = newScore;
      // Ensure scorerId is persisted in the state
      currentScore.scorerId = socket.id;
      io.emit('scoreUpdated', currentScore);
    } else {
      console.log('Unauthorized score update attempt');
    }
  });

  // Listen for reset requests
  socket.on('resetInnings', (resetScore) => {
    if (currentScore.scorerId === socket.id) {
      console.log('Innings reset');
      currentScore = resetScore;
      currentScore.scorerId = socket.id;
      io.emit('scoreUpdated', currentScore);
    }
  });

  // Listen for Start Match
  socket.on('startMatch', (data) => {
    if (currentScore.scorerId === socket.id) {
      console.log('Match started:', data);
      currentScore.matchSettings = data.settings;
      currentScore.teams = data.teams;
      if (data.scoreState) {
        currentScore = { ...currentScore, ...data.scoreState };
      }
      currentScore.status = 'LIVE';
      currentScore.scorerId = socket.id;
      io.emit('scoreUpdated', currentScore);
    }
  });

  // Listen for Update Match Settings (Pre-match or Mid-match edits)
  socket.on('updateMatchSettings', (data) => {
    if (currentScore.scorerId === socket.id) {
      console.log('Match settings updated:', data);
      currentScore.matchSettings = data.settings;
      currentScore.teams = data.teams;
      // If we are just updating settings, we might not want to change status if it's already live
      // But if it's 'startMatch' equivalent, we do.
      if (data.status) {
        currentScore.status = data.status;
      }

      if (data.scoreState) {
        currentScore = { ...currentScore, ...data.scoreState };
        currentScore.scorerId = socket.id;
      }

      io.emit('scoreUpdated', currentScore);
    }
  });


  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
    if (currentScore.scorerId === socket.id) {
      console.log('Scorer disconnected, releasing lock');
      currentScore.scorerId = null;
      io.emit('scoreUpdated', currentScore);
    }
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server is running on port ${PORT}`);
});
