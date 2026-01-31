interface Command {
    type: string;
    args: any;
    isEdit?: boolean;
}

export const parseCommand = (input: string): Command | null => {
    const text = input.toLowerCase().trim();

    // 0. Clear Last Ball
    if (text === 'clear last ball' || text === 'clear last') {
        return { type: 'clearLastDelivery', args: {} };
    }

    // 0. Edit Last Ball (Recursion)
    if (text.startsWith('edit last ball') || text.startsWith('edit last')) {
        const remaining = text.replace('edit last ball', '').replace('edit last', '').trim();
        const subCommand = parseCommand(remaining);
        if (subCommand) {
            return { ...subCommand, isEdit: true };
        }
        return null;
    }

    // Helper regex
    const ballNumberRegex = /(\d+)(?:st|nd|rd|th)?\s+ball/i;
    const runsRegex = /(\d+)\s+runs?/;
    const numberRegex = /^(\d+)$/; // Strict number only
    const wordNumbers: { [key: string]: number } = {
        'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5, 'six': 6, 'zero': 0
    };

    // Extract ball number if present
    let ballNumber: number | undefined;
    const ballMatch = text.match(ballNumberRegex);
    if (ballMatch) {
        ballNumber = parseInt(ballMatch[1]);
    }

    // 1. Box Cricket "Miss"
    if (text.includes('miss')) {
        return { type: 'miss', args: { runs: 0, ballNumber } };
    }

    // 2. Wicket
    if (text.includes('wicket') || text.includes('out') || text.includes('bowled') || text.includes('caught')) {
        return { type: 'declareWicket', args: { runsOnDismissal: 0, ballNumber } };
    }

    // 3. Extras
    if (text.includes('wide')) {
        return { type: 'declareExtra', args: { type: 'wide', runs: 0, ballNumber } };
    }
    if (text.includes('no ball')) {
        return { type: 'declareExtra', args: { type: 'no_ball', runs: 0, ballNumber } };
    }

    // 4. Dot Ball
    if (text.includes('dot')) {
        return { type: 'addRuns', args: { runs: 0, ballNumber } };
    }

    // 5. Runs (Explicit "runs" keyword or known context)
    let runs = 0;

    // Check digit + "runs" (e.g., "4 runs")
    const runsMatch = text.match(runsRegex);
    if (runsMatch) {
        runs = parseInt(runsMatch[1]);
        return { type: 'addRuns', args: { runs, ballNumber } };
    }

    // Check strict number (just "4")
    const strictNum = text.match(numberRegex);
    if (strictNum) {
        return { type: 'addRuns', args: { runs: parseInt(strictNum[1]), ballNumber } };
    }

    // Check specific keywords for boundaries
    if (text.includes('four') || text.includes('boundary')) return { type: 'addRuns', args: { runs: 4, ballNumber } };
    if (text.includes('six')) return { type: 'addRuns', args: { runs: 6, ballNumber } };
    if (text.includes('single') || text.includes('one run') || text === 'one') return { type: 'addRuns', args: { runs: 1, ballNumber } };

    // Check "1st ball 4" pattern (Ball context implies runs)
    if (ballNumber !== undefined) {
        // Try to find a number in the rest of the string
        const parts = text.split(' ');
        for (const part of parts) {
            if (part.match(/^\d+$/)) {
                return { type: 'addRuns', args: { runs: parseInt(part), ballNumber } };
            }
            if (wordNumbers[part] !== undefined) {
                return { type: 'addRuns', args: { runs: wordNumbers[part], ballNumber } };
            }
        }
    }

    return null;
};
