import React, { useState, useEffect } from 'react';
import { 
  Users, 
  Search, 
  Filter, 
  DollarSign, 
  Calendar, 
  ArrowUpDown, 
  ShieldCheck, 
  TrendingUp, 
  CheckCircle2, 
  Clock,
  Sparkles,
  Download
} from 'lucide-react';
import { InfluencerApi } from '../../lib/influencerApi';
import { InfluencerReferredUser } from '../../types/influencer';

export const InfluencerUsersView: React.FC = () => {
  const [users, setUsers] = useState<InfluencerReferredUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('todos');

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await InfluencerApi.getUsers(search, statusFilter);
      setUsers(res.users || []);
    } catch (err) {
      console.error('Error fetching influencer users:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchUsers();
    }, 200);
    return () => clearTimeout(timer);
  }, [search, statusFilter]);

  const formatCurrency = (val?: number) => {
    return (val || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  const totalUsers = users.length;
  const depositors = users.filter((u) => u.depositsCount > 0);
  const totalDeposited = users.reduce((s, u) => s + u.totalDeposited, 0);
  const totalCommission = users.reduce((s, u) => s + u.commissionGenerated, 0);

  const exportCSV = () => {
    if (users.length === 0) return;
    const headers = 'ID,Nome,Telefone,Data Cadastro,Total Depositado,Depositos,Comissao Gerada\n';
    const rows = users.map((u) => 
      `"${u.id}","${u.name}","${u.maskedPhone}","${u.registeredAt}","${u.totalDeposited}","${u.depositsCount}","${u.commissionGenerated}"`
    ).join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `indicados_afiliado_${new Date().toISOString().split('T')[0]}.csv`);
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
            <Users className="w-6 h-6 text-emerald-400" />
            <span>Meus Indicados</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Acompanhe a lista de todos os apostadores registrados pelo seu link exclusivo
          </p>
        </div>

        <button
          onClick={exportCSV}
          disabled={users.length === 0}
          className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 flex items-center space-x-2 transition self-start sm:self-auto disabled:opacity-50"
        >
          <Download className="w-4 h-4" />
          <span>Exportar Relatório</span>
        </button>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Total de Indicados</span>
          <h3 className="text-2xl font-extrabold text-white mt-1">{totalUsers}</h3>
          <p className="text-[11px] text-slate-500 mt-1">Cadastros confirmados</p>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg">
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">Depositantes Ativos</span>
          <h3 className="text-2xl font-extrabold text-emerald-400 mt-1">{depositors.length}</h3>
          <p className="text-[11px] text-slate-500 mt-1">
            {totalUsers > 0 ? `${((depositors.length / totalUsers) * 100).toFixed(1)}% de conversão` : '0%'}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg">
          <span className="text-xs font-bold uppercase tracking-wider text-teal-400">Volume Depositado</span>
          <h3 className="text-2xl font-extrabold text-white mt-1">{formatCurrency(totalDeposited)}</h3>
          <p className="text-[11px] text-slate-500 mt-1">Soma de todos os depósitos</p>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg">
          <span className="text-xs font-bold uppercase tracking-wider text-cyan-400">Comissão Gerada</span>
          <h3 className="text-2xl font-extrabold text-cyan-400 mt-1">{formatCurrency(totalCommission)}</h3>
          <p className="text-[11px] text-slate-500 mt-1">Lucro total dos seus indicados</p>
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
            placeholder="Buscar por nome ou telefone..."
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
            <option value="todos">Todos os Indicados</option>
            <option value="depositantes">Apenas Depositantes</option>
            <option value="sem_deposito">Sem Depósito</option>
            <option value="ativo">Status: Ativo</option>
          </select>
        </div>
      </div>

      {/* Users Table */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 shadow-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/80 border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-4">Usuário</th>
                <th className="py-3.5 px-4">Telefone</th>
                <th className="py-3.5 px-4">Data de Cadastro</th>
                <th className="py-3.5 px-4">1º Depósito</th>
                <th className="py-3.5 px-4">Depósitos</th>
                <th className="py-3.5 px-4 text-right">Volume Depositado</th>
                <th className="py-3.5 px-4 text-right">Comissão Gerada</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    Carregando indicados...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    Nenhum indicado encontrado para os filtros selecionados.
                  </td>
                </tr>
              ) : (
                users.map((user) => (
                  <tr key={user.id} className="hover:bg-slate-800/40 transition">
                    <td className="py-3.5 px-4 font-semibold text-white">
                      <div className="flex items-center space-x-2">
                        <div className="w-7 h-7 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-emerald-400 text-xs">
                          {user.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <span>{user.name}</span>
                          <span className="block text-[10px] text-slate-500">ID: {user.id.slice(0, 10)}</span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-300">
                      {user.maskedPhone}
                    </td>
                    <td className="py-3.5 px-4 text-slate-400">
                      {new Date(user.registeredAt).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                    </td>
                    <td className="py-3.5 px-4">
                      {user.firstDepositAt ? (
                        <span className="inline-flex items-center text-emerald-400 text-[11px]">
                          <CheckCircle2 className="w-3 h-3 mr-1" />
                          {new Date(user.firstDepositAt).toLocaleDateString('pt-BR')}
                        </span>
                      ) : (
                        <span className="text-slate-500 text-[11px]">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                        user.depositsCount > 0
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                          : 'bg-slate-800 text-slate-400'
                      }`}>
                        {user.depositsCount} dep.
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold text-white">
                      {formatCurrency(user.totalDeposited)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-emerald-400">
                      +{formatCurrency(user.commissionGenerated)}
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