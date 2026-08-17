import React from 'react';
import { motion } from 'motion/react';
import { Bot, User, Trophy, ShieldAlert, Dices, RotateCcw, Swords, CheckCircle2 } from 'lucide-react';
import { GameScore, GameStatus, Player } from '../types';

interface ScoreBoardProps {
  score: GameScore;
  currentTurn: Player;
  humanPlayer: Player;
  aiPlayer: Player;
  isAiThinking: boolean;
  gameStatus: GameStatus;
  roundStarter: Player;
  inProgress: boolean;
  onResetScore?: () => void;
}

export const ScoreBoard: React.FC<ScoreBoardProps> = ({
  score,
  currentTurn,
  humanPlayer,
  aiPlayer,
  isAiThinking,
  gameStatus,
  roundStarter,
  inProgress,
  onResetScore,
}) => {
  const isHumanTurn = currentTurn === humanPlayer && gameStatus === 'in_progress';
  const isAiTurn = currentTurn === aiPlayer && gameStatus === 'in_progress';

  const total = score.totalGames || 0;
  const houseWinPct = total > 0 ? Math.round((score.aiWins / total) * 100) : 0;
  const playerWinPct = total > 0 ? Math.round((score.playerWins / total) * 100) : 0;
  const drawPct = total > 0 ? Math.round((score.draws / total) * 100) : 0;

  return (
    <div className="w-full mx-auto mb-3 sm:mb-4">
      {/* Match Info Bar */}
      <div className="flex items-center justify-between px-3.5 py-2 mb-2.5 rounded-2xl bg-neutral-900/90 border border-neutral-800 text-xs backdrop-blur-md">
        <div className="flex items-center gap-2 text-neutral-300 font-medium truncate">
          <Swords className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="text-neutral-400">Rodadas Registradas:</span>
          <span className="text-emerald-400 font-bold font-mono">{total}</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 text-[11px] text-neutral-400 bg-neutral-950 px-2 py-0.5 rounded-lg border border-neutral-800">
            <Dices className="w-3 h-3 text-amber-400" />
            <span>Primeiro Lance: <strong>{roundStarter === humanPlayer ? 'Você' : 'Oponente'}</strong></span>
          </div>

          {onResetScore && total > 0 && (
            <button
              id="btn-reset-score-scoreboard"
              onClick={onResetScore}
              title="Zerar estatísticas"
              className="text-[10px] text-neutral-400 hover:text-amber-300 transition flex items-center gap-0.5 bg-neutral-800 hover:bg-neutral-700 px-2 py-0.5 rounded-md border border-neutral-700 cursor-pointer"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              <span>Zerar</span>
            </button>
          )}
        </div>
      </div>

      {/* 3 Stats Cards */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3 p-2.5 sm:p-3 bg-neutral-900/90 border border-neutral-800 rounded-2xl sm:rounded-3xl shadow-xl backdrop-blur-md">
        {/* Human Player Card */}
        <div
          className={`relative flex flex-col items-center p-2.5 sm:p-3 rounded-2xl transition-all duration-300 ${
            isHumanTurn && inProgress
              ? 'bg-blue-950/40 border border-blue-500/50 shadow-[0_0_15px_rgba(59,130,246,0.2)]'
              : 'bg-neutral-950/60 border border-neutral-800/60'
          }`}
        >
          <div className="flex items-center gap-1 mb-0.5 sm:mb-1 text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-blue-400">
            <User className="w-3.5 h-3.5" />
            <span>Você ({humanPlayer})</span>
          </div>
          <span className="text-xl sm:text-2xl font-black text-neutral-100 font-mono">{score.playerWins}</span>
          <span className="text-[10px] text-blue-400/80 mt-0.5 font-medium">
            {total > 0 ? `${playerWinPct}% vitórias` : '0 vitórias'}
          </span>

          {isHumanTurn && inProgress && (
            <motion.div
              layoutId="turnIndicator"
              className="absolute -bottom-1 w-8 h-1 bg-blue-500 rounded-full"
            />
          )}
        </div>

        {/* Ties Card */}
        <div className="flex flex-col items-center p-2.5 sm:p-3 rounded-2xl bg-neutral-950/60 border border-neutral-800/60">
          <div className="flex items-center gap-1 mb-0.5 sm:mb-1 text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-amber-400">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Empates</span>
          </div>
          <span className="text-xl sm:text-2xl font-black text-neutral-100 font-mono">{score.draws}</span>
          <span className="text-[10px] text-amber-400/80 mt-0.5 font-medium">
            {total > 0 ? `${drawPct}% taxa` : '0 empates'}
          </span>
        </div>

        {/* AI / Opponent Card */}
        <div
          className={`relative flex flex-col items-center p-2.5 sm:p-3 rounded-2xl transition-all duration-300 ${
            isAiTurn && inProgress
              ? 'bg-rose-950/40 border border-rose-500/50 shadow-[0_0_15px_rgba(244,63,94,0.2)]'
              : 'bg-neutral-950/60 border border-neutral-800/60'
          }`}
        >
          <div className="flex items-center gap-1 mb-0.5 sm:mb-1 text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-rose-400">
            <Bot className="w-3.5 h-3.5" />
            <span>Oponente ({aiPlayer})</span>
          </div>
          <span className="text-xl sm:text-2xl font-black text-rose-400 font-mono">{score.aiWins}</span>
          <span className="text-[10px] text-rose-400/90 mt-0.5 font-medium">
            {total > 0 ? `${houseWinPct}% vitórias` : '0 vitórias'}
          </span>

          {isAiTurn && inProgress && (
            <motion.div
              layoutId="turnIndicator"
              className="absolute -bottom-1 w-8 h-1 bg-rose-500 rounded-full"
            />
          )}
        </div>
      </div>

      {/* Turn & Status Ribbon */}
      <div className="mt-2.5 flex items-center justify-center">
        {!inProgress ? (
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-neutral-900/90 text-neutral-300 border border-neutral-800">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>Mesa pronta. Escolha o valor da aposta e clique em "JOGAR AGORA".</span>
          </div>
        ) : gameStatus === 'in_progress' ? (
          <div className="inline-flex items-center gap-1.5 sm:gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium bg-neutral-900/90 border border-neutral-800">
            {isAiThinking ? (
              <>
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                <span className="text-rose-300 font-semibold">Oponente processando jogada...</span>
              </>
            ) : isHumanTurn ? (
              <>
                <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                <span className="text-blue-300 font-semibold">Sua vez! Clique em uma casa disponível.</span>
              </>
            ) : (
              <>
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                <span className="text-rose-300 font-medium">Vez do Oponente</span>
              </>
            )}
          </div>
        ) : gameStatus === 'ai_won' ? (
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/40">
            <Trophy className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            <span>Fim de rodada: Vitória do Oponente.</span>
          </div>
        ) : gameStatus === 'draw' ? (
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/40">
            <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>Fim de rodada: Empate (Reembolso de 100% da aposta).</span>
          </div>
        ) : (
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
            <Trophy className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Parabéns! Você venceu a partida (Retorno de 2.0x).</span>
          </div>
        )}
      </div>
    </div>
  );
};
