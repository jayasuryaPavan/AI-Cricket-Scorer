
import React, { useState } from 'react';
import { MatchSettings, Team, Player } from '../types';

interface SetupScreenProps {
    initialSettings: MatchSettings;
    initialTeams: { teamA: Team; teamB: Team };
    onStartMatch: (settings: MatchSettings, teams: { teamA: Team; teamB: Team }) => void; // Used for initial start
    isMatchStarted?: boolean; // New prop
    onResumeMatch?: (settings: MatchSettings, teams: { teamA: Team; teamB: Team }) => void; // Used for resume
}

const SetupScreen: React.FC<SetupScreenProps> = ({ initialSettings, initialTeams, onStartMatch, isMatchStarted = false, onResumeMatch }) => {
    const [settings, setSettings] = useState<MatchSettings>({
        ...initialSettings,
        allowedRuns: initialSettings.allowedRuns || [0, 1, 4, 6],
        allowedExtras: initialSettings.allowedExtras || ['wide', 'no_ball']
    });
    const [teamA, setTeamA] = useState<Team>(initialTeams.teamA);
    const [teamB, setTeamB] = useState<Team>(initialTeams.teamB);

    // Controlled inputs for adding players
    const [newPlayerA, setNewPlayerA] = useState('');
    const [newPlayerB, setNewPlayerB] = useState('');

    const handleFormatChange = (format: string) => {
        let newSettings: MatchSettings = {
            ...settings,
            format,
            // Only reset these if switching to a known standard format, otherwise keep current/custom
        };

        switch (format) {
            case 'T20':
                newSettings.targetOvers = 20;
                newSettings.maxWickets = 10;
                newSettings.isUnlimitedOvers = false;
                break;
            case 'ODI':
                newSettings.targetOvers = 50;
                newSettings.maxWickets = 10;
                newSettings.isUnlimitedOvers = false;
                break;
            case 'Test':
                newSettings.targetOvers = 90;
                newSettings.maxWickets = 10;
                newSettings.isUnlimitedOvers = true;
                break;
        }
        setSettings(newSettings);
    };

    const handleRulesChange = (rules: 'STANDARD' | 'BOX') => {
        setSettings(prev => ({ ...prev, rules }));
    };

    const addPlayer = (team: 'A' | 'B', name: string) => {
        const trimmedName = name.trim();
        if (!trimmedName) return;

        if (team === 'A') {
            if (teamA.players.length >= settings.playersPerTeam) {
                alert(`Team A is full! Max ${settings.playersPerTeam} players allowed. Increase "Players Per Team" first.`);
                return;
            }
            if (teamA.players.some(p => p.name.toLowerCase() === trimmedName.toLowerCase())) {
                alert(`Player "${trimmedName}" already exists in Team A.`);
                return;
            }
            const newPlayer: Player = { id: Date.now().toString() + Math.random(), name: trimmedName };
            setTeamA(prev => ({ ...prev, players: [...prev.players, newPlayer] }));
            setNewPlayerA('');
        } else {
            if (teamB.players.length >= settings.playersPerTeam) {
                alert(`Team B is full! Max ${settings.playersPerTeam} players allowed. Increase "Players Per Team" first.`);
                return;
            }
            if (teamB.players.some(p => p.name.toLowerCase() === trimmedName.toLowerCase())) {
                alert(`Player "${trimmedName}" already exists in Team B.`);
                return;
            }
            const newPlayer: Player = { id: Date.now().toString() + Math.random(), name: trimmedName };
            setTeamB(prev => ({ ...prev, players: [...prev.players, newPlayer] }));
            setNewPlayerB('');
        }
    };

    const removePlayer = (team: 'A' | 'B', id: string) => {
        if (team === 'A') {
            setTeamA(prev => ({ ...prev, players: prev.players.filter(p => p.id !== id) }));
        } else {
            setTeamB(prev => ({ ...prev, players: prev.players.filter(p => p.id !== id) }));
        }
    };

    const editPlayer = (team: 'A' | 'B', id: string, newName: string) => {
        if (team === 'A') {
            setTeamA(prev => ({ ...prev, players: prev.players.map(p => p.id === id ? { ...p, name: newName } : p) }));
        } else {
            setTeamB(prev => ({ ...prev, players: prev.players.map(p => p.id === id ? { ...p, name: newName } : p) }));
        }
    };


    return (
        <div className="w-full max-w-4xl mx-auto p-6 bg-gray-800 rounded-xl shadow-xl text-white">
            <h1 className="text-3xl font-bold text-center text-cyan-400 mb-8">{isMatchStarted ? 'Update Match Settings' : 'Match Setup'}</h1>

            {/* Game Settings */}
            <div className={`grid grid-cols-1 md:grid-cols-3 gap-6 mb-8 p-4 bg-gray-700/50 rounded-lg ${isMatchStarted ? 'opacity-90' : ''}`}>
                <div>
                    <label className="block text-sm font-medium text-gray-400 mb-1">Game Format</label>
                    <select
                        value={settings.format}
                        onChange={(e) => handleFormatChange(e.target.value)}
                        disabled={isMatchStarted}
                        className={`w-full bg-gray-700 border border-gray-600 rounded px-3 py-2 text-white focus:ring-cyan-500 focus:border-cyan-500 ${isMatchStarted ? 'cursor-not-allowed opacity-50' : ''}`}
                    >
                        <option value="Custom">Custom</option>
                        <option value="T20">T20</option>
                        <option value="ODI">ODI</option>
                        <option value="Test">Test Match</option>
                    </select>
                </div>
                <div>
                    <label className="block text-sm font-medium text-gray-400 mb-1">Game Type</label>
                    <select
                        value={settings.rules}
                        onChange={(e) => handleRulesChange(e.target.value as 'STANDARD' | 'BOX')}
                        disabled={isMatchStarted}
                        className={`w-full bg-gray-700 border border-gray-600 rounded px-3 py-2 text-white focus:ring-cyan-500 focus:border-cyan-500 ${isMatchStarted ? 'cursor-not-allowed opacity-50' : ''}`}
                    >
                        <option value="STANDARD">Regular Cricket</option>
                        <option value="BOX">Box Cricket</option>
                    </select>
                </div>
                <div>
                    <div className="flex justify-between items-center mb-1">
                        <label className="block text-sm font-medium text-gray-400">Overs</label>
                        <div className="flex items-center">
                            <input
                                type="checkbox"
                                id="unlimitedOvers"
                                checked={settings.isUnlimitedOvers}
                                onChange={(e) => setSettings({ ...settings, isUnlimitedOvers: e.target.checked })}
                                className="mr-2 h-4 w-4 bg-gray-700 border-gray-600 rounded text-cyan-500 focus:ring-cyan-500"
                            />
                            <label htmlFor="unlimitedOvers" className="text-xs text-gray-400 cursor-pointer">Unlimited</label>
                        </div>
                    </div>
                    <input
                        type="number"
                        value={settings.targetOvers}
                        onChange={(e) => setSettings({ ...settings, targetOvers: parseInt(e.target.value) || 0 })}
                        disabled={settings.isUnlimitedOvers}
                        className={`w-full bg-gray-700 border border-gray-600 rounded px-3 py-2 text-white ${settings.isUnlimitedOvers ? 'opacity-50 cursor-not-allowed' : ''}`}
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium text-gray-400 mb-1">Max Wickets</label>
                    <input
                        type="number"
                        value={settings.maxWickets}
                        onChange={(e) => setSettings({ ...settings, maxWickets: parseInt(e.target.value) || 0 })}
                        className="w-full bg-gray-700 border border-gray-600 rounded px-3 py-2 text-white"
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium text-gray-400 mb-1">Players Per Team</label>
                    <input
                        type="number"
                        value={settings.playersPerTeam}
                        onChange={(e) => setSettings({ ...settings, playersPerTeam: parseInt(e.target.value) || 0 })}
                        className="w-full bg-gray-700 border border-gray-600 rounded px-3 py-2 text-white"
                    />
                </div>
            </div>

            {/* Teams */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
                {/* Team A */}
                <div className="bg-gray-700/30 p-4 rounded-lg">
                    <h3 className="text-xl font-bold mb-4 text-blue-400">Team A</h3>
                    {!isMatchStarted && (
                        <div className="flex gap-2 mb-4">
                            <input
                                type="text"
                                value={newPlayerA}
                                onChange={(e) => setNewPlayerA(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && addPlayer('A', newPlayerA)}
                                placeholder="Add Player Name"
                                className="flex-1 bg-gray-800 border border-gray-600 rounded px-3 py-2 text-sm"
                            />
                            <button
                                onClick={() => addPlayer('A', newPlayerA)}
                                className="bg-blue-600 px-3 py-2 rounded hover:bg-blue-700 text-sm"
                            >Add</button>
                        </div>
                    )}
                    <ul className="space-y-2 max-h-60 overflow-y-auto">
                        {teamA.players.map(player => (
                            <li key={player.id} className="flex justify-between items-center bg-gray-800 p-2 rounded">
                                <input
                                    value={player.name}
                                    onChange={(e) => editPlayer('A', player.id, e.target.value)}
                                    readOnly={isMatchStarted}
                                    className={`bg-transparent border-none text-white focus:ring-0 w-full ${isMatchStarted ? 'cursor-not-allowed opacity-80' : ''}`}
                                />
                                {!isMatchStarted && (
                                    <button onClick={() => removePlayer('A', player.id)} className="text-red-400 hover:text-red-300 ml-2">
                                        &times;
                                    </button>
                                )}
                            </li>
                        ))}
                    </ul>
                    <p className="text-right text-xs text-gray-500 mt-2">{teamA.players.length} / {settings.playersPerTeam} Players</p>
                </div>

                {/* Team B */}
                <div className="bg-gray-700/30 p-4 rounded-lg">
                    <h3 className="text-xl font-bold mb-4 text-green-400">Team B</h3>
                    {!isMatchStarted && (
                        <div className="flex gap-2 mb-4">
                            <input
                                type="text"
                                value={newPlayerB}
                                onChange={(e) => setNewPlayerB(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && addPlayer('B', newPlayerB)}
                                placeholder="Add Player Name"
                                className="flex-1 bg-gray-800 border border-gray-600 rounded px-3 py-2 text-sm"
                            />
                            <button
                                onClick={() => addPlayer('B', newPlayerB)}
                                className="bg-green-600 px-3 py-2 rounded hover:bg-green-700 text-sm"
                            >Add</button>
                        </div>
                    )}
                    <ul className="space-y-2 max-h-60 overflow-y-auto">
                        {teamB.players.map(player => (
                            <li key={player.id} className="flex justify-between items-center bg-gray-800 p-2 rounded">
                                <input
                                    value={player.name}
                                    onChange={(e) => editPlayer('B', player.id, e.target.value)}
                                    readOnly={isMatchStarted}
                                    className={`bg-transparent border-none text-white focus:ring-0 w-full ${isMatchStarted ? 'cursor-not-allowed opacity-80' : ''}`}
                                />
                                {!isMatchStarted && (
                                    <button onClick={() => removePlayer('B', player.id)} className="text-red-400 hover:text-red-300 ml-2">
                                        &times;
                                    </button>
                                )}
                            </li>
                        ))}
                    </ul>
                    <p className="text-right text-xs text-gray-500 mt-2">{teamB.players.length} / {settings.playersPerTeam} Players</p>
                </div>
            </div>

            {/* Advanced Scoring Rules */}
            <div className="bg-gray-700/30 p-4 rounded-lg mb-8">
                <h3 className="text-xl font-bold mb-4 text-yellow-400">Advanced Scoring Rules</h3>

                {/* Allowed Runs */}
                <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-400 mb-2">Allowed Runs</label>
                    <div className="grid grid-cols-4 gap-2">
                        {[0, 1, 2, 3, 4, 5, 6].map(run => (
                            <label key={run} className="flex items-center space-x-2 bg-gray-800 p-2 rounded cursor-pointer hover:bg-gray-750">
                                <input
                                    type="checkbox"
                                    checked={settings.allowedRuns.includes(run)}
                                    onChange={(e) => {
                                        const newAllowed = e.target.checked
                                            ? [...settings.allowedRuns, run].sort((a, b) => a - b)
                                            : settings.allowedRuns.filter(r => r !== run);
                                        setSettings({ ...settings, allowedRuns: newAllowed });
                                    }}
                                    className="h-4 w-4 bg-gray-700 border-gray-600 rounded text-cyan-500 focus:ring-cyan-500"
                                />
                                <span className="text-white">{run === 0 ? 'Dot (0)' : run}</span>
                            </label>
                        ))}
                    </div>
                    <p className="text-xs text-gray-500 mt-2">
                        {settings.rules === 'BOX' ? '(Box Cricket: typically 0, 1, 4, 6 only)' : '(Standard: all runs)'}
                    </p>
                </div>

                {/* Allowed Extras */}
                <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-400 mb-2">Allowed Extras</label>
                    <div className="grid grid-cols-2 gap-2">
                        {['wide', 'no_ball'].map(extra => (
                            <label key={extra} className="flex items-center space-x-2 bg-gray-800 p-2 rounded cursor-pointer hover:bg-gray-750">
                                <input
                                    type="checkbox"
                                    checked={settings.allowedExtras.includes(extra as any)}
                                    onChange={(e) => {
                                        const newAllowed = e.target.checked
                                            ? [...settings.allowedExtras, extra as any]
                                            : settings.allowedExtras.filter(ex => ex !== extra);
                                        setSettings({ ...settings, allowedExtras: newAllowed });
                                    }}
                                    className="h-4 w-4 bg-gray-700 border-gray-600 rounded text-cyan-500 focus:ring-cyan-500"
                                />
                                <span className="text-white capitalize">{extra.replace('_', ' ')}</span>
                            </label>
                        ))}
                    </div>
                    <p className="text-xs text-gray-500 mt-2">
                        (Wides and No Balls add penalty runs to the score)
                    </p>
                </div>
            </div>

            <div className="flex justify-center">
                <button
                    onClick={() => {
                        if (teamA.players.length !== settings.playersPerTeam) {
                            alert(`Team A has ${teamA.players.length} players, but ${settings.playersPerTeam} are required.`);
                            return;
                        }
                        if (teamB.players.length !== settings.playersPerTeam) {
                            alert(`Team B has ${teamB.players.length} players, but ${settings.playersPerTeam} are required.`);
                            return;
                        }

                        if (isMatchStarted && onResumeMatch) {
                            onResumeMatch(settings, { teamA, teamB });
                        } else {
                            onStartMatch(settings, { teamA, teamB });
                        }
                    }}
                    className={`font-bold py-3 px-12 rounded-full transform transition-all hover:scale-105 shadow-lg text-white ${isMatchStarted ? 'bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600' : 'bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600'}`}
                >
                    {isMatchStarted ? 'Update & Resume' : 'Go to Toss \u2192'}
                </button>
            </div>
        </div>
    );
};

export default SetupScreen;
