import { motion, AnimatePresence } from 'motion/react';
import { X, Cpu, Dices, TrendingUp, Zap, ShieldCheck, Skull } from 'lucide-react';

interface AlgorithmModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AlgorithmModal = ({ isOpen, onClose }: AlgorithmModalProps) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <motion.div
            initial={{ scale: 0.95, opacity: 0, y: 10 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 10 }}
            className="relative w-full max-w-lg bg-neutral-900 border border-neutral-800 rounded-3xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            {/* Close Button */}
            <button
              id="close-algorithm-modal"
              onClick={onClose}
              className="absolute top-5 right-5 p-2 text-neutral-400 hover:text-white rounded-xl bg-neutral-800/80 hover:bg-neutral-700 transition"
              aria-label="Fechar"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Header */}
            <div className="flex items-center gap-3 mb-5">
              <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-2xl text-rose-400">
                <Skull className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-neutral-100">Modo 100% Invencível (A Casa Sempre Ganha)</h3>
                <p className="text-xs text-neutral-400">Perfeição matemática absoluta com Minimax e Armadilhas</p>
              </div>
            </div>

            {/* Content */}
            <div className="space-y-3.5 text-sm text-neutral-300">
              <div className="p-3.5 bg-neutral-800/50 rounded-2xl border border-neutral-800">
                <div className="flex items-center gap-2 text-rose-400 font-semibold mb-1">
                  <Cpu className="w-4 h-4" />
                  <span>100% Precisão Matemática (Minimax)</span>
                </div>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  A Casa avalia a árvore completa de 255.168 estados possíveis do Jogo da Velha em tempo real. Cada jogada da IA é matematicamente ótima, impossibilitando qualquer derrota.
                </p>
              </div>

              <div className="p-3.5 bg-neutral-800/50 rounded-2xl border border-neutral-800">
                <div className="flex items-center gap-2 text-amber-400 font-semibold mb-1">
                  <Zap className="w-4 h-4" />
                  <span>Armadilhas de Ataque (Bifurcações / Forks)</span>
                </div>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  A IA não apenas defende: ela constrói ativamente ataques duplos (onde cria 2 linhas de 3 ao mesmo tempo). Como você só pode defender uma casa por turno, a vitória da Casa é garantida na jogada seguinte.
                </p>
              </div>

              <div className="p-3.5 bg-neutral-800/50 rounded-2xl border border-neutral-800">
                <div className="flex items-center gap-2 text-rose-400 font-semibold mb-1">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Punição Imediata de Erros</span>
                </div>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  Se você cometer o menor erro tático ou não ocupar a casa exata necessária para bloquear uma armadilha, a Casa finaliza o jogo imediatamente.
                </p>
              </div>

              <div className="p-3.5 bg-neutral-800/50 rounded-2xl border border-neutral-800">
                <div className="flex items-center gap-2 text-emerald-400 font-semibold mb-1">
                  <Dices className="w-4 h-4" />
                  <span>Início Sorteado (50/50) ou Personalizado</span>
                </div>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  Você pode escolher quem começa ou deixar na sorte. Mesmo começando primeiro, a Casa fecha todas as rotas e busca a vitória ou empate técnico perfeito.
                </p>
              </div>
            </div>

            <button
              id="confirm-modal-read"
              onClick={onClose}
              className="mt-5 w-full py-2.5 px-4 bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-500 hover:to-rose-600 text-white font-medium text-sm rounded-xl transition shadow-lg shadow-rose-900/30 cursor-pointer"
            >
              Desafiar a Casa 100% Imbatível
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
