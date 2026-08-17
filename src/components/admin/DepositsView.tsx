import { useState, useEffect } from 'react';
import {
  ArrowDownRight,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RotateCcw,
  RefreshCw,
  ExternalLink,
  Share2,
  DollarSign,
  Loader2,
} from 'lucide-react';
import { AdminApi } from '../../lib/adminApi';
import { DepositRecord } from '../../types/admin';

interface DepositsViewProps {
  initialDepositId?: string;
}

export function DepositsView({ initialDepositId }: DepositsViewProps) {
  const [deposits, setDeposits] = useState<DepositRecord[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('todos');

  const fetchDeposits = async () => {
    setLoading(true);
    try {
      const data = await AdminApi.getDeposits({
        search: search.trim() || undefined,
        status: statusFilter !== 'todos' ? statusFilter : undefined,
      });
      setDeposits(data.deposits);
      setSummary(data.summary);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDeposits();
  }, [search, statusFilter]);

  const handleApprove = async (depositId: string) => {
    if (!confirm('Deseja realmente aprovar manualmente este depósito e creditar o saldo ao jogador?')) return;
    try {
      const updated = await AdminApi.manualApproveDeposit(depositId);
      setDeposits((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      fetchDeposits();
    } catch (err: any) {
      alert(err.message || 'Erro ao aprovar depósito');
    }
  };

  const handleRefund = async (depositId: string) => {
    const reason = prompt('Informe a justificativa do estorno/chargeback:');
    if (!reason) return;
    try {
      const updated = await AdminApi.refundDeposit(depositId, reason);
      setDeposits((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      fetchDeposits();
    } catch (err: any) {
      alert(err.message || 'Erro ao estornar depósito');
    }
  };

  const formatCurrency = (v: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-4 rounded-2xl">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <ArrowDownRight className="w-5 h-5 text-emerald-400" />
            Gestão de Depósitos & Gateway PIX
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Monitoramento de entradas financeiras, conciliação e taxas de gateways
          </p>
        </div>

        <button
          onClick={fetchDeposits}
          className="px-3 py-1.5 bg-slate-950 hover:bg-slate-800 text-slate-300 text-xs font-semibold rounded-xl border border-slate-800 flex items-center gap-2 transition-colors cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-amber-400' : ''}`} />
          Atualizar Lista
        </button>
      </div>

      {/* Top Indicators */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-xl">
          <div className="text-[11px] text-slate-400 uppercase font-semibold">Total Depositado</div>
          <div className="text-lg font-bold text-emerald-400 mt-1">
            {formatCurrency(summary.totalDeposited || 0)}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Valores confirmados</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-xl">
          <div className="text-[11px] text-slate-400 uppercase font-semibold">Depósitos Aprovados</div>
          <div className="text-lg font-bold text-white mt-1">{summary.approvedCount || 0}</div>
          <div className="text-[10px] text-emerald-400 mt-0.5">Liquidados com sucesso</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-xl">
          <div className="text-[11px] text-slate-400 uppercase font-semibold">Ticket Médio</div>
          <div className="text-lg font-bold text-indigo-400 mt-1">
            {formatCurrency(summary.ticketMedio || 0)}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Por transação aprovada</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-xl">
          <div className="text-[11px] text-slate-400 uppercase font-semibold">Depósitos Pendentes</div>
          <div className="text-lg font-bold text-amber-400 mt-1">{summary.pendingCount || 0}</div>
          <div className="text-[10px] text-slate-500 mt-0.5">Aguardando pagamento</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-xl">
          <div className="text-[11px] text-slate-400 uppercase font-semibold">Total Registros</div>
          <div className="text-lg font-bold text-slate-300 mt-1">{summary.totalCount || 0}</div>
          <div className="text-[10px] text-slate-500 mt-0.5">Tentativas registradas</div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por usuário, telefone, ID da transação ou ID no gateway..."
            className="w-full pl-9 pr-4 py-2 bg-slate-900 border border-slate-800 rounded-xl text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-colors"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
        >
          <option value="todos">Todos os Status</option>
          <option value="aprovado">Aprovado</option>
          <option value="pendente">Pendente</option>
          <option value="processando">Processando</option>
          <option value="estornado">Estornado</option>
          <option value="recusado">Recusado</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-semibold uppercase tracking-wider">
                <th className="py-3.5 px-4">ID Transação</th>
                <th className="py-3.5 px-4">Usuário</th>
                <th className="py-3.5 px-4 text-right">Valor Bruto</th>
                <th className="py-3.5 px-4 text-right">Taxa Gateway</th>
                <th className="py-3.5 px-4 text-right">Valor Líquido</th>
                <th className="py-3.5 px-4">Método / Gateway</th>
                <th className="py-3.5 px-4">Divulgador</th>
                <th className="py-3.5 px-4">Data / Hora</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4 text-center">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-emerald-400 mb-2" />
                    Carregando depósitos...
                  </td>
                </tr>
              ) : deposits.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    Nenhum depósito encontrado.
                  </td>
                </tr>
              ) : (
                deposits.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-800/40 transition-colors font-mono">
                    <td className="py-3.5 px-4 font-bold text-white text-[11px]">{d.id}</td>
                    <td className="py-3.5 px-4 font-sans">
                      <div className="font-semibold text-slate-200">{d.userName}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{d.userPhone}</div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-emerald-400">
                      {formatCurrency(d.amount)}
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-400">
                      - {formatCurrency(d.fee)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-white">
                      {formatCurrency(d.netAmount)}
                    </td>
                    <td className="py-3.5 px-4 font-sans">
                      <div className="text-white font-medium">{d.paymentMethod}</div>
                      <div className="text-[10px] text-slate-400 truncate max-w-[120px]" title={d.gatewayTxId}>
                        {d.gatewayName}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-sans">
                      {d.affiliateName ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[10px]">
                          <Share2 className="w-2.5 h-2.5" />
                          {d.affiliateName}
                        </span>
                      ) : (
                        <span className="text-slate-500 text-[11px]">Direto</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-slate-400 text-[11px]">
                      {new Date(d.createdAt).toLocaleDateString('pt-BR')}
                      <div className="text-[10px] text-slate-500">
                        {new Date(d.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center font-sans">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-mono uppercase font-bold border ${
                          d.status === 'aprovado'
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                            : d.status === 'pendente'
                            ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                            : d.status === 'estornado'
                            ? 'bg-purple-500/10 text-purple-400 border-purple-500/20'
                            : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                        }`}
                      >
                        {d.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center font-sans">
                      <div className="flex items-center justify-center gap-1.5">
                        {d.status === 'pendente' && (
                          <button
                            onClick={() => handleApprove(d.id)}
                            title="Aprovar Depósito Manualmente"
                            className="p-1 text-emerald-400 hover:bg-emerald-500/20 rounded-lg transition-colors cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                        )}
                        {d.status === 'aprovado' && (
                          <button
                            onClick={() => handleRefund(d.id)}
                            title="Estornar / Chargeback"
                            className="p-1 text-purple-400 hover:bg-purple-500/20 rounded-lg transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-4 h-4" />
                          </button>
                        )}
                      </div>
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
