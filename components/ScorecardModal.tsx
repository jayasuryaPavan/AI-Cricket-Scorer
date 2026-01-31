import React from 'react';
import { ScoreState, PlayerStats, Team } from '../types';

interface ScorecardModalProps {
    score: ScoreState;
    onClose: () => void;
}

const ScorecardModal: React.FC<ScorecardModalProps> = ({ score, onClose }) => {
    // Determine batting and bowling team based on toss
    // If setup not complete, default to A bat, B bowl
    const winner = score.tossResult?.winner;
    const decision = score.tossResult?.decision;

    let battingTeam: Team, bowlingTeam: Team;

    if (winner) {
        if (winner === 'Team A') {
            battingTeam = decision === 'BAT' ? score.teams.teamA : score.teams.teamB;
            bowlingTeam = decision === 'BAT' ? score.teams.teamB : score.teams.teamA;
        } else {
            battingTeam = decision === 'BAT' ? score.teams.teamB : score.teams.teamA;
            bowlingTeam = decision === 'BAT' ? score.teams.teamA : score.teams.teamB;
        }
    } else {
        // Fallback
        battingTeam = score.teams.teamA;
        bowlingTeam = score.teams.teamB;
    }

    const getPlayerStats = (id: string): PlayerStats | undefined => score.playerStats?.[id];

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
                <div className="text-center text-gray-400 mb-8">
                    {battingTeam.name} vs {bowlingTeam.name}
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
                                    if (!stats && !score.currentBatsmen?.includes(p.id)) return null; // Show active or stats-having players

                                    const s = stats || { runs: 0, ballsFaced: 0, fours: 0, sixes: 0, zeros: 0, ones: 0, twos: 0, threes: 0 };
                                    const sr = s.ballsFaced > 0 ? ((s.runs / s.ballsFaced) * 100).toFixed(1) : '0.0';
                                    const isStriker = score.currentBatsmen?.[0] === p.id;
                                    const isNonStriker = score.currentBatsmen?.[1] === p.id;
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
                            Extras: {score.runs - (Object.values(score.playerStats || {}).reduce((acc: number, s: PlayerStats) => acc + (s.runs || 0), 0))} (Est.)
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
                                    {/* <th className="py-2 text-right">M</th> */}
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
                                    if (!stats) return null; // Show only if they bowled
                                    if (stats.ballsBowled === 0 && stats.wides === 0 && stats.noBalls === 0) return null;

                                    const overs = Math.floor(stats.ballsBowled / 6) + "." + (stats.ballsBowled % 6);
                                    const econ = stats.ballsBowled > 0 ? ((stats.runsConceded / stats.ballsBowled) * 6).toFixed(1) : '-';
                                    const isCurrent = score.currentBowler === p.id;

                                    return (
                                        <tr key={p.id} className={`border-b border-gray-700/50 hover:bg-gray-700/30 ${isCurrent ? 'bg-green-900/20' : ''}`}>
                                            <td className="py-3 font-medium text-white">
                                                {p.name} {isCurrent && '🥎'}
                                            </td>
                                            <td className="py-3 text-right">{overs}</td>
                                            {/* <td className="py-3 text-right">0</td> Maidens not tracked yet */}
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
