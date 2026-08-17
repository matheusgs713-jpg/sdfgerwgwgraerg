import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Database, CheckCircle2, AlertCircle, Copy, Check, RefreshCw, ExternalLink, ShieldCheck, ListOrdered, Key, Globe, Save } from 'lucide-react';
import { SupabaseMatchRecord, SupabaseStatus } from '../types';
import { saveCustomSupabaseConfig, getClientSupabase } from '../lib/supabaseClient';

interface SupabaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  status: SupabaseStatus | null;
  onRefreshStatus: () => void;
}

export const SupabaseModal = ({
  isOpen,
  onClose,
  status,
  onRefreshStatus,
}: SupabaseModalProps) => {
  const [matches, setMatches] = useState<SupabaseMatchRecord[]>([]);
  const [loadingMatches, setLoadingMatches] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [activeTab, setActiveTab] = useState<'status' | 'matches' | 'schema' | 'config'>('status');

  // Custom client credentials state
  const [customUrl, setCustomUrl] = useState(() => localStorage.getItem('velha_custom_supabase_url') || '');
  const [customKey, setCustomKey] = useState(() => localStorage.getItem('velha_custom_supabase_key') || '');
  const [savedSuccess, setSavedSuccess] = useState(false);

  const handleSaveCredentials = () => {
    if (!customUrl.trim() || !customKey.trim()) return;
    saveCustomSupabaseConfig(customUrl.trim(), customKey.trim());
    setSavedSuccess(true);
    setTimeout(() => {
      setSavedSuccess(false);
      onRefreshStatus();
    }, 1500);
  };

  const sqlSchema = `-- Execute no SQL Editor do seu Dashboard Supabase (https://supabase.com/dashboard)

-- 1. Tabela de Usuários e Contas (Salva Telefone, Senha e Saldo)
CREATE TABLE IF NOT EXISTS public.velha_users (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at TIMESTAMPTZ DEFAULT now(),
  phone TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT DEFAULT 'Apostador Velha Bet',
  balance NUMERIC(10, 2) DEFAULT 50.00,
  bonus NUMERIC(10, 2) DEFAULT 50.00
);

-- 2. Tabela de Partidas e Apostas
CREATE TABLE IF NOT EXISTS public.tictactoe_matches (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at TIMESTAMPTZ DEFAULT now(),
  winner TEXT NOT NULL,
  human_symbol TEXT NOT NULL DEFAULT 'X',
  starter TEXT NOT NULL DEFAULT 'random',
  turns_count INT DEFAULT 0,
  user_phone TEXT,
  bet_amount NUMERIC(10, 2) DEFAULT 0,
  payout NUMERIC(10, 2) DEFAULT 0
);

-- Habilitar RLS e permitir operações
ALTER TABLE public.velha_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tictactoe_matches ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir tudo usuarios" ON public.velha_users;
DROP POLICY IF EXISTS "Permitir tudo partidas" ON public.tictactoe_matches;

CREATE POLICY "Permitir tudo usuarios" ON public.velha_users FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Permitir tudo partidas" ON public.tictactoe_matches FOR ALL USING (true) WITH CHECK (true);`;

  const fetchMatches = async () => {
    if (!status?.configured) return;
    setLoadingMatches(true);
    try {
      const res = await fetch('/api/supabase/matches');
      const data = await res.json();
      if (data.matches) {
        setMatches(data.matches);
      }
    } catch {
      // ignore
    } finally {
      setLoadingMatches(false);
    }
  };

  useEffect(() => {
    if (isOpen && activeTab === 'matches') {
      fetchMatches();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, activeTab]);

  const handleCopySql = () => {
    navigator.clipboard.writeText(sqlSchema);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2500);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm">
          <motion.div
            initial={{ scale: 0.95, opacity: 0, y: 10 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 10 }}
            className="relative w-full max-w-lg bg-neutral-900 border border-neutral-800 rounded-3xl p-5 sm:p-6 shadow-2xl max-h-[90vh] flex flex-col"
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-neutral-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-emerald-400">
                  <Database className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-neutral-100 flex items-center gap-2">
                    <span>Integração Supabase</span>
                    {status?.configured ? (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                        Configurado
                      </span>
                    ) : (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">
                        Pendente
                      </span>
                    )}
                  </h3>
                  <p className="text-xs text-neutral-400">Banco de dados PostgreSQL e histórico de partidas</p>
                </div>
              </div>

              <button
                id="close-supabase-modal"
                onClick={onClose}
                className="p-2 text-neutral-400 hover:text-white rounded-xl bg-neutral-800/80 hover:bg-neutral-700 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Navigation Tabs */}
            <div className="flex items-center gap-1.5 p-1 bg-neutral-950/60 rounded-xl border border-neutral-800/80 my-3.5 text-xs">
              <button
                onClick={() => setActiveTab('status')}
                className={`flex-1 py-1.5 px-2.5 rounded-lg font-medium transition cursor-pointer ${
                  activeTab === 'status'
                    ? 'bg-neutral-800 text-neutral-100 shadow-sm'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                Status & Guia
              </button>
              <button
                onClick={() => setActiveTab('config')}
                className={`flex-1 py-1.5 px-2.5 rounded-lg font-medium transition cursor-pointer ${
                  activeTab === 'config'
                    ? 'bg-neutral-800 text-neutral-100 shadow-sm'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                Chaves & Netlify
              </button>
              <button
                onClick={() => setActiveTab('matches')}
                className={`flex-1 py-1.5 px-2.5 rounded-lg font-medium transition cursor-pointer ${
                  activeTab === 'matches'
                    ? 'bg-neutral-800 text-neutral-100 shadow-sm'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                Partidas
              </button>
              <button
                onClick={() => setActiveTab('schema')}
                className={`flex-1 py-1.5 px-2.5 rounded-lg font-medium transition cursor-pointer ${
                  activeTab === 'schema'
                    ? 'bg-neutral-800 text-neutral-100 shadow-sm'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                SQL Schema
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto space-y-3.5 pr-1 text-sm text-neutral-300">
              {activeTab === 'status' && (
                <div className="space-y-3">
                  {/* Connection Card */}
                  <div
                    className={`p-3.5 rounded-2xl border ${
                      status?.configured
                        ? 'bg-emerald-950/20 border-emerald-500/40 text-emerald-200'
                        : 'bg-amber-950/20 border-amber-500/40 text-amber-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 font-semibold">
                        {status?.configured ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <AlertCircle className="w-4 h-4 text-amber-400" />
                        )}
                        <span>{status?.configured ? 'Conexão Ativa' : 'Aguardando Credenciais'}</span>
                      </div>
                      <button
                        onClick={onRefreshStatus}
                        className="text-xs flex items-center gap-1 opacity-80 hover:opacity-100 hover:underline cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Verificar</span>
                      </button>
                    </div>
                    <p className="text-xs mt-1.5 text-neutral-300 leading-relaxed">
                      {status?.message || 'Verificando conexão com o Supabase...'}
                    </p>
                    {status?.projectId && (
                      <p className="text-[11px] mt-1 text-emerald-400 font-mono">
                        Projeto ID: {status.projectId}
                      </p>
                    )}
                  </div>

                  {/* Step-by-step Guide */}
                  <div className="p-3.5 bg-neutral-800/50 rounded-2xl border border-neutral-800 space-y-2.5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-300 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                      Sincronização entre Todos os Celulares
                    </h4>
                    <p className="text-xs text-neutral-400 leading-relaxed">
                      Para que qualquer pessoa consiga criar uma conta em um celular e entrar em outro celular (como no seu Netlify), o site precisa das credenciais do Supabase configuradas.
                    </p>
                  </div>
                </div>
              )}

              {activeTab === 'config' && (
                <div className="space-y-3.5">
                  {/* Direct Credentials Form */}
                  <div className="p-3.5 bg-neutral-900/90 rounded-2xl border border-neutral-800 space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                      <Key className="w-3.5 h-3.5" />
                      Inserir Chaves do Supabase
                    </h4>
                    
                    <div className="space-y-2.5">
                      <div>
                        <label className="block text-[11px] font-medium text-neutral-400 mb-1">
                          Project URL (SUPABASE_URL / VITE_SUPABASE_URL)
                        </label>
                        <input
                          type="text"
                          value={customUrl}
                          onChange={(e) => setCustomUrl(e.target.value)}
                          placeholder="https://abcdefghijklm.supabase.co"
                          className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-neutral-100 placeholder-neutral-600 focus:outline-none focus:border-emerald-500 font-mono"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-neutral-400 mb-1">
                          Anon Public Key (SUPABASE_ANON_KEY / VITE_SUPABASE_ANON_KEY)
                        </label>
                        <textarea
                          rows={2}
                          value={customKey}
                          onChange={(e) => setCustomKey(e.target.value)}
                          placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                          className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-neutral-100 placeholder-neutral-600 focus:outline-none focus:border-emerald-500 font-mono resize-none"
                        />
                      </div>

                      <button
                        onClick={handleSaveCredentials}
                        className="w-full py-2 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        {savedSuccess ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-neutral-950" />
                            <span>Chaves Salvas e Conectadas!</span>
                          </>
                        ) : (
                          <>
                            <Save className="w-3.5 h-3.5" />
                            <span>Salvar Chaves e Ativar Supabase</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Netlify Guide */}
                  <div className="p-3.5 bg-neutral-800/40 rounded-2xl border border-neutral-800 space-y-2">
                    <h4 className="text-xs font-bold text-neutral-300 flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-cyan-400" />
                      Como Configurar no Netlify (Para Todos os Celulares)
                    </h4>
                    <ol className="text-xs text-neutral-400 space-y-1.5 list-decimal list-inside leading-relaxed">
                      <li>Acesse seu painel no <strong>Netlify</strong> e abra o site <strong>estejogo1</strong>.</li>
                      <li>Vá em <strong>Site configuration &gt; Environment variables</strong>.</li>
                      <li>Clique em <strong>Add a variable</strong> e adicione:
                        <div className="mt-1 p-2 bg-black/60 rounded-xl font-mono text-[10px] text-emerald-300 border border-neutral-800 space-y-1">
                          <div>VITE_SUPABASE_URL = sua URL do Supabase</div>
                          <div>VITE_SUPABASE_ANON_KEY = sua chave anon do Supabase</div>
                        </div>
                      </li>
                      <li>Vá em <strong>Deploys &gt; Trigger deploy &gt; Clear cache and deploy site</strong>.</li>
                    </ol>
                  </div>
                </div>
              )}

              {activeTab === 'matches' && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-neutral-400">
                    <span className="flex items-center gap-1">
                      <ListOrdered className="w-3.5 h-3.5 text-emerald-400" />
                      Últimas partidas salvas no Supabase
                    </span>
                    <button
                      onClick={fetchMatches}
                      disabled={loadingMatches}
                      className="text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${loadingMatches ? 'animate-spin' : ''}`} />
                      <span>Atualizar</span>
                    </button>
                  </div>

                  {matches.length === 0 ? (
                    <div className="p-6 text-center bg-neutral-800/40 rounded-2xl border border-neutral-800 text-xs text-neutral-400">
                      {status?.configured
                        ? 'Nenhuma partida registrada ainda. Jogue uma rodada para salvar automaticamente!'
                        : 'Configure suas chaves do Supabase para começar a sincronizar as partidas em tempo real.'}
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-[250px] overflow-y-auto">
                      {matches.map((m, idx) => (
                        <div
                          key={m.id || idx}
                          className="flex items-center justify-between p-2.5 bg-neutral-800/60 rounded-xl border border-neutral-800 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-2 h-2 rounded-full ${
                                m.winner === 'ai'
                                  ? 'bg-rose-500'
                                  : m.winner === 'player'
                                  ? 'bg-blue-500'
                                  : 'bg-amber-500'
                              }`}
                            />
                            <span className="font-semibold text-neutral-200">
                              {m.winner === 'ai' ? 'Vitória da Casa' : m.winner === 'player' ? 'Vitória do Jogador' : 'Empate'}
                            </span>
                            <span className="text-neutral-500 text-[11px]">({m.turns_count} lances)</span>
                          </div>
                          <span className="text-[10px] text-neutral-400">
                            {m.created_at ? new Date(m.created_at).toLocaleTimeString() : 'Agora'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'schema' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-neutral-400">
                    <span>Script SQL para criar a tabela no Supabase</span>
                    <button
                      onClick={handleCopySql}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-medium transition cursor-pointer"
                    >
                      {copiedSql ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedSql ? 'Copiado!' : 'Copiar SQL'}</span>
                    </button>
                  </div>
                  <pre className="p-3 bg-black/70 rounded-2xl border border-neutral-800 text-[11px] font-mono text-emerald-300 overflow-x-auto leading-relaxed">
                    {sqlSchema}
                  </pre>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="pt-3 mt-3 border-t border-neutral-800 flex justify-end">
              <button
                onClick={onClose}
                className="px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-medium rounded-xl transition cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
