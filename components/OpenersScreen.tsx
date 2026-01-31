
import React, { useState } from 'react';
import { Player, Team, MatchSettings } from '../types';

interface OpenersScreenProps {
    battingTeam: Team;
    bowlingTeam: Team;
    settings: MatchSettings;
    onStartMatch: (strikerId: string, nonStrikerId: string | null, bowlerId: string) => void;
}

const OpenersScreen: React.FC<OpenersScreenProps> = ({ battingTeam, bowlingTeam, settings, onStartMatch }) => {
    console.log('OpenersScreen Rendered');
    console.log('Batting Team:', battingTeam);
    console.log('Bowling Team:', bowlingTeam);

    const [striker, setStriker] = useState('');
    const [nonStriker, setNonStriker] = useState('');
    const [bowler, setBowler] = useState('');

    const isBoxCricket = settings.rules === 'BOX';

    const handleStart = () => {
        if (!striker || (!nonStriker && !isBoxCricket) || !bowler) {
            alert("Please select all required players.");
            return;
        }

        // Joker Validation (Safe guard)
        const strikerPlayer = battingTeam.players.find(p => p.id === striker);
        const bowlerPlayer = bowlingTeam.players.find(p => p.id === bowler);

        if (strikerPlayer && bowlerPlayer && strikerPlayer.name.trim().toLowerCase() === bowlerPlayer.name.trim().toLowerCase()) {
            alert(`Joker Rule: ${strikerPlayer.name} cannot bowl to themselves!`);
            return;
        }

        onStartMatch(striker, isBoxCricket ? null : nonStriker, bowler);
    };

    return (
        <div className="w-full max-w-4xl mx-auto p-6 bg-gray-800 rounded-xl shadow-xl text-white">
            <h2 className="text-3xl font-bold text-center text-cyan-400 mb-8">Select Openers</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
                {/* Batting Team Selection */}
                <div className="bg-gray-700/30 p-6 rounded-lg">
                    <h3 className="text-xl font-bold mb-4 text-blue-400 border-b border-gray-600 pb-2">
                        Batting: {battingTeam.name}
                    </h3>

                    <div className="mb-4">
                        <label className="block text-sm font-medium text-gray-400 mb-2">Striker</label>
                        <select
                            value={striker}
                            onChange={(e) => setStriker(e.target.value)}
                            className="w-full bg-gray-800 border border-gray-600 rounded px-3 py-3 text-white focus:ring-blue-500 focus:border-blue-500"
                        >
                            <option value="">Select Striker</option>
                            {battingTeam.players.map(p => (
                                <option key={p.id} value={p.id} disabled={p.id === nonStriker}>
                                    {p.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    {!isBoxCricket && (
                        <div className="mb-4">
                            <label className="block text-sm font-medium text-gray-400 mb-2">Non-Striker</label>
                            <select
                                value={nonStriker}
                                onChange={(e) => setNonStriker(e.target.value)}
                                className="w-full bg-gray-800 border border-gray-600 rounded px-3 py-3 text-white focus:ring-blue-500 focus:border-blue-500"
                            >
                                <option value="">Select Non-Striker</option>
                                {battingTeam.players.map(p => (
                                    <option key={p.id} value={p.id} disabled={p.id === striker}>
                                        {p.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}
                </div>

                {/* Bowling Team Selection */}
                <div className="bg-gray-700/30 p-6 rounded-lg">
                    <h3 className="text-xl font-bold mb-4 text-green-400 border-b border-gray-600 pb-2">
                        Bowling: {bowlingTeam.name}
                    </h3>

                    <div className="mb-4">
                        <label className="block text-sm font-medium text-gray-400 mb-2">Opening Bowler</label>
                        <select
                            value={bowler}
                            onChange={(e) => setBowler(e.target.value)}
                            className="w-full bg-gray-800 border border-gray-600 rounded px-3 py-3 text-white focus:ring-green-500 focus:border-green-500"
                        >
                            <option value="">Select Bowler</option>
                            {bowlingTeam.players.map(p => {
                                const strikerPlayer = battingTeam.players.find(bp => bp.id === striker);
                                const isJokerSelf = strikerPlayer && p.name.trim().toLowerCase() === strikerPlayer.name.trim().toLowerCase();

                                return (
                                    <option key={p.id} value={p.id} disabled={isJokerSelf}>
                                        {p.name} {isJokerSelf ? '(Joker - Batting)' : ''}
                                    </option>
                                );
                            })}
                        </select>
                    </div>
                </div>
            </div>

            <div className="flex justify-center">
                <button
                    onClick={handleStart}
                    disabled={!striker || (!nonStriker && !isBoxCricket) || !bowler}
                    className="bg-gradient-to-r from-green-500 to-teal-500 hover:from-green-600 hover:to-teal-600 text-white font-bold py-3 px-12 rounded-full transform transition-all hover:scale-105 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    Start Match 🏏
                </button>
            </div>
        </div>
    );
};

export default OpenersScreen;
