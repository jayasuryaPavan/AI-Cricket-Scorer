import React, { useState, useEffect, useCallback, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { ScoreState, BallEvent, MatchSettings, Team, Player, InningsData } from './types';
import { parseCommand } from './services/commandParser';
import { MicrophoneIcon, PowerIcon } from './components/Icons';
import SetupScreen from './components/SetupScreen';
import TossScreen from './components/TossScreen';
import OpenersScreen from './components/OpenersScreen';
import SelectBatsmanModal from './components/SelectBatsmanModal';
import SelectBowlerModal from './components/SelectBowlerModal';
import ManualScoringPanel from './components/ManualScoringPanel';
import ScorecardModal from './components/ScorecardModal';

const INITIAL_SCORE_STATE: ScoreState = {
  status: 'SETUP',
  runs: 0,
  wickets: 0,
  overs: 0,
  balls: 0,
  recentThisOver: [],
  inningsOver: false, // Standard innings over flag

  // Box Cricket Tracking
  consecutiveMisses: 0,
  consecutiveDots: 0,
  outBatsmen: [],

  matchSettings: {
    format: 'Test',
    targetOvers: 0,
    maxWickets: 3,
    playersPerTeam: 3,
    isUnlimitedOvers: true,
    rules: 'STANDARD',
    allowedRuns: [0, 1, 4, 6], // Box Cricket defaults: 0, 1, 4, 6
    allowedExtras: ['wide', 'no_ball'] // Common extras
  },
  teams: {
    teamA: { name: 'Team A', players: [] },
    teamB: { name: 'Team B', players: [] }
  },
  scorerId: null,
  playerStats: {},
  currentInnings: 1,
  inningsHistory: []
};

const updatePlayerStats = (score: ScoreState, ball: BallEvent, isRevert: boolean = false) => {
  const factor = isRevert ? -1 : 1;
  const strikerId = ball.strikerId;
  const bowlerId = ball.bowlerId;

  const ensureStats = (id: string) => {
    if (!score.playerStats) score.playerStats = {};
    if (!score.playerStats[id]) {
      score.playerStats[id] = {
        runs: 0, ballsFaced: 0, fours: 0, sixes: 0, zeros: 0, ones: 0, twos: 0, threes: 0, isOut: false,
        oversBowled: 0, ballsBowled: 0, runsConceded: 0, wickets: 0, wides: 0, noBalls: 0
      };
    }
    return score.playerStats[id];
  };

  // BATSMAN STATS
  if (strikerId) {
    const stats = ensureStats(strikerId);
    // Runs off bat
    let batRuns = ball.runs;
    if (ball.extraType === 'wide') batRuns = 0;
    if (ball.extraType === 'no_ball') batRuns = ball.runs - 1;

    stats.runs += batRuns * factor;

    // Balls Faced (Legal or No Ball counts. Wide does not)
    if (ball.extraType !== 'wide') {
      stats.ballsFaced += 1 * factor;
    }

    if (batRuns === 4) stats.fours += 1 * factor;
    if (batRuns === 6) stats.sixes += 1 * factor;
    if (batRuns === 0 && ball.extraType !== 'wide') stats.zeros += 1 * factor;
    if (batRuns === 1) stats.ones += 1 * factor;
    if (batRuns === 2) stats.twos += 1 * factor;
    if (batRuns === 3) stats.threes += 1 * factor;

    if (ball.isWicket && factor === 1) stats.isOut = true;
    if (ball.isWicket && factor === -1) stats.isOut = false;
  }

  // BOWLER STATS
  if (bowlerId) {
    const stats = ensureStats(bowlerId);
    if (ball.isLegalDelivery) {
      stats.ballsBowled += 1 * factor;
    }
    stats.runsConceded += ball.runs * factor;
    if (ball.isWicket) stats.wickets += 1 * factor;
    if (ball.extraType === 'wide') stats.wides += 1 * factor;
    if (ball.extraType === 'no_ball') stats.noBalls += 1 * factor;
  }
};

const App: React.FC = () => {
  const [showScorecard, setShowScorecard] = useState(false);
  const [score, setScore] = useState<ScoreState>(() => {
    try {
      const savedScore = sessionStorage.getItem('cricketScore');
      if (savedScore) {
        const parsed = JSON.parse(savedScore);
        // Deep merge or specific check to ensure new fields like 'teams' and 'matchSettings' exist
        // If 'status' is missing, it's likely an old state, so we might want to default to SETUP or migrate it.
        // For simplicity, if crucial fields are missing, treat it as migration by mixing in defaults.
        return {
          ...INITIAL_SCORE_STATE,
          ...parsed,
          // Ensure objects are not undefined even if ...parsed overrides them with undefined (unlikely but safe)
          matchSettings: {
            ...INITIAL_SCORE_STATE.matchSettings,
            ...parsed.matchSettings,
            allowedRuns: parsed.matchSettings?.allowedRuns || INITIAL_SCORE_STATE.matchSettings.allowedRuns,
            allowedExtras: parsed.matchSettings?.allowedExtras || INITIAL_SCORE_STATE.matchSettings.allowedExtras
          },
          teams: parsed.teams || INITIAL_SCORE_STATE.teams,
          status: parsed.status || INITIAL_SCORE_STATE.status
        };
      }
      return INITIAL_SCORE_STATE;
    } catch (error) {
      console.error("Could not parse saved score:", error);
      return INITIAL_SCORE_STATE;
    }
  });

  const [isRecording, setIsRecording] = useState(false);
  const [status, setStatus] = useState<'idle' | 'connecting' | 'listening' | 'error'>('idle');
  // Removed local isScorer state in favor of derived state from server
  // But for simple locking logic, we track if *we* are the scorer based on socket ID
  const [isScorer, setIsScorer] = useState(false);
  const [scorerLocked, setScorerLocked] = useState(false); // If scorer is claimed by someone else


  /* 
   * REMOVED OLD AUDIO REFS:
   * mediaStreamRef, audioContextRef, scriptProcessorRef, 
   * sessionPromiseRef, audioSourcesRef, nextStartTimeRef, 
   * outputAudioContextRef, outputGainNodeRef
   */
  const recognitionRef = useRef<any>(null); // For Web Speech API
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    // Initialize Socket.io connection
    // In production, connect to the same origin. In development, use port 3001.
    const socketUrl = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
      ? `http://${window.location.hostname}:3001`
      : undefined; // Auto-detect in production

    const socket = io(socketUrl);
    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('Connected to scoring server');
    });

    socket.on('scoreUpdated', (newScore: ScoreState) => {
      console.log('Received score update:', newScore);
      setScore(newScore);

      // Update Scorer Lock Status
      if (newScore.scorerId) {
        if (newScore.scorerId === socket.id) {
          setIsScorer(true);
          setScorerLocked(false);
        } else {
          setIsScorer(false);
          setScorerLocked(true);
        }
      } else {
        setIsScorer(false);
        setScorerLocked(false);
      }
    });

    socket.on('scorerGranted', () => {
      setIsScorer(true);
      setScorerLocked(false);
    });

    socket.on('scorerDenied', ({ currentScorerId }) => {
      setIsScorer(false);
      setScorerLocked(true);
      alert("Another user is currently the scorer.");
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  useEffect(() => {
    sessionStorage.setItem('cricketScore', JSON.stringify(score));
  }, [score]);

  const handleMaxWicketsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newMaxWickets = parseInt(e.target.value, 10);
    if (!isNaN(newMaxWickets) && newMaxWickets > 0) {
      setScore(prevScore => ({
        ...prevScore,
        matchSettings: {
          ...prevScore.matchSettings,
          maxWickets: newMaxWickets
        }
      }));
    }
  };

  const recordDelivery = useCallback((type: string, args: any, ballNumberToEdit?: number, isEditLast?: boolean) => {
    setScore((currentScore) => {
      // Create a deep copy to avoid mutation issues
      let newScore = JSON.parse(JSON.stringify(currentScore)) as ScoreState;

      // If innings is already over or setup not done, ignore
      if (newScore.inningsOver || newScore.status !== 'LIVE') return currentScore;

      let newRecentThisOver = [...newScore.recentThisOver];

      // Clear recentThisOver if it's the start of a new over (and previous over data is still there)
      if (!isEditLast && newScore.balls === 0 && newScore.overs > 0 && newScore.recentThisOver.length > 0) {
        const legalCount = newScore.recentThisOver.filter(b => b.isLegalDelivery).length;
        if (legalCount >= 6) {
          newRecentThisOver = [];
          newScore.recentThisOver = []; // Clear in state too for consistent reads below
        }
      }

      // Calculate effective ball number to edit
      let effectiveBallNum = ballNumberToEdit;
      if (isEditLast) {
        if (newRecentThisOver.length === 0) return currentScore; // Nothing to edit
        effectiveBallNum = newRecentThisOver.length;
      }

      // Step 1: If it's an edit, revert the original ball's score.
      if (effectiveBallNum && effectiveBallNum > 0 && effectiveBallNum <= newRecentThisOver.length) {
        const originalBallIndex = effectiveBallNum - 1;
        const originalBall = newRecentThisOver[originalBallIndex];

        newScore.runs -= originalBall.runs;
        if (originalBall.isWicket) {
          newScore.wickets -= 1;
        }
        updatePlayerStats(newScore, originalBall, true); // Revert Stats
      }

      // Step 2: Create the new BallEvent object from the function call.
      const newBallEvent: BallEvent = {
        display: '',
        runs: 0,
        isWicket: false,
        isLegalDelivery: false,
        strikerId: newScore.currentBatsmen?.[0],
        bowlerId: newScore.currentBowler,
      };

      switch (type) {
        case 'miss':
        case 'addRuns':
          const runs = args.runs as number;
          // Validate that the runs are allowed based on settings
          if (!newScore.matchSettings.allowedRuns.includes(runs)) {
            console.warn(`Runs ${runs} not allowed based on match settings`);
            return currentScore; // Don't record this delivery
          }
          newBallEvent.runs = runs;
          newBallEvent.display = runs.toString();
          newBallEvent.isLegalDelivery = true;

          if (type === 'miss') {
            newBallEvent.isMiss = true;
          }
          break;
        case 'declareWicket':
          const runsOnDismissal = (args.runsOnDismissal || 0) as number;
          newBallEvent.runs = runsOnDismissal;
          newBallEvent.isWicket = true;
          newBallEvent.display = 'W' + (runsOnDismissal > 0 ? `+${runsOnDismissal}` : '');
          newBallEvent.isLegalDelivery = true;
          break;
        case 'declareExtra':
          const extraType = args.type as 'wide' | 'no_ball';
          const extraRuns = args.runs as number;
          newBallEvent.runs = 1 + extraRuns; // 1 for penalty
          newBallEvent.display = `${extraRuns > 0 ? extraRuns : ''}${extraType === 'wide' ? 'wd' : 'nb'}`;
          newBallEvent.isLegalDelivery = false;
          newBallEvent.extraType = extraType;
          break;
      }

      // Step 3: Apply new ball's score.
      newScore.runs += newBallEvent.runs;
      if (newBallEvent.isWicket) {
        newScore.wickets += 1;
      }
      updatePlayerStats(newScore, newBallEvent, false); // Update Stats

      // Step 4: Update the recentThisOver array.
      if (effectiveBallNum && effectiveBallNum > 0 && effectiveBallNum <= newRecentThisOver.length) {
        newRecentThisOver[effectiveBallNum - 1] = newBallEvent;
      } else if (newRecentThisOver.filter(b => b.isLegalDelivery).length < 6) {
        newRecentThisOver.push(newBallEvent);
      }
      newScore.recentThisOver = newRecentThisOver;

      // Box Cricket Rules: 2 consecutive MISSES = OUT
      if (newScore.matchSettings.rules === 'BOX') {
        // Check if it counts as a MISS
        // A "Miss" is: Explicit 'miss' type OR (Legal Delivery AND 0 runs AND Not Wicket)
        // Note: We currently treat ANY 0-run legal ball as a potential miss/dot.
        const isMiss = type === 'miss';

        // Check if it resets the counter
        // Reset on: Runs > 0 OR Wicket
        // Preserve on: Extra (Wide/NB) with 0 runs? 
        // Actually, if Wide + 4, it's runs.
        // Logic:
        // If Miss -> Increment
        // If Extra -> Maintain (Don't reset, Don't increment)
        // Else (Runs or Wicket) -> Reset

        if (isMiss) {
          newScore.consecutiveMisses = (newScore.consecutiveMisses || 0) + 1;
        } else if (newBallEvent.extraType) {
          // It's an extra (Wide or No Ball). 
          // Logic: Do not reset the counter. 
          // "The miss still counts" (implies previous miss is still valid)
          // No change to newScore.consecutiveMisses
        } else {
          // Valid ball with runs, or Wicket
          newScore.consecutiveMisses = 0;
        }

        if ((newScore.consecutiveMisses || 0) >= 2) {
          newScore.wickets += 1;
          newScore.consecutiveMisses = 0;
          const lastIdx = newScore.recentThisOver.length - 1;
          if (lastIdx >= 0) {
            newScore.recentThisOver[lastIdx].isWicket = true;
            newScore.recentThisOver[lastIdx].display = 'W (Miss)';
            // Update bowler stats for the wicket
            if (newScore.recentThisOver[lastIdx].bowlerId) {
              const bowlerStats = newScore.playerStats[newScore.recentThisOver[lastIdx].bowlerId!];
              if (bowlerStats) {
                bowlerStats.wickets += 1;
              }
            }
          }
          newBallEvent.isWicket = true; // For logic below
        }
      }

      // Step 5: Handle Wicket Transitions (Moved before Over Calculation so we know if wicket fell)
      if (newBallEvent.isWicket) {
        const strikerId = newScore.currentBatsmen?.[0];
        if (strikerId) {
          if (!newScore.outBatsmen) newScore.outBatsmen = [];
          if (!newScore.outBatsmen.includes(strikerId)) {
            newScore.outBatsmen.push(strikerId);
          }
          // Remove striker
          newScore.currentBatsmen = (newScore.currentBatsmen || []).filter(id => id !== strikerId);

          if (newScore.wickets < newScore.matchSettings.maxWickets) {
            newScore.status = 'SELECT_BATSMAN';
          }
        }
      }

      // Step 6: Recalculate overs and balls.
      const legalDeliveries = newScore.recentThisOver.filter(b => b.isLegalDelivery).length;
      if (legalDeliveries >= 6) {
        newScore.overs += 1;
        newScore.balls = 0;
        // Do NOT clear recentThisOver here. Keep it for display/undo until next ball.


        // Swap Ends (Strike Rotation) - Standard Rule
        if (newScore.currentBatsmen && newScore.currentBatsmen.length === 2) {
          newScore.currentBatsmen = [newScore.currentBatsmen[1], newScore.currentBatsmen[0]];
        }

        // Bowler Rotation
        newScore.previousBowler = newScore.currentBowler;
        newScore.currentBowler = undefined;

        // Transition to Bowler Selection (unless waiting for Bat)
        if (newScore.status !== 'SELECT_BATSMAN' && (newScore.matchSettings.isUnlimitedOvers ? true : newScore.overs < newScore.matchSettings.targetOvers)) {
          newScore.status = 'SELECT_BOWLER';
        }
      } else {
        newScore.balls = legalDeliveries;

        // Strike Rotation on odd runs (if no wicket)
        if (!newBallEvent.isWicket && newBallEvent.runs % 2 !== 0) {
          if (newScore.currentBatsmen && newScore.currentBatsmen.length === 2) {
            newScore.currentBatsmen = [newScore.currentBatsmen[1], newScore.currentBatsmen[0]];
          }
        }
      }

      // Step 7: Check for innings end.
      if (newScore.wickets >= newScore.matchSettings.maxWickets || (!newScore.matchSettings.isUnlimitedOvers && newScore.overs >= newScore.matchSettings.targetOvers)) {
        newScore.inningsOver = true;
        newScore.status = 'COMPLETED'; // Or similar
      }

      // Emit update if we are the scorer
      if (socketRef.current) {
        socketRef.current.emit('updateScore', newScore);
      }
      return newScore;
    });
  }, []);

  const handleBatsmanSelected = useCallback((playerId: string) => {
    console.log('App: handleBatsmanSelected called with:', playerId);
    setScore(prev => {
      const newScore = { ...prev };
      const survivor = newScore.currentBatsmen?.[0];
      // New batsman takes index 0 (Striker), Survivor moves to 1 (Non-striker)
      if (newScore.matchSettings.rules === 'BOX') {
        newScore.currentBatsmen = [playerId]; // Box cricket might have only 1 batsman?
      } else {
        newScore.currentBatsmen = survivor ? [playerId, survivor] : [playerId];
      }

      // Check if Over Ended (blocked by wicket)
      if (newScore.balls === 0 && newScore.overs > 0) {
        console.log('App: Over also ended. Swapping Ends and prompting for Bowler.');
        // Swap Ends if standard rule applies (Survivor was non-striker, now becomes striker for next over)
        // Currently [NewGuy, Survivor].
        // Swap -> [Survivor, NewGuy].
        if (newScore.currentBatsmen.length === 2) {
          newScore.currentBatsmen = [newScore.currentBatsmen[1], newScore.currentBatsmen[0]];
        }

        // Transition to Bowler Selection
        if (newScore.matchSettings.isUnlimitedOvers || newScore.overs < newScore.matchSettings.targetOvers) {
          newScore.status = 'SELECT_BOWLER';
        } else {
          newScore.status = 'LIVE';
        }
      } else {
        newScore.status = 'LIVE';
      }

      if (socketRef.current) socketRef.current.emit('updateScore', newScore);
      return newScore;
    });
  }, []);

  const handleBowlerSelected = useCallback((playerId: string) => {
    console.log('App: handleBowlerSelected called with:', playerId);
    setScore(prev => {
      const newScore = { ...prev };
      newScore.currentBowler = playerId;
      newScore.status = 'LIVE';
      if (socketRef.current) socketRef.current.emit('updateScore', newScore);
      return newScore;
    });
  }, []);

  const clearLastDelivery = useCallback(() => {
    setScore(currentScore => {
      if (currentScore.recentThisOver.length === 0) return currentScore;

      const newScore = JSON.parse(JSON.stringify(currentScore)) as ScoreState;
      const lastBall = newScore.recentThisOver[newScore.recentThisOver.length - 1]; // Get last ball before popping
      const wasLegal = lastBall.isLegalDelivery; // Check if last ball was legal before popping

      // 1. Revert Score
      newScore.runs -= lastBall.runs;
      if (lastBall.isWicket) newScore.wickets -= 1;
      updatePlayerStats(newScore, lastBall, true); // Revert Stats

      // 2. Remove Ball
      newScore.recentThisOver.pop();

      // 3. Logic to Revert Over End / Innings End
      if (newScore.inningsOver || newScore.status === 'COMPLETED' || newScore.status === 'SELECT_BOWLER') {
        const wasOverEnd = newScore.balls === 0 && newScore.overs > 0 && wasLegal;

        newScore.inningsOver = false;
        newScore.status = 'LIVE';

        if (wasOverEnd) {
          newScore.overs -= 1;

          // Restore Bowler (previousBowler becomes current again)
          if (newScore.previousBowler) {
            newScore.currentBowler = newScore.previousBowler;
          }

          // Swap Ends Back (because we swapped on over completion)
          if (newScore.currentBatsmen && newScore.currentBatsmen.length === 2) {
            newScore.currentBatsmen = [newScore.currentBatsmen[1], newScore.currentBatsmen[0]];
          }
        }
      }

      // 4. Recalculate Balls count
      const legalCount = newScore.recentThisOver.filter(b => b.isLegalDelivery).length;
      newScore.balls = legalCount;

      if (socketRef.current) socketRef.current.emit('updateScore', newScore);
      return newScore;
    });
  }, []);

  const startSession = async () => {
    setStatus('connecting');
    setIsRecording(true);

    try {
      setStatus('listening');
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

      if (!SpeechRecognition) {
        alert("Your browser does not support Speech Recognition. Please use Chrome.");
        setStatus('error');
        setIsRecording(false);
        return;
      }

      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = false;
      recognition.lang = 'en-US';

      recognition.onstart = () => {
        console.log("Voice recognition started");
      };

      recognition.onresult = (event: any) => {
        const last = event.results.length - 1;
        const transcript = event.results[last][0].transcript;
        console.log("Heard:", transcript);

        const command = parseCommand(transcript);
        if (command) {
          console.log("Executed Command:", command);
          // Visual feedback could be added here

          if (command.type === 'clearLastDelivery') {
            clearLastDelivery();
          } else {
            recordDelivery(command.type, command.args, command.args.ballNumber, command.isEdit);
          }
        } else {
          console.log("Unknown command");
        }
      };

      recognition.onerror = (event: any) => {
        console.error("Speech recognition error", event.error);
        if (event.error === 'not-allowed') {
          alert("Microphone access denied.");
          stopSession();
        }
      };

      recognition.onend = () => {
        // Auto-restart if we are still supposedly recording
        if (isRecording) {
          try {
            recognition.start();
          } catch (e) {
            // ignore
          }
        }
      };

      recognitionRef.current = recognition;
      recognition.start();

    } catch (error) {
      console.error("Failed to start session:", error);
      setStatus('error');
      setIsRecording(false);
    }
  };

  const stopSession = () => {
    setIsRecording(false);
    setStatus('idle');
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
  };

  const handleToggleRecording = () => {
    if (isRecording) {
      stopSession();
    } else {
      startSession();
    }
  };

  const handleToggleInternal = () => {
    if (socketRef.current) {
      if (isScorer) {
        socketRef.current.emit('releaseScorer');
      } else {
        socketRef.current.emit('requestScorer');
      }
    }
  };

  const resetInnings = () => {
    const currentMaxWickets = score.matchSettings.maxWickets;
    const currentToss = score.tossResult;

    // Determine which team batted in this innings
    const battingTeam: 'Team A' | 'Team B' = currentToss?.decision === 'BAT'
      ? currentToss.winner
      : (currentToss?.winner === 'Team A' ? 'Team B' : 'Team A');

    // Save current innings to history
    const completedInnings: InningsData = {
      battingTeam,
      runs: score.runs,
      wickets: score.wickets,
      overs: score.overs,
      balls: score.balls,
      playerStats: { ...score.playerStats }
    };

    const inningsHistory = [...(score.inningsHistory || []), completedInnings];
    const currentInnings = (score.currentInnings || 1) + 1;

    // Flip the decision for the new innings
    let newTossResult = currentToss;
    if (currentToss) {
      newTossResult = {
        ...currentToss,
        decision: currentToss.decision === 'BAT' ? 'BOWL' : 'BAT'
      };
    }

    const newScore: ScoreState = {
      ...INITIAL_SCORE_STATE,
      runs: 0,
      wickets: 0,
      overs: 0,
      balls: 0,
      recentThisOver: [],
      consecutiveMisses: 0,
      outBatsmen: [],
      currentBatsmen: [],
      currentBowler: undefined,
      inningsOver: false,
      status: 'OPENERS',
      matchSettings: {
        ...INITIAL_SCORE_STATE.matchSettings,
        ...score.matchSettings,
        maxWickets: currentMaxWickets
      },
      teams: score.teams,
      tossResult: newTossResult,
      playerStats: score.playerStats, // Preserve stats!
      inningsHistory,
      currentInnings
    };
    setScore(newScore);
    if (socketRef.current) {
      socketRef.current.emit('resetInnings', newScore);
    }
  };

  const handleStartMatch = (settings: MatchSettings, teams: { teamA: Team; teamB: Team }) => {
    const startingScore: Partial<ScoreState> = {
      matchSettings: settings,
      teams: teams,
      status: 'TOSS' // Transition to TOSS
    };

    if (socketRef.current && isScorer) {
      socketRef.current.emit('updateMatchSettings', { settings, teams, status: 'TOSS' });
    }
  };

  const handleResumeMatch = (settings: MatchSettings, teams: { teamA: Team; teamB: Team }) => {
    const restoreStatus = score.previousStatus || 'LIVE';

    if (socketRef.current && isScorer) {
      socketRef.current.emit('updateMatchSettings', {
        settings,
        teams,
        status: restoreStatus
      });
    }
    // Optimistic update
    setScore(prev => ({
      ...prev,
      matchSettings: settings,
      teams: teams,
      status: restoreStatus
    }));
  };

  const handleTossCompleted = (winner: 'Team A' | 'Team B', decision: 'BAT' | 'BOWL') => {
    if (socketRef.current && isScorer) {
      // Update Toss Result and Move to OPENERS
      const update = {
        tossResult: { winner, decision },
        status: 'OPENERS'
      };
      // We need to send this to server
      socketRef.current.emit('updateMatchSettings', {
        settings: score.matchSettings,
        teams: score.teams,
        scoreState: update, // Merge this into score state
        status: 'OPENERS'
      });
    }
  };

  const handleOpenersSelected = (strikerId: string, nonStrikerId: string | null, bowlerId: string) => {
    if (socketRef.current && isScorer) {
      const startingScore: Partial<ScoreState> = {
        currentBatsmen: nonStrikerId ? [strikerId, nonStrikerId] : [strikerId],
        currentBowler: bowlerId,
        status: 'LIVE'
      };

      socketRef.current.emit('startMatch', {
        settings: score.matchSettings,
        teams: score.teams,
        scoreState: startingScore
      });
    }
  };

  const getStatusText = () => {
    switch (status) {
      case 'idle': return 'Tap to start scoring';
      case 'connecting': return 'Connecting...';
      case 'listening': return 'Listening... (e.g., "1st ball 4", "wicket", "clear last ball")';
      case 'error': return 'An error occurred. Please try again.';
      default: return '';
    }
  }

  const isGameStarted = score.runs > 0 || score.wickets > 0 || score.overs > 0 || score.balls > 0;

  return (
    <div className="min-h-screen bg-gray-900 text-white flex flex-col items-center justify-center p-4 font-sans">
      {score.status === 'SETUP' ? (
        <>
          {isScorer ? (
            <SetupScreen
              initialSettings={score.matchSettings}
              initialTeams={score.teams}
              onStartMatch={handleStartMatch}
              isMatchStarted={isGameStarted || !!score.previousStatus}
              onResumeMatch={handleResumeMatch}
            />
          ) : (
            <div className="text-center">
              <h1 className="text-4xl font-bold text-cyan-400 mb-4 animate-pulse">Waiting for Host...</h1>
              <p className="text-gray-400">The scorer is configuring the match.</p>
              <div className="mt-8">
                <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
              </div>
            </div>
          )}

          {/* Global toggle for Scorer/Viewer */}
          <div className="fixed top-4 right-4 z-50">
            <button
              onClick={handleToggleInternal}
              disabled={scorerLocked}
              className={`px-4 py-2 rounded-full font-bold text-sm transition-all ${isScorer ? 'bg-cyan-500 text-white' : 'bg-gray-700 text-gray-300'
                } ${scorerLocked ? 'opacity-50 cursor-not-allowed' : 'hover:scale-105'}`}
            >
              {isScorer ? 'Scorer Mode' : (scorerLocked ? 'Scorer Locked' : 'Become Scorer')}
            </button>
          </div>
        </>
      ) : score.status === 'TOSS' ? (
        isScorer ? (
          <TossScreen teams={score.teams} onTossCompleted={handleTossCompleted} />
        ) : (
          <div className="text-center">
            <h1 className="text-4xl font-bold text-cyan-400 mb-4 animate-pulse">Toss in Progress...</h1>
            <p className="text-gray-400">Waiting for the scorer to complete the toss.</p>
            <div className="mt-8">
              <div className="w-12 h-12 border-4 border-yellow-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
            </div>
          </div>
        )
      ) : score.status === 'OPENERS' ? (
        isScorer ? (
          <OpenersScreen
            battingTeam={score.tossResult?.decision === 'BAT'
              ? (score.tossResult.winner === 'Team A' ? score.teams.teamA : score.teams.teamB)
              : (score.tossResult?.winner === 'Team A' ? score.teams.teamB : score.teams.teamA)
            }
            bowlingTeam={score.tossResult?.decision === 'BAT'
              ? (score.tossResult.winner === 'Team A' ? score.teams.teamB : score.teams.teamA)
              : (score.tossResult?.winner === 'Team A' ? score.teams.teamA : score.teams.teamB)
            }
            settings={score.matchSettings}
            onStartMatch={handleOpenersSelected}
          />
        ) : (
          <div className="text-center">
            <h1 className="text-4xl font-bold text-cyan-400 mb-4 animate-pulse">Selecting Openers...</h1>
            <p className="text-gray-400">Waiting for the scorer to verify teams and players.</p>
            <div className="mt-8">
              <div className="w-12 h-12 border-4 border-green-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
            </div>
          </div>
        )
      ) : (
        <div className="w-full max-w-md bg-gray-800 rounded-2xl shadow-2xl p-6 relative overflow-hidden">
          {score.inningsOver && (
            <div className="absolute inset-0 bg-black bg-opacity-70 flex flex-col justify-center items-center z-10 p-6">
              {score.currentInnings && score.currentInnings >= 2 ? (
                // Match Summary
                <>
                  <h2 className="text-4xl font-bold mb-6 text-cyan-400">Match Complete!</h2>
                  {score.inningsHistory && score.inningsHistory.length > 0 && (
                    <div className="bg-gray-800 rounded-lg p-6 mb-4 w-full max-w-md">
                      <div className="space-y-4">
                        {score.inningsHistory.map((innings, idx) => (
                          <div key={idx} className="border-b border-gray-700 pb-3 last:border-0">
                            <div className="text-lg font-semibold text-white">
                              {innings.battingTeam === 'Team A' ? score.teams.teamA.name : score.teams.teamB.name}
                            </div>
                            <div className="text-2xl font-bold text-cyan-400">
                              {innings.runs}/{innings.wickets}
                            </div>
                            <div className="text-sm text-gray-400">
                              ({innings.overs}.{innings.balls} overs)
                            </div>
                          </div>
                        ))}
                        <div className="border-b border-gray-700 pb-3">
                          <div className="text-lg font-semibold text-white">
                            {/* Second innings batting team is opposite of first */}
                            {score.inningsHistory[0].battingTeam === 'Team A' ? score.teams.teamB.name : score.teams.teamA.name}
                          </div>
                          <div className="text-2xl font-bold text-cyan-400">
                            {score.runs}/{score.wickets}
                          </div>
                          <div className="text-sm text-gray-400">
                            ({score.overs}.{score.balls} overs)
                          </div>
                        </div>
                      </div>
                      {/* Winner Calculation */}
                      {(() => {
                        const firstInnings = score.inningsHistory[0];
                        const secondInningsRuns = score.runs;
                        const secondBattingTeam = firstInnings.battingTeam === 'Team A' ? score.teams.teamB.name : score.teams.teamA.name;
                        const firstBattingTeam = firstInnings.battingTeam === 'Team A' ? score.teams.teamA.name : score.teams.teamB.name;

                        const winner = secondInningsRuns > firstInnings.runs ? secondBattingTeam : firstBattingTeam;
                        const margin = Math.abs(secondInningsRuns - firstInnings.runs);
                        return (
                          <div className="mt-4 pt-4 border-t border-gray-700 text-center">
                            <div className="text-2xl font-bold text-green-400">{winner} Wins!</div>
                            <div className="text-sm text-gray-300 mt-1">
                              by {secondInningsRuns > firstInnings.runs ? `${margin} runs` : `${score.matchSettings.maxWickets - score.wickets} wickets`}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}
                  <button
                    onClick={() => setShowScorecard(true)}
                    className="bg-cyan-600 hover:bg-cyan-700 text-white font-bold py-2 px-6 rounded-lg transition-colors"
                  >
                    View Full Scorecard
                  </button>
                </>
              ) : (
                // Innings Over (First Innings)
                <>
                  <h2 className="text-4xl font-bold mb-4">Innings Over</h2>
                  <button
                    onClick={resetInnings}
                    className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-6 rounded-lg transition-colors"
                  >
                    New Innings
                  </button>
                  {isScorer && (
                    <button
                      onClick={clearLastDelivery}
                      className="mt-4 bg-gray-600 hover:bg-gray-500 text-white font-bold py-2 px-6 rounded-lg transition-colors border border-gray-500"
                    >
                      Edit / Undo Last Ball
                    </button>
                  )}
                </>
              )}
            </div>
          )}
          <header className="text-center mb-6 relative">
            <h1 className="text-3xl font-bold text-cyan-400">
              {score.teams.teamA.name} vs {score.teams.teamB.name}
            </h1>
            <p className="text-xs text-gray-500 mt-1">{score.matchSettings.format} Match</p>
            <div className="absolute top-0 right-0 mt-2 flex gap-2">
              <button
                onClick={() => setShowScorecard(true)}
                className="px-3 py-1 rounded-full font-bold text-xs bg-cyan-700 hover:bg-cyan-600 text-white transition-all shadow-lg border border-cyan-500"
              >
                📊 Scorecard
              </button>
              {isScorer && (
                <button
                  onClick={() => {
                    if (confirm('Go to Setup? You can resume the match after making changes.')) {
                      setScore(prev => ({ ...prev, status: 'SETUP', previousStatus: prev.status }));
                      if (socketRef.current) socketRef.current.emit('updateMatchSettings', { settings: score.matchSettings, teams: score.teams, status: 'SETUP' });
                    }
                  }}
                  className="px-3 py-1 rounded-full font-bold text-xs bg-gray-600 hover:bg-gray-500 text-white transition-all"
                >
                  ⚙ Setup
                </button>
              )}
              <button
                onClick={handleToggleInternal}
                disabled={scorerLocked}
                className={`px-3 py-1 rounded-full font-bold text-xs transition-all ${isScorer ? 'bg-cyan-500 text-white' : 'bg-gray-700 text-gray-300'
                  } ${scorerLocked ? 'opacity-50 cursor-not-allowed' : 'hover:scale-105'}`}
              >
                {isScorer ? 'Scorer' : (scorerLocked ? 'Locked' : 'Claim')}
              </button>
            </div>
          </header>

          <main className="text-center">
            <div className="mb-6">
              <label htmlFor="max-wickets" className="block text-sm font-medium text-gray-400">Max Wickets</label>
              <input
                id="max-wickets"
                type="number"
                value={score.matchSettings.maxWickets}
                onChange={handleMaxWicketsChange}
                disabled={isGameStarted}
                className="mt-1 mx-auto block w-24 rounded-md bg-gray-700 text-center text-white p-2 focus:ring-cyan-500 focus:border-cyan-500 disabled:opacity-50 disabled:cursor-not-allowed"
                min="1"
              />
            </div>

            <div className="flex justify-around items-center mb-6">
              <div className="score-display">
                <p className="text-7xl font-bold tracking-tighter">{score.runs}-{score.wickets}</p>
                <p className="text-gray-400">Runs - Wickets</p>
              </div>
              <div className="overs-display">
                <p className="text-4xl font-semibold">{score.overs}.{score.balls}</p>
                <p className="text-gray-400">Overs</p>
              </div>
            </div>

            {/* Player Info Board */}
            <div className="bg-gray-800/50 rounded-lg p-4 mb-6 w-full max-w-sm">
              <div className="flex justify-between items-start mb-2 border-b border-gray-700 pb-2">
                <div className="text-left">
                  <p className="text-xs text-blue-400 uppercase font-bold tracking-wider mb-1">Batting</p>
                  {score.currentBatsmen?.map((id, idx) => {
                    const player = [...score.teams.teamA.players, ...score.teams.teamB.players].find(p => p.id === id);
                    return (
                      <div key={id} className={`text-lg font-medium ${idx === 0 ? 'text-white' : 'text-gray-400'}`}>
                        {player?.name || 'Unknown'} {idx === 0 ? '*' : ''}
                      </div>
                    )
                  })}
                  {(!score.currentBatsmen || score.currentBatsmen.length === 0) && <span className="text-gray-500">-</span>}
                </div>
                <div className="text-right">
                  <p className="text-xs text-green-400 uppercase font-bold tracking-wider mb-1">Bowling</p>
                  {(() => {
                    if (!score.currentBowler) return <span className="text-gray-500">-</span>;
                    const player = [...score.teams.teamA.players, ...score.teams.teamB.players].find(p => p.id === score.currentBowler);
                    return <div className="text-lg font-medium text-white">{player?.name || 'Unknown'}</div>
                  })()}
                </div>
              </div>
            </div>

            <div className="this-over mb-6">
              <h3 className="text-lg font-semibold mb-2 text-gray-300">This Over</h3>
              <div className="flex justify-center space-x-2 h-10 items-center">
                {score.recentThisOver.length > 0 ? (
                  score.recentThisOver.map((ball, index) => (
                    <span
                      key={index}
                      className="bg-gray-700 text-cyan-400 font-mono rounded-full w-10 h-10 flex items-center justify-center text-sm"
                    >
                      {ball.display}
                    </span>
                  ))
                ) : (
                  <p className="text-gray-500 italic">Waiting for first delivery...</p>
                )}
              </div>
            </div>

            <div className="mt-8 flex flex-col items-center">
              {isScorer ? (
                <>
                  <button
                    onClick={handleToggleRecording}
                    className={`relative w-24 h-24 rounded-full flex items-center justify-center transition-all duration-300 ease-in-out
                      ${isRecording ? 'bg-red-600 hover:bg-red-700' : 'bg-cyan-600 hover:bg-cyan-700'}
                      focus:outline-none focus:ring-4 focus:ring-offset-2 focus:ring-offset-gray-800 ${isRecording ? 'focus:ring-red-500' : 'focus:ring-cyan-500'}
                    `}
                    aria-label={isRecording ? 'Stop scoring' : 'Start scoring'}
                  >
                    <div className={`absolute inset-0 rounded-full ${isRecording ? 'animate-pulse bg-red-500 opacity-75' : ''}`}></div>
                    {isRecording ? <PowerIcon className="w-10 h-10 text-white" /> : <MicrophoneIcon className="w-10 h-10 text-white" />}
                  </button>
                  <p className="mt-4 text-sm text-gray-400 h-8">{getStatusText()}</p>

                  {/* Manual Controls */}
                  <ManualScoringPanel
                    onRecord={(type, args) => recordDelivery(type, args)} // Passing default ballNumberToEdit implicitly as undefined (new ball)
                    onUndo={clearLastDelivery}
                    isBoxCricket={score.matchSettings.rules === 'BOX'}
                    allowedRuns={score.matchSettings.allowedRuns}
                    allowedExtras={score.matchSettings.allowedExtras}
                  />
                </>
              ) : (
                <div className="h-24 flex items-center justify-center text-gray-500">
                  <p>Live Viewer Mode</p>
                </div>
              )}
            </div>
          </main>

          {/* Modals for Transitions */}
          {
            score.status === 'SELECT_BATSMAN' && isScorer && (
              <SelectBatsmanModal
                battingTeam={(() => {
                  const winner = score.tossResult?.winner;
                  const decision = score.tossResult?.decision;
                  if (winner === 'Team A') return decision === 'BAT' ? score.teams.teamA : score.teams.teamB;
                  return decision === 'BAT' ? score.teams.teamB : score.teams.teamA;
                })()}
                outBatsmen={score.outBatsmen || []}
                currentBatsmen={score.currentBatsmen || []}
                onSelect={handleBatsmanSelected}
              />
            )
          }

          {
            score.status === 'SELECT_BOWLER' && isScorer && (
              <SelectBowlerModal
                bowlingTeam={(() => {
                  const winner = score.tossResult?.winner;
                  const decision = score.tossResult?.decision;
                  if (winner === 'Team A') return decision === 'BAT' ? score.teams.teamB : score.teams.teamA;
                  return decision === 'BAT' ? score.teams.teamA : score.teams.teamB;
                })()}
                previousBowler={score.previousBowler}
                onSelect={handleBowlerSelected}
                onUndoLastBall={clearLastDelivery}
              />
            )
          }
          {showScorecard && <ScorecardModal score={score} onClose={() => setShowScorecard(false)} />}
        </div >
      )}
    </div >
  );
};

export default App;
