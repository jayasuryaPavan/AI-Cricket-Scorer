import React, { useState } from 'react';
import { ScoreState, PlayerStats, Team, InningsData } from '../types';

interface ScorecardModalProps {
    score: ScoreState;
    onClose: () => void;
}

const ScorecardModal: React.FC<ScorecardModalProps> = ({ score, onClose }) => {
    const [selectedInnings, setSelectedInnings] = useState<number>(score.currentInnings || 1);

    // Build list of all innings (history + current if not completed)
    const allInnings: (InningsData & { isLive?: boolean })[] = [
        ...(score.inningsHistory || []),
    ];

    // Add current innings if it's live
    if (score.status !== 'SETUP' && score.status !== 'TOSS') {
        const currentToss = score.tossResult;
        const battingTeam: 'Team A' | 'Team B' = currentToss?.decision === 'BAT'
            ? currentToss.winner!
            : (currentToss?.winner === 'Team A' ? 'Team B' : 'Team A');

        allInnings.push({
            battingTeam,
            runs: score.runs,
            wickets: score.wickets,
            overs: score.overs,
            balls: score.balls,
            playerStats: score.playerStats,
            isLive: true
        });
    }

    // Get the selected innings data
    const currentInningsData = allInnings[selectedInnings - 1];
    if (!currentInningsData) return null;

    const battingTeam = currentInningsData.battingTeam === 'Team A' ? score.teams.teamA : score.teams.teamB;
    const bowlingTeam = currentInningsData.battingTeam === 'Team A' ? score.teams.teamB : score.teams.teamA;

    const getPlayerStats = (id: string): PlayerStats | undefined => currentInningsData.playerStats?.[id];

    return (
        <div className="fixed inset-0 bg-black/95 flex items-center justify-center z-50 overflow-y-auto pt-10 pb-10">
            <div className="bg-gray-900 w-full max-w-4xl min-h-[80vh] p-6 rounded-xl border border-gray-700 relative flex flex-col">
                <button
                    onClick={onClose}
                    className="absolute top-4 right-4 text-gray-400 hover:text-white text-2xl font-bold"
                >
                    &times;
                </button>

                <h2 className="text-3xl font-bold text-center text-white mb-2">Scorecard</h2>
                <div className="text-center text-gray-400 mb-4">
                    {score.teams.teamA.name} vs {score.teams.teamB.name}
                </div>

                {/* Innings Tabs */}
                {allInnings.length > 1 && (
                    <div className="flex justify-center gap-2 mb-6">
                        {allInnings.map((_, idx) => (
                            <button
                                key={idx}
                                onClick={() => setSelectedInnings(idx + 1)}
                                className={`px-4 py-2 rounded-lg font-semibold transition-colors ${selectedInnings === idx + 1
                                        ? 'bg-cyan-600 text-white'
                                        : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                                    }`}
                            >
                                Innings {idx + 1} {allInnings[idx].isLive && '(Live)'}
                            </button>
                        ))}
                    </div>
                )}

                {/* Innings Summary */}
                <div className="text-center mb-6 bg-gray-800 rounded-lg p-3">
                    <div className="text-xl font-bold text-white">
                        {battingTeam.name}: {currentInningsData.runs}/{currentInningsData.wickets}
                    </div>
                    <div className="text-sm text-gray-400">
                        Overs: {currentInningsData.overs}.{currentInningsData.balls}
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    {/* Batting Stats */}
                    <div className="bg-gray-800 rounded-lg p-4 overflow-x-auto">
                        <h3 className="text-xl font-bold text-green-400 mb-4 border-b border-gray-700 pb-2">
                            Batting ({battingTeam.name})
                        </h3>
                        <table className="w-full text-left text-sm text-gray-300">
                            <thead>
                                <tr className="text-gray-500 uppercase text-xs">
                                    <th className="py-2">Batter</th>
                                    <th className="py-2 text-right">R</th>
                                    <th className="py-2 text-right">B</th>
                                    <th className="py-2 text-right">4s</th>
                                    <th className="py-2 text-right">6s</th>
                                    <th className="py-2 text-right">SR</th>
                                </tr>
                            </thead>
                            <tbody>
                                {battingTeam.players.map(p => {
                                    const stats = getPlayerStats(p.id);
                                    if (!stats && !score.currentBatsmen?.includes(p.id)) return null;

                                    const s = stats || { runs: 0, ballsFaced: 0, fours: 0, sixes: 0, zeros: 0, ones: 0, twos: 0, threes: 0 };
                                    const sr = s.ballsFaced > 0 ? ((s.runs / s.ballsFaced) * 100).toFixed(1) : '0.0';
                                    const isStriker = currentInningsData.isLive && score.currentBatsmen?.[0] === p.id;
                                    const isNonStriker = currentInningsData.isLive && score.currentBatsmen?.[1] === p.id;
                                    const status = isStriker ? '*' : isNonStriker ? '' : (score.outBatsmen.includes(p.id) ? '(out)' : '');

                                    return (
                                        <tr key={p.id} className="border-b border-gray-700/50 hover:bg-gray-700/30">
                                            <td className="py-3 font-medium text-white">
                                                {p.name} <span className="text-green-400">{status}</span>
                                            </td>
                                            <td className="py-3 text-right font-bold text-white">{s.runs}</td>
                                            <td className="py-3 text-right">{s.ballsFaced}</td>
                                            <td className="py-3 text-right">{s.fours}</td>
                                            <td className="py-3 text-right">{s.sixes}</td>
                                            <td className="py-3 text-right">{sr}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                        <div className="mt-4 text-xs text-gray-500">
                            Extras: {currentInningsData.runs - (Object.values(currentInningsData.playerStats || {}).reduce((acc: number, s: PlayerStats) => acc + (s.runs || 0), 0))} (Est.)
                        </div>
                    </div>

                    {/* Bowling Stats */}
                    <div className="bg-gray-800 rounded-lg p-4 overflow-x-auto">
                        <h3 className="text-xl font-bold text-yellow-400 mb-4 border-b border-gray-700 pb-2">
                            Bowling ({bowlingTeam.name})
                        </h3>
                        <table className="w-full text-left text-sm text-gray-300">
                            <thead>
                                <tr className="text-gray-500 uppercase text-xs">
                                    <th className="py-2">Bowler</th>
                                    <th className="py-2 text-right">O</th>
                                    <th className="py-2 text-right">R</th>
                                    <th className="py-2 text-right">W</th>
                                    <th className="py-2 text-right">Econ</th>
                                    <th className="py-2 text-right">WD</th>
                                    <th className="py-2 text-right">NB</th>
                                </tr>
                            </thead>
                            <tbody>
                                {bowlingTeam.players.map(p => {
                                    const stats = getPlayerStats(p.id);
                                    if (!stats) return null;
                                    if (stats.ballsBowled === 0 && stats.wides === 0 && stats.noBalls === 0) return null;

                                    const overs = Math.floor(stats.ballsBowled / 6) + "." + (stats.ballsBowled % 6);
                                    const econ = stats.ballsBowled > 0 ? ((stats.runsConceded / stats.ballsBowled) * 6).toFixed(1) : '-';
                                    const isCurrent = currentInningsData.isLive && score.currentBowler === p.id;

                                    return (
                                        <tr key={p.id} className={`border-b border-gray-700/50 hover:bg-gray-700/30 ${isCurrent ? 'bg-green-900/20' : ''}`}>
                                            <td className="py-3 font-medium text-white">
                                                {p.name} {isCurrent && '🥎'}
                                            </td>
                                            <td className="py-3 text-right">{overs}</td>
                                            <td className="py-3 text-right font-bold text-white">{stats.runsConceded}</td>
                                            <td className="py-3 text-right font-bold text-green-400">{stats.wickets}</td>
                                            <td className="py-3 text-right">{econ}</td>
                                            <td className="py-3 text-right">{stats.wides}</td>
                                            <td className="py-3 text-right">{stats.noBalls}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ScorecardModal;
