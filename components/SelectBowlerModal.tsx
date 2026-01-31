import React, { useState } from 'react';
import { Player, Team } from '../types';

interface SelectBowlerModalProps {
    bowlingTeam: Team;
    previousBowler?: string;
    onSelect: (playerId: string) => void;
    onUndoLastBall?: () => void;
}

const SelectBowlerModal: React.FC<SelectBowlerModalProps> = ({ bowlingTeam, previousBowler, onSelect, onUndoLastBall }) => {
    const [selectedId, setSelectedId] = useState('');

    return (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50">
            <div className="bg-gray-800 p-6 rounded-xl border border-green-500 max-w-md w-full">
                <h2 className="text-2xl font-bold text-center text-green-400 mb-6">Select Next Bowler</h2>

                <div className="max-h-60 overflow-y-auto mb-6 pr-2">
                    {bowlingTeam.players.map(p => {
                        const isDisallowed = p.id === previousBowler;
                        return (
                            <button
                                key={p.id}
                                onClick={() => setSelectedId(p.id)}
                                disabled={isDisallowed}
                                className={`w-full text-left p-3 rounded mb-2 transition-colors border ${selectedId === p.id
                                    ? 'bg-green-600 border-green-400 text-white'
                                    : isDisallowed
                                        ? 'bg-gray-800 border-gray-700 text-gray-500 cursor-not-allowed opacity-50'
                                        : 'bg-gray-700 border-gray-600 text-gray-200 hover:bg-gray-600'
                                    }`}
                            >
                                {p.name} {isDisallowed ? '(Just Bowled)' : ''}
                            </button>
                        );
                    })}
                </div>

                <button
                    onClick={() => {
                        console.log('Confirm Bowler Clicked:', selectedId);
                        if (selectedId) onSelect(selectedId);
                    }}
                    disabled={!selectedId}
                    className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-3 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed uppercase transition-colors"
                >
                    Confirm Bowler
                </button>

                {onUndoLastBall && (
                    <button
                        onClick={onUndoLastBall}
                        className="w-full mt-3 bg-gray-700 hover:bg-red-900/50 text-gray-300 hover:text-red-300 border border-gray-600 hover:border-red-500 font-bold py-3 rounded-lg transition-all"
                    >
                        Edit / Undo Last Ball
                    </button>
                )}
            </div>
        </div>
    );
};

export default SelectBowlerModal;
