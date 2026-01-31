
import React, { useState } from 'react';
import { Team } from '../types';

interface TossScreenProps {
    teams: { teamA: Team; teamB: Team };
    onTossCompleted: (winner: 'Team A' | 'Team B', decision: 'BAT' | 'BOWL') => void;
}

const TossScreen: React.FC<TossScreenProps> = ({ teams, onTossCompleted }) => {
    const [winner, setWinner] = useState<'Team A' | 'Team B' | null>(null);
    const [decision, setDecision] = useState<'BAT' | 'BOWL' | null>(null);

    const handleComplete = () => {
        if (winner && decision) {
            onTossCompleted(winner, decision);
        }
    };

    return (
        <div className="w-full max-w-2xl mx-auto p-8 bg-gray-800 rounded-xl shadow-2xl text-white text-center">
            <h2 className="text-3xl font-bold text-yellow-400 mb-8">It's Toss Time!</h2>

            <div className="mb-8">
                <h3 className="text-xl text-gray-300 mb-4">Who won the toss?</h3>
                <div className="flex justify-center gap-4">
                    <button
                        onClick={() => setWinner('Team A')}
                        className={`px-6 py-3 rounded-lg font-bold border-2 transition-all ${winner === 'Team A'
                                ? 'bg-blue-600 border-blue-400 text-white scale-105 shadow-lg'
                                : 'bg-gray-700 border-gray-600 text-gray-400 hover:bg-gray-600'
                            }`}
                    >
                        {teams.teamA.name || 'Team A'}
                    </button>
                    <button
                        onClick={() => setWinner('Team B')}
                        className={`px-6 py-3 rounded-lg font-bold border-2 transition-all ${winner === 'Team B'
                                ? 'bg-green-600 border-green-400 text-white scale-105 shadow-lg'
                                : 'bg-gray-700 border-gray-600 text-gray-400 hover:bg-gray-600'
                            }`}
                    >
                        {teams.teamB.name || 'Team B'}
                    </button>
                </div>
            </div>

            {winner && (
                <div className="mb-10 animate-fade-in-up">
                    <h3 className="text-xl text-gray-300 mb-4">What did they choose?</h3>
                    <div className="flex justify-center gap-4">
                        <button
                            onClick={() => setDecision('BAT')}
                            className={`px-6 py-3 rounded-lg font-bold border-2 transition-all ${decision === 'BAT'
                                    ? 'bg-orange-600 border-orange-400 text-white scale-105 shadow-lg'
                                    : 'bg-gray-700 border-gray-600 text-gray-400 hover:bg-gray-600'
                                }`}
                        >
                            Bat 🏏
                        </button>
                        <button
                            onClick={() => setDecision('BOWL')}
                            className={`px-6 py-3 rounded-lg font-bold border-2 transition-all ${decision === 'BOWL'
                                    ? 'bg-purple-600 border-purple-400 text-white scale-105 shadow-lg'
                                    : 'bg-gray-700 border-gray-600 text-gray-400 hover:bg-gray-600'
                                }`}
                        >
                            Bowl 🥎
                        </button>
                    </div>
                </div>
            )}

            {winner && decision && (
                <button
                    onClick={handleComplete}
                    className="bg-gradient-to-r from-yellow-500 to-orange-500 hover:from-yellow-600 hover:to-orange-600 text-white font-bold py-4 px-12 rounded-full text-lg shadow-xl transform transition-hover hover:scale-105 animate-pulse-slow"
                >
                    Proceed to Openers &rarr;
                </button>
            )}
        </div>
    );
};

export default TossScreen;
