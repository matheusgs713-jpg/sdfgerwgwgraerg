import { useState, useEffect } from 'react';
import {
  Users,
  UserCheck,
  Globe,
  UserPlus,
  Calendar,
  ArrowDownRight,
  ArrowUpRight,
  Clock,
  CheckCircle2,
  XCircle,
  TrendingUp,
  DollarSign,
  Activity,
  Layers,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { AdminApi } from '../../lib/adminApi';
import { DashboardMetrics, DatePeriodFilter } from '../../types/admin';

const COLORS = ['#f59e0b', '#10b981', '#6366f1', '#ec4899', '#3b82f6', '#8b5cf6'];

export function DashboardView() {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [period, setPeriod] = useState<DatePeriodFilter>('7dias');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchMetrics = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await AdminApi.getDashboardMetrics(period);
      setMetrics(data);
    } catch (err: any) {
      setError(err.message || 'Falha ao carregar métricas');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMetrics();
  }, [period]);

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Period Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-4 rounded-2xl">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            Visão Geral da Operação
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Dados consolidados em tempo real do banco de dados e APIs
          </p>
        </div>

        {/* Period Pills */}
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
          {(
            [
              { id: 'hoje', label: 'Hoje' },
              { id: 'ontem', label: 'Ontem' },
              { id: '7dias', label: '7 Dias' },
              { id: '30dias', label: '30 Dias' },
              { id: 'este_mes', label: 'Este Mês' },
              { id: 'mes_anterior', label: 'Mês Anterior' },
            ] as { id: DatePeriodFilter; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setPeriod(tab.id)}
              className={`px-3 py-1 text-xs font-medium rounded-lg transition-all cursor-pointer ${
                period === tab.id
                  ? 'bg-amber-500 text-slate-950 font-bold shadow-md shadow-amber-500/20'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              {tab.label}
            </button>
          ))}
          <button
            onClick={fetchMetrics}
            title="Atualizar dados"
            className="p-1.5 text-slate-400 hover:text-amber-400 rounded-lg hover:bg-slate-800 transition-colors ml-1 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-amber-400' : ''}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-300 text-sm">
          {error}
        </div>
      )}

      {/* Primary Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-4 gap-4">
        {/* Total Deposited */}
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl shadow-sm hover:border-slate-700 transition-all">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span className="font-semibold uppercase tracking-wider">Total Depositado</span>
            <div className="p-2 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/20">
              <ArrowDownRight className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            {formatCurrency(metrics?.totalDeposited || 0)}
          </div>
          <div className="text-xs text-emerald-400 mt-1.5 flex items-center gap-1">
            <span>Hoje: {formatCurrency(metrics?.depositsToday || 0)}</span>
          </div>
        </div>

        {/* Total Withdrawn */}
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl shadow-sm hover:border-slate-700 transition-all">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span className="font-semibold uppercase tracking-wider">Total Sacado (Pago)</span>
            <div className="p-2 bg-rose-500/10 text-rose-400 rounded-xl border border-rose-500/20">
              <ArrowUpRight className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            {formatCurrency(metrics?.totalWithdrawn || 0)}
          </div>
          <div className="text-xs text-slate-400 mt-1.5 flex items-center gap-1 font-mono">
            <span>Aprovados: {formatCurrency(metrics?.approvedWithdrawalsAmount || 0)}</span>
          </div>
        </div>

        {/* Pending Withdrawals Queue */}
        <div className="bg-slate-900 border border-amber-500/30 bg-gradient-to-b from-amber-500/5 to-transparent p-4 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span className="font-semibold uppercase tracking-wider text-amber-400">Saques Pendentes</span>
            <div className="p-2 bg-amber-500/10 text-amber-400 rounded-xl border border-amber-500/30">
              <Clock className="w-4 h-4 animate-pulse" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-amber-400 tracking-tight">
            {metrics?.pendingWithdrawalsCount || 0} solicitações
          </div>
          <div className="text-xs text-amber-300/80 mt-1.5 font-mono">
            Valor: {formatCurrency(metrics?.pendingWithdrawalsAmount || 0)}
          </div>
        </div>

        {/* GGR / Revenue */}
        <div className="bg-slate-900 border border-indigo-500/30 bg-gradient-to-b from-indigo-500/5 to-transparent p-4 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span className="font-semibold uppercase tracking-wider text-indigo-400">Receita GGR Estimada</span>
            <div className="p-2 bg-indigo-500/10 text-indigo-400 rounded-xl border border-indigo-500/30">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            {formatCurrency(metrics?.ggrRevenue || 0)}
          </div>
          <div className="text-xs text-indigo-300/80 mt-1.5 font-mono">
            Volume Movimentado: {formatCurrency(metrics?.totalMovedVolume || 0)}
          </div>
        </div>
      </div>

      {/* Secondary User Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-xl">
          <div className="text-[11px] text-slate-400 uppercase font-semibold">Total Usuários</div>
          <div className="text-lg font-bold text-white mt-1">{metrics?.totalUsers || 0}</div>
          <div className="text-[11px] text-emerald-400 mt-0.5">+{metrics?.newUsersToday || 0} novos hoje</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-xl">
          <div className="text-[11px] text-slate-400 uppercase font-semibold">Usuários Ativos</div>
          <div className="text-lg font-bold text-emerald-400 mt-1">{metrics?.activeUsers || 0}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Contas operando</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-xl">
          <div className="text-[11px] text-slate-400 uppercase font-semibold">Usuários Online</div>
          <div className="text-lg font-bold text-cyan-400 mt-1 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
            {metrics?.onlineUsers || 0}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Em tempo real</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-xl">
          <div className="text-[11px] text-slate-400 uppercase font-semibold">Novos (7 Dias)</div>
          <div className="text-lg font-bold text-indigo-400 mt-1">{metrics?.newUsers7Days || 0}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Cadastros validados</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-xl">
          <div className="text-[11px] text-slate-400 uppercase font-semibold">Saques Recusados</div>
          <div className="text-lg font-bold text-rose-400 mt-1">{metrics?.rejectedWithdrawalsCount || 0}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Bloqueios de fraude</div>
        </div>
      </div>

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Deposits vs Withdrawals Chart */}
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-white">Fluxo Financeiro: Depósitos x Saques</h2>
              <p className="text-xs text-slate-400">Comparativo diário de entradas e saídas</p>
            </div>
            <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-mono">
              R$ Líquido
            </span>
          </div>

          <div className="h-64 w-full min-h-[256px]">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={220}>
              <AreaChart data={metrics?.chartDepositsVsWithdrawals || []}>
                <defs>
                  <linearGradient id="colorDep" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="colorWd" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#f43f5e" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="date" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} tickFormatter={(v) => `R$${v}`} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px' }}
                  formatter={(val: any) => [`R$ ${Number(val).toFixed(2)}`, '']}
                />
                <Legend verticalAlign="top" height={36} />
                <Area type="monotone" dataKey="deposits" name="Depósitos (R$)" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#colorDep)" />
                <Area type="monotone" dataKey="withdrawals" name="Saques (R$)" stroke="#f43f5e" strokeWidth={2} fillOpacity={1} fill="url(#colorWd)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Betting Volume & Profit */}
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-white">Volume Apostado e Margem Operacional</h2>
              <p className="text-xs text-slate-400">Total apostado vs Retenção líquida da plataforma</p>
            </div>
            <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 font-mono border border-amber-500/20">
              Casa Invencível
            </span>
          </div>

          <div className="h-64 w-full min-h-[256px]">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={220}>
              <BarChart data={metrics?.chartBettingVolumeByDay || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="date" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} tickFormatter={(v) => `R$${v}`} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px' }}
                  formatter={(val: any) => [`R$ ${Number(val).toFixed(2)}`, '']}
                />
                <Legend verticalAlign="top" height={36} />
                <Bar dataKey="volume" name="Volume Apostado (R$)" fill="#6366f1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="houseProfit" name="Margem Retida (R$)" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Secondary Charts: User Growth & Traffic Origin */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* User Acquisition by Day */}
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-white">Novos Cadastros Diários</h2>
              <p className="text-xs text-slate-400">Taxa de crescimento da base de jogadores</p>
            </div>
          </div>

          <div className="h-56 w-full min-h-[224px]">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={200}>
              <AreaChart data={metrics?.chartNewUsersByDay || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="date" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px' }}
                  formatter={(val: any) => [`${val} novos usuários`, '']}
                />
                <Area type="monotone" dataKey="users" name="Novos Usuários" stroke="#3b82f6" strokeWidth={2.5} fill="#3b82f6" fillOpacity={0.15} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Origin / UTM / Affiliates Distribution */}
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-bold text-white mb-1">Origem dos Usuários</h2>
            <p className="text-xs text-slate-400 mb-4">Canais e divulgadores que mais geram depósitos</p>

            <div className="h-44 w-full min-h-[176px]">
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={150}>
                <PieChart>
                  <Pie
                    data={metrics?.chartUsersByOrigin || []}
                    dataKey="usersCount"
                    nameKey="source"
                    cx="50%"
                    cy="50%"
                    outerRadius={65}
                    innerRadius={35}
                    paddingAngle={4}
                  >
                    {(metrics?.chartUsersByOrigin || []).map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px' }}
                    formatter={(val: any, name: any, item: any) => [
                      `${val} usuários (${formatCurrency(item.payload.depositsAmount || 0)} em depósitos)`,
                      name,
                    ]}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Legend list */}
          <div className="space-y-1.5 mt-2 max-h-28 overflow-y-auto pr-1">
            {(metrics?.chartUsersByOrigin || []).map((item, idx) => (
              <div key={item.source} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-slate-300 truncate max-w-[160px]">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                  {item.source}
                </span>
                <span className="font-mono text-slate-400">{item.usersCount} users</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
