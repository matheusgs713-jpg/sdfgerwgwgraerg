import { useState, useEffect } from 'react';
import {
  Gamepad2,
  TrendingUp,
  Search,
  Filter,
  DollarSign,
  Trophy,
  ShieldCheck,
  Flame,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { AdminApi } from '../../lib/adminApi';
import { BetRecord } from '../../types/admin';

export function BetsView() {
  const [bets, setBets] = useState<BetRecord[]>([]);
  const [stats, setStats] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [gameFilter, setGameFilter] = useState('todos');

  const fetchBets = async () => {
    setLoading(true);
    try {
      const data = await AdminApi.getBets({
        gameId: gameFilter !== 'todos' ? gameFilter : undefined,
      });
      setBets(data.bets);
      setStats(data.stats);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBets();
  }, [gameFilter]);

  const formatCurrency = (v: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-4 rounded-2xl">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Flame className="w-5 h-5 text-amber-500" />
            Monitoramento de Apostas em Tempo Real
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Fluxo ao vivo de jogadas, cálculo de retenção e verificação de integridade dos jogos
          </p>
        </div>

        <button
          onClick={fetchBets}
          className="px-3 py-1.5 bg-slate-950 hover:bg-slate-800 text-slate-300 text-xs font-semibold rounded-xl border border-slate-800 flex items-center gap-2 transition-colors cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-amber-500' : ''}`} />
          Atualizar Jogadas
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
          <div className="text-xs text-slate-400 uppercase font-semibold">Volume Total Apostado</div>
          <div className="text-xl font-bold text-white font-mono mt-1">
            {formatCurrency(stats.totalWagered || 0)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">{stats.totalBets || 0} rodadas jogadas</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
          <div className="text-xs text-slate-400 uppercase font-semibold">Total Pago aos Jogadores</div>
          <div className="text-xl font-bold text-emerald-400 font-mono mt-1">
            {formatCurrency(stats.totalPayout || 0)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Retornos e premiações</div>
        </div>

        <div className="bg-slate-900 border border-amber-500/30 bg-gradient-to-b from-amber-500/5 to-transparent p-4 rounded-2xl">
          <div className="text-xs text-amber-400 uppercase font-semibold">Lucro Retido da Casa (GGR)</div>
          <div className="text-xl font-bold text-amber-400 font-mono mt-1">
            {formatCurrency(stats.houseProfit || 0)}
          </div>
          <div className="text-[11px] text-amber-300/80 mt-0.5">Margem operacional líquida</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
          <div className="text-xs text-slate-400 uppercase font-semibold">RTP Médio Retornado</div>
          <div className="text-xl font-bold text-indigo-400 font-mono mt-1">
            {stats.rtp ? `${stats.rtp.toFixed(1)}%` : '0.0%'}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Taxa de retorno auditada</div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <select
          value={gameFilter}
          onChange={(e) => setGameFilter(e.target.value)}
          className="px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-200 focus:outline-none focus:border-amber-500"
        >
          <option value="todos">Todos os Jogos</option>
          <option value="velha-invencivel">Jogo da Velha Invencível</option>
          <option value="mines-pix">Mines PIX</option>
          <option value="roleta-brasil">Roleta Brasil</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-semibold uppercase tracking-wider">
                <th className="py-3.5 px-4">ID Aposta</th>
                <th className="py-3.5 px-4">Jogo</th>
                <th className="py-3.5 px-4">Jogador</th>
                <th className="py-3.5 px-4 text-right">Valor Apostado</th>
                <th className="py-3.5 px-4 text-right">Multiplicador</th>
                <th className="py-3.5 px-4 text-right">Prêmio Pago</th>
                <th className="py-3.5 px-4">Resultado</th>
                <th className="py-3.5 px-4">Data / Hora</th>
                <th className="py-3.5 px-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300 font-mono">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-amber-500 mb-2" />
                    Carregando histórico de apostas...
                  </td>
                </tr>
              ) : bets.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    Nenhuma aposta registrada para este filtro.
                  </td>
                </tr>
              ) : (
                bets.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-white text-[11px]">{b.id}</td>
                    <td className="py-3.5 px-4 font-sans font-medium text-white flex items-center gap-1.5">
                      <Gamepad2 className="w-3.5 h-3.5 text-amber-400" />
                      {b.gameName}
                    </td>
                    <td className="py-3.5 px-4 font-sans text-slate-300">{b.userName}</td>
                    <td className="py-3.5 px-4 text-right font-bold text-white">
                      {formatCurrency(b.amount)}
                    </td>
                    <td className="py-3.5 px-4 text-right text-indigo-400 font-bold">
                      {b.multiplier > 0 ? `${b.multiplier}x` : '-'}
                    </td>
                    <td
                      className={`py-3.5 px-4 text-right font-bold ${
                        b.payout > 0 ? 'text-emerald-400' : 'text-slate-500'
                      }`}
                    >
                      {formatCurrency(b.payout)}
                    </td>
                    <td className="py-3.5 px-4 font-sans text-slate-300">{b.result}</td>
                    <td className="py-3.5 px-4 text-slate-400 text-[11px]">
                      {new Date(b.createdAt).toLocaleTimeString('pt-BR')} •{' '}
                      {new Date(b.createdAt).toLocaleDateString('pt-BR')}
                    </td>
                    <td className="py-3.5 px-4 text-center font-sans">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-mono uppercase font-bold border ${
                          b.payout > 0
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                            : 'bg-slate-800 text-slate-400 border-slate-700'
                        }`}
                      >
                        {b.payout > 0 ? 'Ganho Jogador' : 'Retenção Casa'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
