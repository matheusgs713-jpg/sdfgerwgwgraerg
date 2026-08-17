import { BoardState, Player, WinInfo } from '../types';

export const WINNING_COMBINATIONS: [number, number, number][] = [
  [0, 1, 2], // Top row
  [3, 4, 5], // Middle row
  [6, 7, 8], // Bottom row
  [0, 3, 6], // Left col
  [1, 4, 7], // Middle col
  [2, 5, 8], // Right col
  [0, 4, 8], // Diagonal 1
  [2, 4, 6], // Diagonal 2
];

export function checkWin(board: BoardState): WinInfo | null {
  for (const combo of WINNING_COMBINATIONS) {
    const [a, b, c] = combo;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a] as Player, combination: combo };
    }
  }
  return null;
}

export function isBoardFull(board: BoardState): boolean {
  return board.every((cell) => cell !== null);
}

export function getAvailableMoves(board: BoardState): number[] {
  const moves: number[] = [];
  board.forEach((cell, idx) => {
    if (cell === null) moves.push(idx);
  });
  return moves;
}

/**
 * Finds a move that immediately completes 3-in-a-row for the given player
 */
export function findImmediateWinMove(board: BoardState, player: Player): number | null {
  const availableMoves = getAvailableMoves(board);
  for (const move of availableMoves) {
    board[move] = player;
    const win = checkWin(board);
    board[move] = null;
    if (win && win.winner === player) {
      return move;
    }
  }
  return null;
}

/**
 * Counts how many independent winning threats a single move creates for the player
 */
export function countThreatsAfterMove(board: BoardState, move: number, player: Player): number {
  board[move] = player;
  let threats = 0;
  const nextAvailable = getAvailableMoves(board);
  for (const nextMove of nextAvailable) {
    board[nextMove] = player;
    const win = checkWin(board);
    board[nextMove] = null;
    if (win && win.winner === player) {
      threats++;
    }
  }
  board[move] = null;
  return threats;
}

/**
 * Finds moves that create a double threat (Fork = 2+ winning lines simultaneously)
 */
export function findForkMoves(board: BoardState, player: Player): number[] {
  const availableMoves = getAvailableMoves(board);
  const forkMoves: number[] = [];

  for (const move of availableMoves) {
    if (countThreatsAfterMove(board, move, player) >= 2) {
      forkMoves.push(move);
    }
  }

  return forkMoves;
}

/**
 * Finds moves that build an active attack (create at least 1 winning threat)
 */
export function findAttackBuildingMoves(board: BoardState, player: Player): number[] {
  const availableMoves = getAvailableMoves(board);
  const attackMoves: number[] = [];

  for (const move of availableMoves) {
    if (countThreatsAfterMove(board, move, player) >= 1) {
      attackMoves.push(move);
    }
  }

  return attackMoves;
}

/**
 * Full recursive Minimax with depth penalty to choose the fastest win and longest survival
 */
function minimax(
  board: BoardState,
  depth: number,
  isMaximizing: boolean,
  aiPlayer: Player,
  humanPlayer: Player
): { score: number; move?: number } {
  const win = checkWin(board);
  if (win) {
    if (win.winner === aiPlayer) {
      return { score: 100 - depth };
    } else if (win.winner === humanPlayer) {
      return { score: depth - 100 };
    }
  }

  if (isBoardFull(board)) {
    return { score: 0 };
  }

  const availableMoves = getAvailableMoves(board);

  if (isMaximizing) {
    let maxScore = -Infinity;
    let bestMoves: number[] = [];

    for (const move of availableMoves) {
      board[move] = aiPlayer;
      const evaluation = minimax(board, depth + 1, false, aiPlayer, humanPlayer);
      board[move] = null;

      if (evaluation.score > maxScore) {
        maxScore = evaluation.score;
        bestMoves = [move];
      } else if (evaluation.score === maxScore) {
        bestMoves.push(move);
      }
    }

    // Prioritize center and corner moves among equal scores
    const prioritized = bestMoves.sort((a, b) => {
      const aVal = a === 4 ? 3 : [0, 2, 6, 8].includes(a) ? 2 : 1;
      const bVal = b === 4 ? 3 : [0, 2, 6, 8].includes(b) ? 2 : 1;
      return bVal - aVal;
    });

    return { score: maxScore, move: prioritized[0] };
  } else {
    let minScore = Infinity;
    let bestMoves: number[] = [];

    for (const move of availableMoves) {
      board[move] = humanPlayer;
      const evaluation = minimax(board, depth + 1, true, aiPlayer, humanPlayer);
      board[move] = null;

      if (evaluation.score < minScore) {
        minScore = evaluation.score;
        bestMoves = [move];
      } else if (evaluation.score === minScore) {
        bestMoves.push(move);
      }
    }

    const chosenMove = bestMoves[Math.floor(Math.random() * bestMoves.length)];
    return { score: minScore, move: chosenMove };
  }
}

