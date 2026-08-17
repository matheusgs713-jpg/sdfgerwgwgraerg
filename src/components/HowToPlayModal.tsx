import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, ShieldCheck, HelpCircle, Trophy, RefreshCcw, DollarSign, AlertTriangle } from 'lucide-react';

interface HowToPlayModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({ isOpen, onClose }) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <motion.div
            initial={{ scale: 0.95, opacity: 0, y: 12 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 12 }}
            className="relative w-full max-w-lg bg-neutral-900 border border-neutral-800 rounded-3xl p-5 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto text-neutral-200"
          >
            {/* Close Button */}
            <button
              id="close-how-to-play-modal"
              onClick={onClose}
              className="absolute top-5 right-5 p-2 text-neutral-400 hover:text-white rounded-xl bg-neutral-800/80 hover:bg-neutral-700 transition cursor-pointer"
              aria-label="Fechar"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Header */}
            <div className="flex items-center gap-3 mb-5">
              <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-emerald-400">
                <HelpCircle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-neutral-100">Como Jogar • Regras e Premiação</h3>
                <p className="text-xs text-neutral-400">Guia de funcionamento, limites e tabela de retornos</p>
              </div>
            </div>

            {/* Content Cards */}
            <div className="space-y-3.5 text-sm text-neutral-300">
              {/* Passo 1 */}
              <div className="p-3.5 bg-neutral-950/70 rounded-2xl border border-neutral-800">
                <div className="flex items-center gap-2 text-emerald-400 font-semibold mb-1 text-xs sm:text-sm">
                  <DollarSign className="w-4 h-4" />
                  <span>1. Como Iniciar uma Rodada</span>
                </div>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  Defina o <strong>Valor da Aposta</strong> no painel de controle utilizando os botões rápidos (R$ 1, R$ 5, R$ 10, R$ 20, R$ 50, R$ 100) ou digite manualmente. Em seguida, clique no botão principal <strong>"JOGAR AGORA"</strong>. O valor é debitado com segurança após a confirmação no servidor e a partida é liberada.
                </p>
              </div>

              {/* Tabela de Pagamentos */}
              <div className="p-3.5 bg-neutral-950/70 rounded-2xl border border-neutral-800">
                <div className="flex items-center gap-2 text-amber-400 font-semibold mb-2 text-xs sm:text-sm">
                  <Trophy className="w-4 h-4" />
                  <span>2. Tabela de Pagamentos e Retornos</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="p-2 rounded-xl bg-neutral-900 border border-emerald-500/30">
                    <span className="text-[10px] text-emerald-400 uppercase font-bold block">Vitória</span>
                    <span className="text-sm font-black text-white font-mono">2.00x</span>
                    <span className="text-[10px] text-neutral-400 block mt-0.5">3 em linha</span>
                  </div>
                  <div className="p-2 rounded-xl bg-neutral-900 border border-amber-500/30">
                    <span className="text-[10px] text-amber-400 uppercase font-bold block">Empate</span>
                    <span className="text-sm font-black text-white font-mono">0.90x</span>
                    <span className="text-[10px] text-neutral-400 block mt-0.5">Retorna 90%</span>
                  </div>
                  <div className="p-2 rounded-xl bg-neutral-900 border border-rose-500/30">
                    <span className="text-[10px] text-rose-400 uppercase font-bold block">Derrota</span>
                    <span className="text-sm font-black text-white font-mono">0.00x</span>
                    <span className="text-[10px] text-neutral-400 block mt-0.5">Sem retorno</span>
                  </div>
                </div>
              </div>

              {/* Limites de Apostas */}
              <div className="p-3.5 bg-neutral-950/70 rounded-2xl border border-neutral-800">
                <div className="flex items-center gap-2 text-blue-400 font-semibold mb-1 text-xs sm:text-sm">
                  <ShieldCheck className="w-4 h-4" />
                  <span>3. Limites da Plataforma</span>
                </div>
                <ul className="text-xs text-neutral-400 space-y-1 list-disc list-inside">
                  <li><strong>Aposta Mínima:</strong> R$ 1,00 por rodada.</li>
                  <li><strong>Aposta Máxima:</strong> R$ 500,00 por rodada.</li>
                  <li><strong>Depósito Mínimo:</strong> R$ 10,00 via PIX Instantâneo.</li>
                  <li><strong>Saque Mínimo:</strong> R$ 20,00 com processamento rápido.</li>
                </ul>
              </div>

              {/* Integridade & Segurança */}
              <div className="p-3.5 bg-neutral-950/70 rounded-2xl border border-neutral-800">
                <div className="flex items-center gap-2 text-neutral-300 font-semibold mb-1 text-xs sm:text-sm">
                  <RefreshCcw className="w-4 h-4 text-emerald-400" />
                  <span>4. Integridade e Auditoria das Rodadas</span>
                </div>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  Todas as rodadas possuem um identificador único registrado nos servidores centrais. O saldo é atualizado automaticamente ao término de cada jogada de forma auditada e transparente.
                </p>
              </div>

              {/* Jogo Responsável */}
              <div className="p-3 bg-neutral-900/90 rounded-2xl border border-neutral-800 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <p className="text-[11px] text-neutral-400 leading-tight">
                  Jogue com responsabilidade. Esta plataforma destina-se exclusivamente a maiores de 18 anos. Aposte apenas valores que não comprometam seu orçamento pessoal.
                </p>
              </div>
            </div>

            {/* Confirm button */}
            <button
              id="btn-understand-rules"
              onClick={onClose}
              className="mt-5 w-full py-3 px-4 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold text-sm rounded-2xl transition shadow-lg shadow-emerald-500/20 cursor-pointer"
            >
              Entendi as Regras
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
