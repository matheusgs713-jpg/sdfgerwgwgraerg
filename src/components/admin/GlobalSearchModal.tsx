import { useState, useEffect, useRef } from 'react';
import { Search, User, ArrowDownRight, ArrowUpRight, Share2, X, Loader2 } from 'lucide-react';
import { AdminApi } from '../../lib/adminApi';
import { PlatformUser, DepositRecord, WithdrawalRecord, Affiliate } from '../../types/admin';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateTab: (tabId: string, extraData?: any) => void;
}

export function GlobalSearchModal({ isOpen, onClose, onNavigateTab }: GlobalSearchModalProps) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<{
    users: PlatformUser[];
    deposits: DepositRecord[];
    withdrawals: WithdrawalRecord[];
    affiliates: Affiliate[];
  }>({ users: [], deposits: [], withdrawals: [], affiliates: [] });

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
      setResults({ users: [], deposits: [], withdrawals: [], affiliates: [] });
    }
  }, [isOpen]);

  useEffect(() => {
    if (!query || query.trim().length < 2) {
      setResults({ users: [], deposits: [], withdrawals: [], affiliates: [] });
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await AdminApi.globalSearch(query);
        setResults(data);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [query]);

  if (!isOpen) return null;

  const hasResults =
    results.users.length > 0 ||
    results.deposits.length > 0 ||
    results.withdrawals.length > 0 ||
    results.affiliates.length > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 px-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
      <div
        className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Input Header */}
        <div className="flex items-center px-4 py-3.5 border-b border-slate-800">
          <Search className="w-5 h-5 text-slate-400 mr-3 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Pesquisar por nome de usuário, telefone, ID de transação, chave PIX, divulgador..."
            className="w-full bg-transparent text-slate-100 placeholder-slate-400 text-sm focus:outline-none"
          />
          {loading && <Loader2 className="w-4 h-4 text-amber-400 animate-spin mr-2" />}
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-200 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Results Container */}
        <div className="max-h-[60vh] overflow-y-auto p-4 space-y-5">
          {query.trim().length < 2 && (
            <div className="py-8 text-center text-xs text-slate-400">
              Digite pelo menos 2 caracteres para buscar em todo o sistema.
            </div>
          )}

          {!loading && query.trim().length >= 2 && !hasResults && (
            <div className="py-8 text-center text-sm text-slate-400">
              Nenhum registro encontrado para "<span className="text-slate-200">{query}</span>"
            </div>
          )}

          {/* Users */}
          {results.users.length > 0 && (
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-indigo-400" />
                Usuários ({results.users.length})
              </div>
              <div className="space-y-1">
                {results.users.map((u) => (
                  <button
                    key={u.id}
                    onClick={() => {
                      onNavigateTab('usuarios', { userId: u.id });
                      onClose();
                    }}
                    className="w-full text-left p-2.5 rounded-xl hover:bg-slate-800/80 transition-colors flex items-center justify-between border border-transparent hover:border-slate-700/60"
                  >
                    <div>
                      <div className="text-sm font-medium text-white">{u.name}</div>
                      <div className="text-xs text-slate-400 font-mono">
                        {u.phone} • Saldo: R$ {u.balance.toFixed(2)}
                      </div>
                    </div>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 font-mono border border-indigo-500/20">
                      {u.status}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Affiliates */}
          {results.affiliates.length > 0 && (
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                <Share2 className="w-3.5 h-3.5 text-amber-400" />
                Divulgadores ({results.affiliates.length})
              </div>
              <div className="space-y-1">
                {results.affiliates.map((a) => (
                  <button
                    key={a.id}
                    onClick={() => {
                      onNavigateTab('divulgadores', { affiliateId: a.id });
                      onClose();
                    }}
                    className="w-full text-left p-2.5 rounded-xl hover:bg-slate-800/80 transition-colors flex items-center justify-between border border-transparent hover:border-slate-700/60"
                  >
                    <div>
                      <div className="text-sm font-medium text-white">{a.name}</div>
                      <div className="text-xs text-amber-400 font-mono">
                        Link: /cadastro?ref={a.refCode} • Indicados: {a.totalRegisters}
                      </div>
                    </div>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 font-mono border border-amber-500/20">
                      {a.commissionModel} ({a.commissionRate}%)
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Deposits */}
          {results.deposits.length > 0 && (
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                <ArrowDownRight className="w-3.5 h-3.5 text-emerald-400" />
                Depósitos ({results.deposits.length})
              </div>
              <div className="space-y-1">
                {results.deposits.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => {
                      onNavigateTab('depositos', { depositId: d.id });
                      onClose();
                    }}
                    className="w-full text-left p-2.5 rounded-xl hover:bg-slate-800/80 transition-colors flex items-center justify-between border border-transparent hover:border-slate-700/60"
                  >
                    <div>
                      <div className="text-sm font-medium text-white">
                        R$ {d.amount.toFixed(2)} • {d.userName}
                      </div>
                      <div className="text-xs text-slate-400 font-mono">
                        Tx: {d.gatewayTxId} • {new Date(d.createdAt).toLocaleDateString('pt-BR')}
                      </div>
                    </div>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 font-mono border border-emerald-500/20">
                      {d.status}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Withdrawals */}
          {results.withdrawals.length > 0 && (
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                <ArrowUpRight className="w-3.5 h-3.5 text-rose-400" />
                Saques ({results.withdrawals.length})
              </div>
              <div className="space-y-1">
                {results.withdrawals.map((w) => (
                  <button
                    key={w.id}
                    onClick={() => {
                      onNavigateTab('saques', { withdrawalId: w.id });
                      onClose();
                    }}
                    className="w-full text-left p-2.5 rounded-xl hover:bg-slate-800/80 transition-colors flex items-center justify-between border border-transparent hover:border-slate-700/60"
                  >
                    <div>
                      <div className="text-sm font-medium text-white">
                        R$ {w.amount.toFixed(2)} • {w.userName}
                      </div>
                      <div className="text-xs text-slate-400 font-mono">
                        PIX: {w.pixKey} ({w.pixType})
                      </div>
                    </div>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-400 font-mono border border-rose-500/20">
                      {w.status}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="px-4 py-2 bg-slate-950/60 border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
          <span>Dica: Clique no item para abrir a tela correspondente.</span>
          <span className="font-mono">ESC para fechar</span>
        </div>
      </div>
    </div>
  );
}