/**
 * 100% UNBEATABLE & HYPER-PREDATORY HOUSE ENGINE
 * 
 * Strategy:
 * 1. Immediate Win: If House can win right now, execute immediately (100% accuracy).
 * 2. Immediate Block: If Human is about to win, block immediately.
 * 3. Lethal Fork: Create an unstoppable double threat (guaranteed win next turn).
 * 4. Fork Defense / Counter-Attack: Prevent human forks by forcing human onto the defensive.
 * 5. Aggressive Control: Take Center (4) or Power Corners (0, 2, 6, 8).
 * 6. Pure Minimax Perfection: Unbeatable, hunts down every single error by the player to secure 100% wins.
 */
export function getAiMoveWithOdds(
  board: BoardState,
  aiPlayer: Player,
  humanPlayer: Player,
  _isPlayerChanceRound: boolean = false
): { move: number; isBlunder: boolean } {
  const availableMoves = getAvailableMoves(board);
  if (availableMoves.length === 0) return { move: -1, isBlunder: false };

  // 1. ABSOLUTE WIN EXECUTION
  const aiWinningMove = findImmediateWinMove(board, aiPlayer);
  if (aiWinningMove !== null) {
    return { move: aiWinningMove, isBlunder: false };
  }

  // 2. CRITICAL BLOCK
  const humanThreatMove = findImmediateWinMove(board, humanPlayer);
  if (humanThreatMove !== null) {
    return { move: humanThreatMove, isBlunder: false };
  }

  // 3. UNSTOPPABLE FORK TRAP (Double Threat)
  const forkMoves = findForkMoves(board, aiPlayer);
  if (forkMoves.length > 0) {
    // Pick highest impact fork spot
    const prioritizedForks = forkMoves.sort((a, b) => {
      const aWeight = a === 4 ? 10 : [0, 2, 6, 8].includes(a) ? 5 : 1;
      const bWeight = b === 4 ? 10 : [0, 2, 6, 8].includes(b) ? 5 : 1;
      return bWeight - aWeight;
    });
    return { move: prioritizedForks[0], isBlunder: false };
  }

  // 4. COUNTER-ATTACK HUMAN FORK ATTEMPTS
  const humanForks = findForkMoves(board, humanPlayer);
  if (humanForks.length > 0) {
    // Create an immediate threat to force human to block instead of setting up a fork
    const attacks = findAttackBuildingMoves(board, aiPlayer);
    for (const atk of attacks) {
      // Ensure the attack doesn't force human to block on their fork square
      board[atk] = aiPlayer;
      const forcedBlock = findImmediateWinMove(board, aiPlayer);
      board[atk] = null;
      if (forcedBlock !== null && !humanForks.includes(forcedBlock)) {
        return { move: atk, isBlunder: false };
      }
    }
    // Direct block of human's fork
    return { move: humanForks[0], isBlunder: false };
  }

  // 5. OPENING MOVE PERFECTION
  if (availableMoves.length === 9) {
    // Opening on empty board: Take corners (0, 2, 6, 8) or center (4)
    const powerOpenings = [0, 2, 6, 8, 4];
    return { move: powerOpenings[Math.floor(Math.random() * powerOpenings.length)], isBlunder: false };
  }

  if (availableMoves.length === 8) {
    // If human played an edge (1, 3, 5, 7), Center (4) guarantees an easy House win
    if (availableMoves.includes(4)) {
      return { move: 4, isBlunder: false };
    }
    // If human played Center (4), House takes a Corner (0, 2, 6, 8)
    const corners = [0, 2, 6, 8].filter((c) => availableMoves.includes(c));
    if (corners.length > 0) {
      return { move: corners[Math.floor(Math.random() * corners.length)], isBlunder: false };
    }
  }

  // 6. FLAWLESS MINIMAX SEARCH
  const result = minimax(board, 0, true, aiPlayer, humanPlayer);
  const bestMove = result.move !== undefined ? result.move : availableMoves[0];
  return { move: bestMove, isBlunder: false };
}
