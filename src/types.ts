export type Player = 'X' | 'O';
export type CellValue = Player | null;
export type BoardState = CellValue[];

export type GameStatus = 'in_progress' | 'ai_won' | 'player_won' | 'draw';
export type StarterMode = 'random' | 'human' | 'ai';

export interface WinInfo {
  winner: Player;
  combination: [number, number, number];
}

export interface GameScore {
  aiWins: number;
  playerWins: number;
  draws: number;
  totalGames: number;
}

export interface MoveRecord {
  index: number;
  player: Player;
}

export interface AuthUser {
  id: string;
  phone: string;
  name?: string;
  username?: string;
  balance: number;
  bonus: number;
  created_at: string;
  isLoggedIn: boolean;
}

export interface BetConfig {
  amount: number;
  potentialWin: number;
  multiplier: number;
}

export interface GameRoundRecord {
  id: string;
  roundId: string;
  createdAt: string;
  amount: number;
  multiplier: number;
  payout: number;
  profit: number;
  result: string;
  status: string;
}

export interface SupabaseStatus {
  configured: boolean;
  connected: boolean;
  message?: string;
  projectId?: string;
}

export interface SupabaseMatchRecord {
  id?: string;
  created_at?: string;
  winner: 'player' | 'ai' | 'draw';
  human_symbol: Player;
  starter: 'player' | 'ai';
  turns_count: number;
  user_phone?: string;
  bet_amount?: number;
  payout?: number;
}

