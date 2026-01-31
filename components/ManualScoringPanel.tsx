import React from 'react';

interface ManualScoringPanelProps {
    onRecord: (type: string, args: any) => void;
    onUndo: () => void;
    isBoxCricket: boolean;
    allowedRuns: number[];
    allowedExtras: string[];
}

const ManualScoringPanel: React.FC<ManualScoringPanelProps> = ({ onRecord, onUndo, isBoxCricket, allowedRuns, allowedExtras }) => {

    const handleRuns = (runs: number) => {
        onRecord('addRuns', { runs });
    };

    const handleExtra = (type: 'wide' | 'no_ball') => {
        onRecord('declareExtra', { type, runs: 0 }); // Default 0 extra runs + penalty
    };

    const handleWicket = () => {
        onRecord('declareWicket', { runsOnDismissal: 0 });
    };

    return (
        <div className="w-full max-w-sm mx-auto mt-6 bg-gray-800/50 p-4 rounded-xl border border-gray-700">
            <h3 className="text-gray-400 text-xs font-bold uppercase tracking-wider mb-3 text-center">Manual Entry</h3>

            {/* First row: 0, 1, 4, Miss */}
            <div className="grid grid-cols-4 gap-2 mb-2">
                {[0, 1].filter(r => allowedRuns.includes(r)).map(run => (
                    <button
                        key={run}
                        onClick={() => handleRuns(run)}
                        className="bg-gray-700 hover:bg-gray-600 text-white font-bold py-3 rounded transition-colors border border-gray-600"
                    >
                        {run}
                    </button>
                ))}
                {allowedRuns.includes(4) && (
                    <button
                        onClick={() => handleRuns(4)}
                        className="bg-blue-900/50 hover:bg-blue-800/50 text-white font-bold py-3 rounded transition-colors border border-blue-700"
                    >
                        4
                    </button>
                )}
                <button
                    onClick={() => onRecord('miss', { runs: 0 })}
                    className={`font-bold py-3 rounded transition-colors border border-gray-600 text-white ${isBoxCricket ? 'bg-yellow-900/50 hover:bg-yellow-800/50 border-yellow-700' : 'bg-gray-700 hover:bg-gray-600 opacity-50'}`}
                    disabled={!isBoxCricket}
                >
                    Miss
                </button>
            </div>

            {/* Second row: 2, 3, 5, 6 (if allowed) */}
            <div className="grid grid-cols-4 gap-2 mb-2">
                {[2, 3, 5, 6].filter(r => allowedRuns.includes(r)).map(run => (
                    <button
                        key={run}
                        onClick={() => handleRuns(run)}
                        className={`font-bold py-3 rounded transition-colors border border-gray-600 text-white ${run === 6 ? 'bg-blue-900/50 hover:bg-blue-800/50 border-blue-700' : 'bg-gray-700 hover:bg-gray-600'}`}
                    >
                        {run}
                    </button>
                ))}
            </div>

            <div className="grid grid-cols-3 gap-2 mt-4">
                {allowedExtras.includes('wide') && (
                    <button
                        onClick={() => handleExtra('wide')}
                        className="bg-orange-900/40 hover:bg-orange-800/40 text-orange-200 border border-orange-700/50 font-bold py-3 rounded transition-colors"
                    >
                        WD
                    </button>
                )}
                {allowedExtras.includes('no_ball') && (
                    <button
                        onClick={() => handleExtra('no_ball')}
                        className="bg-orange-900/40 hover:bg-orange-800/40 text-orange-200 border border-orange-700/50 font-bold py-3 rounded transition-colors"
                    >
                        NB
                    </button>
                )}
                <button
                    onClick={handleWicket}
                    className="bg-red-900/40 hover:bg-red-800/40 text-red-200 border border-red-700/50 font-bold py-3 rounded transition-colors"
                >
                    WICKET
                </button>
            </div>

            <button
                onClick={onUndo}
                className="w-full mt-4 bg-gray-700 hover:bg-gray-600 text-gray-400 hover:text-white text-sm font-semibold py-2 rounded border border-gray-600 transition-colors flex items-center justify-center gap-2"
            >
                Start Over / Undo Last
            </button>
        </div>
    );
};

export default ManualScoringPanel;
