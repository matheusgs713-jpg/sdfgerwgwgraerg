import React, { useState, useEffect } from 'react';
import { 
  DollarSign, 
  Wallet, 
  Clock, 
  CheckCircle2, 
  ArrowUpRight, 
  Search, 
  Filter, 
  Layers, 
  Download,
  Percent
} from 'lucide-react';
import { InfluencerApi } from '../../lib/influencerApi';
import { InfluencerCommissionItem } from '../../types/influencer';

interface InfluencerCommissionsViewProps {
  onRequestWithdrawal?: () => void;
}

export const InfluencerCommissionsView: React.FC<InfluencerCommissionsViewProps> = ({ onRequestWithdrawal }) => {
  const [commissions, setCommissions] = useState<InfluencerCommissionItem[]>([]);
  const [summary, setSummary] = useState({ available: 0, pending: 0, approved: 0, paid: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('todos');

  const fetchCommissions = async () => {
    setLoading(true);
    try {
      const res = await InfluencerApi.getCommissions();
      setCommissions(res.commissions || []);
      setSummary(res.summary || { available: 0, pending: 0, approved: 0, paid: 0 });
    } catch (err) {
      console.error('Error fetching commissions:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCommissions();
  }, []);

  const formatCurrency = (val?: number) => {
    return (val || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  const filtered = commissions.filter((c) => {
    if (statusFilter !== 'todos' && c.status !== statusFilter) return false;
    if (!search) return true;
    const s = search.toLowerCase();
    return c.userName.toLowerCase().includes(s) || c.reference.toLowerCase().includes(s);
  });

  const exportCSV = () => {
    if (filtered.length === 0) return;
    const headers = 'ID Referencia,Jogador,Telefone,Deposito Base,Taxa,Modelo,Comissao,Status,Data\n';
    const rows = filtered.map((c) => 
      `"${c.reference}","${c.userName}","${c.maskedPhone || ''}","${c.depositAmount}","${c.rate}","${c.model}","${c.commissionAmount}","${c.status}","${c.createdAt}"`
    ).join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `extrato_comissoes_${new Date().toISOString().split('T')[0]}.csv`);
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
            <DollarSign className="w-6 h-6 text-emerald-400" />
            <span>Minhas Comissões</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Extrato contábil e detalhamento de cada crédito gerado pelos seus afiliados
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={exportCSV}
            disabled={filtered.length === 0}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 flex items-center space-x-2 transition disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>Exportar Extrato</span>
          </button>

          {onRequestWithdrawal && (
            <button
              onClick={onRequestWithdrawal}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-lg shadow-emerald-500/20 flex items-center space-x-1.5 transition"
            >
              <Wallet className="w-4 h-4" />
              <span>Sacar Saldo</span>
            </button>
          )}
        </div>
      </div>

      {/* Summary Balance Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 to-emerald-950/30 border border-emerald-500/40 shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">Saldo Disponível</span>
            <Wallet className="w-4 h-4 text-emerald-400" />
          </div>
          <h3 className="text-2xl font-extrabold text-white mt-2">{formatCurrency(summary.available)}</h3>
          <p className="text-[11px] text-emerald-400/80 mt-1">Pronto para saque via PIX</p>
        </div>

        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-400">Comissão Pendente</span>
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          <h3 className="text-2xl font-extrabold text-white mt-2">{formatCurrency(summary.pending)}</h3>
          <p className="text-[11px] text-slate-500 mt-1">Em processo de apuração</p>
        </div>

        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-teal-400">Total Aprovado</span>
            <CheckCircle2 className="w-4 h-4 text-teal-400" />
          </div>
          <h3 className="text-2xl font-extrabold text-white mt-2">{formatCurrency(summary.approved)}</h3>
          <p className="text-[11px] text-slate-500 mt-1">Histórico total aprovado</p>
        </div>

        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-cyan-400">Total Já Pago</span>
            <ArrowUpRight className="w-4 h-4 text-cyan-400" />
          </div>
          <h3 className="text-2xl font-extrabold text-white mt-2">{formatCurrency(summary.paid)}</h3>
          <p className="text-[11px] text-slate-500 mt-1">Transferido via PIX na sua conta</p>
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
            placeholder="Buscar por jogador ou código de referência..."
            className="w-full pl-10 pr-4 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="flex items-center space-x-2">
          <Filter className="w-4 h-4 text-slate-500" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
          >
            <option value="todos">Todos os Status</option>
            <option value="aprovado">Aprovado</option>
            <option value="pago">Pago</option>
            <option value="pendente">Pendente</option>
          </select>
        </div>
      </div>

      {/* Commissions Ledger Table */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 shadow-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/80 border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-4">Referência</th>
                <th className="py-3.5 px-4">Jogador</th>
                <th className="py-3.5 px-4">Data</th>
                <th className="py-3.5 px-4">Modelo</th>
                <th className="py-3.5 px-4 text-right">Depósito Base</th>
                <th className="py-3.5 px-4 text-right">Comissão Ganha</th>
                <th className="py-3.5 px-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    Carregando extrato de comissões...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    Nenhuma comissão encontrada para os critérios selecionados.
                  </td>
                </tr>
              ) : (
                filtered.map((comm) => (
                  <tr key={comm.id} className="hover:bg-slate-800/40 transition">
                    <td className="py-3.5 px-4 font-mono text-[11px] text-slate-400">
                      {comm.reference}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-white">
                      <div>
                        <span>{comm.userName}</span>
                        {comm.maskedPhone && (
                          <span className="block text-[10px] text-slate-500 font-mono">{comm.maskedPhone}</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-400">
                      {new Date(comm.createdAt).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300 font-mono text-[10px]">
                        {comm.model === 'revshare' ? `${comm.rate}% RevShare` : `R$ ${comm.rate} CPA`}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold text-white">
                      {formatCurrency(comm.depositAmount)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-extrabold text-emerald-400 text-sm">
                      +{formatCurrency(comm.commissionAmount)}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        comm.status === 'pago' || comm.status === 'aprovado'
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                          : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                      }`}>
                        {comm.status}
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
};