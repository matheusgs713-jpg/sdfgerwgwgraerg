import React, { useState, useEffect } from 'react';
import { 
  TrendingUp, 
  Search, 
  Filter, 
  Calendar, 
  DollarSign, 
  ArrowUpRight, 
  CheckCircle2, 
  Clock, 
  XCircle,
  Download
} from 'lucide-react';
import { InfluencerApi } from '../../lib/influencerApi';
import { InfluencerReferredDeposit, InfluencerPeriodFilter } from '../../types/influencer';

export const InfluencerDepositsView: React.FC = () => {
  const [deposits, setDeposits] = useState<InfluencerReferredDeposit[]>([]);
  const [summary, setSummary] = useState({ totalCount: 0, totalAmount: 0, totalCommission: 0 });
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<InfluencerPeriodFilter>('30dias');
  const [search, setSearch] = useState('');

  const fetchDeposits = async () => {
    setLoading(true);
    try {
      const res = await InfluencerApi.getDeposits(period);
      setDeposits(res.deposits || []);
      setSummary(res.summary || { totalCount: 0, totalAmount: 0, totalCommission: 0 });
    } catch (err) {
      console.error('Error fetching deposits:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDeposits();
  }, [period]);

  const formatCurrency = (val?: number) => {
    return (val || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  const filteredDeposits = deposits.filter((d) => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      d.userName.toLowerCase().includes(s) ||
      d.id.toLowerCase().includes(s) ||
      d.maskedPhone.includes(s)
    );
  });

  const exportCSV = () => {
    if (filteredDeposits.length === 0) return;
    const headers = 'ID Transacao,Usuario,Telefone,Valor Deposito,Comissao,Status,Data\n';
    const rows = filteredDeposits.map((d) => 
      `"${d.id}","${d.userName}","${d.maskedPhone}","${d.amount}","${d.commissionAmount}","${d.status}","${d.createdAt}"`
    ).join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `depositos_indicados_${period}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center space-x-2">
            <TrendingUp className="w-6 h-6 text-emerald-400" />
            <span>Depósitos dos Indicados</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Registro detalhado de cada recarga e depósito PIX gerado pelos seus jogadores
          </p>
        </div>

        <button
          onClick={exportCSV}
          disabled={filteredDeposits.length === 0}
          className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 flex items-center space-x-2 transition self-start sm:self-auto disabled:opacity-50"
        >
          <Download className="w-4 h-4" />
          <span>Exportar Relatório</span>
        </button>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Total de Depósitos</span>
          <h3 className="text-2xl font-extrabold text-white mt-1">{summary.totalCount}</h3>
          <p className="text-[11px] text-slate-500 mt-1">Transações aprovadas no período</p>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg">
          <span className="text-xs font-bold uppercase tracking-wider text-teal-400">Volume Total Depositado</span>
          <h3 className="text-2xl font-extrabold text-white mt-1">{formatCurrency(summary.totalAmount)}</h3>
          <p className="text-[11px] text-slate-500 mt-1">Recargas computadas</p>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-emerald-500/30 shadow-lg">
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">Sua Comissão Total</span>
          <h3 className="text-2xl font-extrabold text-emerald-400 mt-1">{formatCurrency(summary.totalCommission)}</h3>
          <p className="text-[11px] text-emerald-400/80 mt-1">Ganhos creditados</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por usuário ou ID da transação..."
            className="w-full pl-10 pr-4 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="flex items-center space-x-2">
          <Filter className="w-4 h-4 text-slate-500" />
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as InfluencerPeriodFilter)}
            className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
          >
            <option value="hoje">Hoje</option>
            <option value="ontem">Ontem</option>
            <option value="7dias">Últimos 7 dias</option>
            <option value="30dias">Últimos 30 dias</option>
            <option value="customizado">Todo o Histórico</option>
          </select>
        </div>
      </div>

      {/* Deposits Table */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 shadow-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/80 border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-4">ID Transação</th>
                <th className="py-3.5 px-4">Jogador</th>
                <th className="py-3.5 px-4">Telefone</th>
                <th className="py-3.5 px-4">Data & Hora</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Valor Depositado</th>
                <th className="py-3.5 px-4 text-right">Comissão Creditada</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    Carregando depósitos...
                  </td>
                </tr>
              ) : filteredDeposits.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    Nenhum depósito encontrado no período selecionado.
                  </td>
                </tr>
              ) : (
                filteredDeposits.map((dep) => (
                  <tr key={dep.id} className="hover:bg-slate-800/40 transition">
                    <td className="py-3.5 px-4 font-mono text-[11px] text-slate-400">
                      {dep.id}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-white">
                      {dep.userName}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-300">
                      {dep.maskedPhone}
                    </td>
                    <td className="py-3.5 px-4 text-slate-400">
                      {new Date(dep.createdAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                    </td>
                    <td className="py-3.5 px-4">
                      {dep.status === 'aprovado' ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          <CheckCircle2 className="w-3 h-3 mr-1" />
                          Aprovado
                        </span>
                      ) : dep.status === 'pendente' ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                          <Clock className="w-3 h-3 mr-1" />
                          Pendente
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20">
                          <XCircle className="w-3 h-3 mr-1" />
                          {dep.status}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold text-white">
                      {formatCurrency(dep.amount)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-extrabold text-emerald-400">
                      +{formatCurrency(dep.commissionAmount)}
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
};