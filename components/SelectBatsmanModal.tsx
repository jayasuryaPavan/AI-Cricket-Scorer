import React, { useState } from 'react';
import { Player, Team } from '../types';

interface SelectBatsmanModalProps {
    battingTeam: Team;
    outBatsmen: string[];
    currentBatsmen: string[];
    onSelect: (playerId: string) => void;
}

const SelectBatsmanModal: React.FC<SelectBatsmanModalProps> = ({ battingTeam, outBatsmen, currentBatsmen, onSelect }) => {
    const [selectedId, setSelectedId] = useState('');

    // Filter available players: Not out, and not currently on the pitch (non-striker)
    const availablePlayers = battingTeam.players.filter(p =>
        !outBatsmen.includes(p.id) && !currentBatsmen.includes(p.id)
    );

    return (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50">
            <div className="bg-gray-800 p-6 rounded-xl border border-blue-500 max-w-md w-full">
                <h2 className="text-2xl font-bold text-center text-blue-400 mb-6">Select Next Batsman</h2>

                <div className="max-h-60 overflow-y-auto mb-6 pr-2">
                    {availablePlayers.length === 0 ? (
                        <p className="text-gray-400 text-center">No players available</p>
                    ) : (
                        availablePlayers.map(p => (
                            <button
                                key={p.id}
                                onClick={() => setSelectedId(p.id)}
                                className={`w-full text-left p-3 rounded mb-2 transition-colors border ${selectedId === p.id
                                        ? 'bg-blue-600 border-blue-400 text-white'
                                        : 'bg-gray-700 border-gray-600 text-gray-200 hover:bg-gray-600'
                                    }`}
                            >
                                {p.name}
                            </button>
                        ))
                    )}
                </div>

                <button
                    onClick={() => {
                        console.log('Confirm Batsman Clicked:', selectedId);
                        if (selectedId) onSelect(selectedId);
                    }}
                    disabled={!selectedId}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed uppercase transition-colors"
                >
                    Confirm Batsman
                </button>
            </div>
        </div>
    );
};

export default SelectBatsmanModal;
