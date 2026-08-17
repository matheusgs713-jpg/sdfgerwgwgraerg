import React from 'react';
import { History, Trophy, RotateCcw, AlertCircle, CheckCircle2, XCircle, Clock } from 'lucide-react';
import { GameRoundRecord } from '../types';

interface UserGameHistoryProps {
  history: GameRoundRecord[];
  loading?: boolean;
  onRefresh?: () => void;
}

export const UserGameHistory: React.FC<UserGameHistoryProps> = ({
  history,
  loading = false,
  onRefresh,
}) => {
  return (
    <div className="w-full bg-neutral-900/90 border border-neutral-800 rounded-3xl p-4 sm:p-5 shadow-2xl backdrop-blur-xl text-neutral-200">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 mb-4 pb-3 border-b border-neutral-800">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-blue-500/10 border border-blue-500/20 rounded-xl text-blue-400">
            <History className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs sm:text-sm font-bold text-neutral-100 uppercase tracking-wider">
              Últimas Jogadas
            </h4>
            <p className="text-[11px] text-neutral-400">Histórico de rodadas da sua conta</p>
          </div>
        </div>

        {onRefresh && (
          <button
            id="btn-refresh-history"
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="p-2 rounded-xl bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-neutral-400 hover:text-white transition cursor-pointer text-xs flex items-center gap-1"
            title="Atualizar histórico"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-emerald-400' : ''}`} />
          </button>
        )}
      </div>

      {/* Table / List */}
      {history.length === 0 ? (
        <div className="py-8 text-center text-neutral-500 text-xs">
          <History className="w-8 h-8 mx-auto mb-2 opacity-30 text-neutral-400" />
          <p>Nenhuma rodada registrada ainda.</p>
          <p className="text-[11px] text-neutral-600 mt-0.5">Faça sua primeira aposta acima para começar!</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-neutral-400 border-b border-neutral-800 text-[10px] uppercase tracking-wider">
                <th className="pb-2 font-semibold">Rodada</th>
                <th className="pb-2 font-semibold">Data/Hora</th>
                <th className="pb-2 font-semibold">Aposta</th>
                <th className="pb-2 font-semibold">Resultado</th>
                <th className="pb-2 font-semibold text-right">Retorno</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800/60 font-mono">
              {history.slice(0, 10).map((row) => {
                const isWin = row.result === 'vitoria_jogador' || row.result === 'player';
                const isDraw = row.result === 'empate' || row.result === 'draw';
                const isLoss = row.result === 'vitoria_casa' || row.result === 'ai';
                const isPending = row.status === 'pendente' || row.status === 'em_andamento';

                const formattedDate = row.createdAt
                  ? new Date(row.createdAt).toLocaleTimeString('pt-BR', {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })
                  : '--:--';

                return (
                  <tr key={row.id || row.roundId} className="hover:bg-neutral-850/50 transition">
                    <td className="py-2.5 text-neutral-300 font-semibold text-[11px] truncate max-w-[90px]">
                      #{row.roundId ? row.roundId.slice(0, 12) : row.id.slice(0, 8)}
                    </td>
                    <td className="py-2.5 text-neutral-400 text-[11px]">{formattedDate}</td>
                    <td className="py-2.5 text-neutral-200 font-bold">
                      R$ {row.amount ? row.amount.toFixed(2) : '0.00'}
                    </td>
                    <td className="py-2.5">
                      {isPending ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] bg-blue-500/20 text-blue-300 border border-blue-500/30 inline-flex items-center gap-1 font-sans font-bold">
                          <Clock className="w-2.5 h-2.5 animate-spin" /> Em jogo
                        </span>
                      ) : isWin ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 inline-flex items-center gap-1 font-sans font-bold">
                          <CheckCircle2 className="w-2.5 h-2.5" /> Vitória (2.0x)
                        </span>
                      ) : isDraw ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/30 inline-flex items-center gap-1 font-sans font-bold">
                          <RotateCcw className="w-2.5 h-2.5" /> Empate (0.9x)
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] bg-rose-500/20 text-rose-300 border border-rose-500/30 inline-flex items-center gap-1 font-sans font-bold">
                          <XCircle className="w-2.5 h-2.5" /> Derrota
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 text-right font-black">
                      {row.payout && row.payout > 0 ? (
                        <span className={isWin ? 'text-emerald-400' : 'text-amber-300'}>
                          +R$ {row.payout.toFixed(2)}
                        </span>
                      ) : (
                        <span className="text-neutral-500">R$ 0,00</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
