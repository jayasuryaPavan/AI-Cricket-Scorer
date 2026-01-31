export interface BallEvent {
  display: string;
  runs: number;
  isWicket: boolean;
  isLegalDelivery: boolean;
  extraType?: 'wide' | 'no_ball';
  isMiss?: boolean; // For Box Cricket
  strikerId?: string;
  bowlerId?: string;
}

export interface Player {
  id: string;
  name: string;
}

export interface Team {
  name: string;
  players: Player[];
}

export interface MatchSettings {
  format: string; // 'T20', 'ODI', 'Test', 'Box Cricket', 'Custom'
  targetOvers: number;
  maxWickets: number;
  playersPerTeam: number;
  isUnlimitedOvers: boolean;
  rules: 'STANDARD' | 'BOX';
  allowedRuns: number[]; // e.g. [0, 1, 2, 3, 4, 6]
  allowedExtras: ('wide' | 'no_ball' | 'leg_bye' | 'bye' | 'miss')[]; // 'miss' is specific to Box
}

export interface InningsData {
  battingTeam: 'Team A' | 'Team B';
  runs: number;
  wickets: number;
  overs: number;
  balls: number;
  playerStats: {
    [playerId: string]: PlayerStats;
  };
}

export interface ScoreState {
  // Game State
  status: 'SETUP' | 'TOSS' | 'OPENERS' | 'LIVE' | 'COMPLETED' | 'SELECT_BATSMAN' | 'SELECT_BOWLER';
  previousStatus?: 'SETUP' | 'TOSS' | 'OPENERS' | 'LIVE' | 'COMPLETED' | 'SELECT_BATSMAN' | 'SELECT_BOWLER';

  // Toss
  tossResult?: {
    winner: 'Team A' | 'Team B';
    decision: 'BAT' | 'BOWL';
  };

  // Scoring
  runs: number;
  wickets: number;
  overs: number;
  balls: number;
  recentThisOver: BallEvent[];
  inningsOver: boolean;

  // Box Cricket / Advanced Tracking
  consecutiveMisses?: number;
  consecutiveDots?: number;

  // Current Players
  currentBowler?: string; // Player ID
  previousBowler?: string; // Player ID of bowler who finished previous over
  currentBatsmen?: string[]; // Player IDs (Size 1 for Box, 2 for Standard)
  outBatsmen: string[]; // List of IDs of players who are out

  // Configuration
  matchSettings: MatchSettings;
  teams: {
    teamA: Team;
    teamB: Team;
  };

  // Scorer Info (Client-side mainly, but good to type)
  scorerId?: string | null;

  // Detailed Statistics
  playerStats: {
    [playerId: string]: PlayerStats;
  };

  // Innings History (for multi-innings matches)
  inningsHistory?: InningsData[];
  currentInnings?: number; // 1 or 2
}

export interface PlayerStats {
  // Batting
  runs: number;
  ballsFaced: number;
  fours: number;
  sixes: number;
  zeros: number; // Dots
  ones: number;
  twos: number;
  threes: number;
  isOut: boolean;
  howOut?: string; // e.g., 'bowled', 'caught'

  // Bowling
  oversBowled: number; // calculated from ballsBowled
  ballsBowled: number; // Legal deliveries
  runsConceded: number;
  wickets: number;
  wides: number;
  noBalls: number;
}
