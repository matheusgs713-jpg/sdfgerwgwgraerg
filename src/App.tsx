import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Shield,
  Sparkles,
  HelpCircle,
  LogOut,
  Plus,
  Wallet,
  ArrowUpRight,
  TrendingUp,
  User,
} from 'lucide-react';
import {
  BoardState,
  GameStatus,
  Player,
  WinInfo,
  SupabaseStatus,
  AuthUser,
  BetConfig,
  GameRoundRecord,
} from './types';
import { checkWin, getAiMoveWithOdds, isBoardFull } from './utils/minimax';
import { sounds } from './utils/sound';
import { GameBoard } from './components/GameBoard';
import { GameControls } from './components/GameControls';
import { HowToPlayModal } from './components/HowToPlayModal';
import { SupabaseModal } from './components/SupabaseModal';
import { AuthModal } from './components/AuthModal';
import { AuthScreen } from './components/AuthScreen';
import { VelhaBetLogo } from './components/VelhaBetLogo';
import { DepositModal } from './components/DepositModal';
import { WithdrawModal } from './components/WithdrawModal';
import { BettingControls } from './components/BettingControls';
import { UserGameHistory } from './components/UserGameHistory';

import { AdminApp } from './components/admin/AdminApp';
import { AdminApi } from './lib/adminApi';
import { InfluencerApp } from './components/influencer/InfluencerApp';
import { placeBetUnified, settleBetUnified, getUserHistoryUnified, fetchLatestUserProfile } from './lib/supabaseClient';

const INITIAL_BOARD: BoardState = Array(9).fill(null);

const checkIsAdminUrl = () => {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  const search = window.location.search.toLowerCase();
  return (
    path.startsWith('/admin') ||
    path.startsWith('/painel') ||
    hash === '#admin' ||
    hash === '#/admin' ||
    hash === '#admin-master' ||
    hash.startsWith('#/admin') ||
    hash.startsWith('#admin') ||
    search.includes('admin') ||
    search.includes('view=admin')
  );
};

const checkIsInfluencerUrl = () => {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  const search = window.location.search.toLowerCase();
  return (
    path.startsWith('/afiliado') ||
    path.startsWith('/influencer') ||
    path.startsWith('/parceiro') ||
    hash === '#afiliado' ||
    hash === '#/afiliado' ||
    hash === '#influencer' ||
    hash.startsWith('#/afiliado') ||
    hash.startsWith('#afiliado') ||
    search.includes('portal=afiliado') ||
    search.includes('view=influencer')
  );
};

export default function App() {
  const [isAdminMode, setIsAdminMode] = useState<boolean>(checkIsAdminUrl);
  const [isInfluencerMode, setIsInfluencerMode] = useState<boolean>(checkIsInfluencerUrl);

  const navigateToAdmin = () => {
    window.location.hash = '#/admin';
    setIsAdminMode(true);
    setIsInfluencerMode(false);
  };

  const navigateToInfluencer = () => {
    window.location.hash = '#/afiliado';
    setIsInfluencerMode(true);
    setIsAdminMode(false);
  };

  const navigateToPlayer = () => {
    window.location.hash = '';
    setIsAdminMode(false);
    setIsInfluencerMode(false);
  };

  // URL parameters listener for affiliates / UTM tracking
  useEffect(() => {
    const handleUrlParams = async () => {
      if (typeof window === 'undefined') return;
      const searchParams = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams(
        window.location.hash.includes('?') ? window.location.hash.split('?')[1] : ''
      );

      const ref =
        searchParams.get('ref') ||
        searchParams.get('r') ||
        searchParams.get('aff') ||
        searchParams.get('afiliado') ||
        searchParams.get('code') ||
        hashParams.get('ref') ||
        hashParams.get('aff') ||
        hashParams.get('afiliado') ||
        hashParams.get('code');

      const utmSource = searchParams.get('utm_source') || hashParams.get('utm_source');
      const utmMedium = searchParams.get('utm_medium') || hashParams.get('utm_medium');
      const utmCampaign = searchParams.get('utm_campaign') || hashParams.get('utm_campaign');
      const utmContent = searchParams.get('utm_content') || hashParams.get('utm_content');

      if (utmSource) localStorage.setItem('utm_source', utmSource);
      if (utmMedium) localStorage.setItem('utm_medium', utmMedium);
      if (utmCampaign) localStorage.setItem('utm_campaign', utmCampaign);
      if (utmContent) localStorage.setItem('utm_content', utmContent);

      if (ref) {
        const cleanRef = ref.trim().toUpperCase();
        localStorage.setItem('affiliate_ref_code', cleanRef);
        sessionStorage.setItem('affiliate_ref_code', cleanRef);
        try {
          await AdminApi.recordAffiliateClick(cleanRef, {
            utmSource: utmSource || undefined,
            utmMedium: utmMedium || undefined,
            utmCampaign: utmCampaign || undefined,
            utmContent: utmContent || undefined,
          });
        } catch (e) {
          console.warn('Erro ao registrar clique de afiliado:', e);
        }
      }
    };

    handleUrlParams();

    const onLocationChange = () => {
      setIsAdminMode(checkIsAdminUrl());
      setIsInfluencerMode(checkIsInfluencerUrl());
      handleUrlParams();
    };

    window.addEventListener('hashchange', onLocationChange);
    window.addEventListener('popstate', onLocationChange);
    return () => {
      window.removeEventListener('hashchange', onLocationChange);
      window.removeEventListener('popstate', onLocationChange);
    };
  }, []);

  // User Auth State
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const saved = localStorage.getItem('velhabet_user_session');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.isLoggedIn && parsed.phone) {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    return null;
  });

  // Betting state
  const [betConfig, setBetConfig] = useState<BetConfig>({
    amount: 10,
    potentialWin: 20.0, // 10 * 2.0x
    multiplier: 2.0,
  });

  // Active round state
  const [currentRoundId, setCurrentRoundId] = useState<string | null>(null);
  const [isStartingRound, setIsStartingRound] = useState<boolean>(false);
  const [inProgress, setInProgress] = useState<boolean>(false);

  // User History
  const [userHistory, setUserHistory] = useState<GameRoundRecord[]>([]);
  const [isHistoryLoading, setIsHistoryLoading] = useState<boolean>(false);

  // Modals state
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'login' | 'register'>('login');
  const [isDepositModalOpen, setIsDepositModalOpen] = useState(false);
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isHowToPlayModalOpen, setIsHowToPlayModalOpen] = useState(false);
  const [isSupabaseModalOpen, setIsSupabaseModalOpen] = useState(false);
  const [supabaseStatus, setSupabaseStatus] = useState<SupabaseStatus | null>(null);

  // Game Configuration State (First move is always random draw)
  const [humanPlayer, setHumanPlayer] = useState<Player>('X');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  // Gameplay State
  const [board, setBoard] = useState<BoardState>(INITIAL_BOARD);
  const [currentTurn, setCurrentTurn] = useState<Player>('X');
  const [gameStatus, setGameStatus] = useState<GameStatus>('in_progress');
  const [winInfo, setWinInfo] = useState<WinInfo | null>(null);
  const [isAiThinking, setIsAiThinking] = useState<boolean>(false);
  const [starterNotification, setStarterNotification] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<{ text: string; type: 'success' | 'win' | 'loss' | 'info' } | null>(null);

  const aiPlayer: Player = humanPlayer === 'X' ? 'O' : 'X';
  const aiTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notifTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Persist user in localStorage
  useEffect(() => {
    if (user) {
      localStorage.setItem('velhabet_user_session', JSON.stringify(user));
    } else {
      localStorage.removeItem('velhabet_user_session');
    }
  }, [user]);

  // Sync sound utility state
  useEffect(() => {
    sounds.enabled = soundEnabled;
  }, [soundEnabled]);

  // Fetch Supabase connection status
  const fetchSupabaseStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/supabase/status');
      const data = await res.json();
      setSupabaseStatus(data);
    } catch {
      setSupabaseStatus({ configured: false, connected: false, message: 'Servidor offline' });
    }
  }, []);

  useEffect(() => {
    fetchSupabaseStatus();
  }, [fetchSupabaseStatus]);

  // Helper to show transient toast message
  const showToast = useCallback((text: string, type: 'success' | 'win' | 'loss' | 'info' = 'info') => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setToastMsg({ text, type });
    toastTimeoutRef.current = setTimeout(() => {
      setToastMsg(null);
    }, 4000);
  }, []);

  // Fetch User Game History
  const fetchUserHistory = useCallback(async () => {
    if (!user?.phone) return;
    setIsHistoryLoading(true);
    try {
      const history = await getUserHistoryUnified(user.phone);
      if (Array.isArray(history)) {
        setUserHistory(history);
      }
    } catch (e) {
      console.warn('Erro ao carregar histórico:', e);
    } finally {
      setIsHistoryLoading(false);
    }
  }, [user?.phone]);

  useEffect(() => {
    if (user?.phone) {
      fetchUserHistory();
    }
  }, [fetchUserHistory, user?.phone]);

  // Live cross-device balance & profile synchronizer
  const refreshLiveUserData = useCallback(async () => {
    if (!user?.phone) return;
    try {
      const latest = await fetchLatestUserProfile(user.phone);
      if (latest && typeof latest.balance === 'number') {
        setUser((prev) => {
          if (!prev) return latest;
          if (prev.balance !== latest.balance || prev.name !== latest.name) {
            return { ...prev, ...latest };
          }
          return prev;
        });
      }
    } catch (e) {
      console.warn('Erro ao sincronizar saldo:', e);
    }
  }, [user?.phone]);

  // Synchronize balance on mount and whenever user switches devices or tabs
  useEffect(() => {
    if (user?.phone) {
      refreshLiveUserData();
    }
  }, [refreshLiveUserData, user?.phone]);

  useEffect(() => {
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible' && user?.phone) {
        refreshLiveUserData();
      }
    };
    window.addEventListener('visibilitychange', onFocusOrVisible);
    window.addEventListener('focus', onFocusOrVisible);
    return () => {
      window.removeEventListener('visibilitychange', onFocusOrVisible);
      window.removeEventListener('focus', onFocusOrVisible);
    };
  }, [refreshLiveUserData, user?.phone]);

  // Clean up timeouts on unmount
  useEffect(() => {
    return () => {
      if (aiTimeoutRef.current) clearTimeout(aiTimeoutRef.current);
      if (notifTimeoutRef.current) clearTimeout(notifTimeoutRef.current);
      if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    };
  }, []);

  // Settlement with Unified Fallback (Memory, Storage, Supabase, API)
  const settleBetOnServer = useCallback(
    async (outcome: 'player' | 'ai' | 'draw', turnsCount: number) => {
      if (!user?.phone || !currentRoundId) return;

      try {
        const res = await settleBetUnified({
          phone: user.phone,
          roundId: currentRoundId,
          outcome,
          amount: betConfig.amount,
          turnsCount,
        });

        if (res.success && typeof res.balance === 'number') {
          setUser((prev) => (prev ? { ...prev, balance: res.balance } : null));

          if (outcome === 'player') {
            sounds.playWin();
            showToast(`🎉 Vitória! Você faturou R$ ${(betConfig.amount * 2.0).toFixed(2)} (2.0x)!`, 'win');
          } else if (outcome === 'draw') {
            sounds.playDraw();
            const drawReturn = (betConfig.amount * 0.9).toFixed(2);
            showToast(`🤝 Empate! R$ ${drawReturn} retornados (90%).`, 'info');
          } else {
            sounds.playLose();
            showToast(`Partida encerrada: Vitória do oponente.`, 'loss');
          }
        }
      } catch (e) {
        console.warn('Erro ao liquidar aposta:', e);
      } finally {
        setInProgress(false);
        fetchUserHistory();
      }
    },
    [betConfig.amount, currentRoundId, fetchUserHistory, showToast, user?.phone]
  );

  // Execute AI move
  const triggerAiTurn = useCallback(
    (currentBoard: BoardState) => {
      setIsAiThinking(true);

      if (aiTimeoutRef.current) clearTimeout(aiTimeoutRef.current);

      aiTimeoutRef.current = setTimeout(() => {
        const aiResult = getAiMoveWithOdds(currentBoard, aiPlayer, humanPlayer, false);
        const moveIndex = aiResult.move;

        if (moveIndex !== null && moveIndex >= 0 && currentBoard[moveIndex] === null) {
          const newBoard = [...currentBoard];
          newBoard[moveIndex] = aiPlayer;
          setBoard(newBoard);
          sounds.playAiMove();

          // Check if AI won
          const winResult = checkWin(newBoard);
          if (winResult && winResult.winner === aiPlayer) {
            setWinInfo(winResult);
            setGameStatus('ai_won');
            settleBetOnServer('ai', newBoard.filter(Boolean).length);
            setIsAiThinking(false);
            return;
          }

          // Check for draw
          if (isBoardFull(newBoard)) {
            setGameStatus('draw');
            settleBetOnServer('draw', 9);
            setIsAiThinking(false);
            return;
          }

          // Next turn is human
          setCurrentTurn(humanPlayer);
        }

        setIsAiThinking(false);
      }, 350);
    },
    [aiPlayer, humanPlayer, settleBetOnServer]
  );

  // Mandatory Bet Flow: Start new round on "JOGAR AGORA" click
  const handleStartRound = async () => {
    if (inProgress || isStartingRound) return;

    if (!user) {
      setIsAuthModalOpen(true);
      return;
    }

    const amount = Number(betConfig.amount);
    if (isNaN(amount) || amount < 1.0) {
      showToast('O valor mínimo da aposta é R$ 1,00.', 'loss');
      return;
    }

    if (user.balance < amount) {
      showToast('Saldo insuficiente. Faça um depósito rápido via Pix!', 'loss');
      setIsDepositModalOpen(true);
      return;
    }

    setIsStartingRound(true);

    try {
      const res = await placeBetUnified(user.phone, amount);

      if (!res.success) {
        showToast(res.error || 'Erro ao registrar aposta.', 'loss');
        if (res.canDeposit) {
          setIsDepositModalOpen(true);
        }
        setIsStartingRound(false);
        return;
      }

      // Aposta confirmada e debitada imediatamente!
      setUser((prev) => (prev ? { ...prev, balance: res.balance } : null));
      setCurrentRoundId(res.roundId);
      setInProgress(true);
      setBoard(INITIAL_BOARD);
      setWinInfo(null);
      setGameStatus('in_progress');
      setIsAiThinking(false);

      const aiSym: Player = humanPlayer === 'X' ? 'O' : 'X';
      
      // Sorteio aleatório 50% / 50% fixo
      const coinFlip = Math.random() < 0.5;
      const starter: Player = coinFlip ? humanPlayer : aiSym;
      
      const msg = coinFlip
        ? `🎲 Sorteio: Você (${humanPlayer}) começa a rodada!`
        : `🎲 Sorteio: Oponente (${aiSym}) começa a rodada!`;
      setStarterNotification(msg);
      if (notifTimeoutRef.current) clearTimeout(notifTimeoutRef.current);
      notifTimeoutRef.current = setTimeout(() => {
        setStarterNotification(null);
      }, 3500);

      setCurrentTurn(starter);

      if (starter === aiSym) {
        triggerAiTurn(INITIAL_BOARD);
      }

      showToast(`Aposta de R$ ${amount.toFixed(2)} confirmada! Boa sorte!`, 'success');
      fetchUserHistory();
    } catch (e) {
      showToast('Erro ao iniciar rodada.', 'loss');
    } finally {
      setIsStartingRound(false);
    }
  };

  // Handle human click
  const handleCellClick = useCallback(
    (index: number) => {
      if (
        !inProgress ||
        board[index] !== null ||
        currentTurn !== humanPlayer ||
        gameStatus !== 'in_progress' ||
        isAiThinking
      ) {
        return;
      }

      const newBoard = [...board];
      newBoard[index] = humanPlayer;
      setBoard(newBoard);
      sounds.playPlayerMove();

      // Check if Human won
      const winResult = checkWin(newBoard);
      if (winResult && winResult.winner === humanPlayer) {
        setWinInfo(winResult);
        setGameStatus('player_won');
        settleBetOnServer('player', newBoard.filter(Boolean).length);
        return;
      }

      // Check if board full
      if (isBoardFull(newBoard)) {
        setGameStatus('draw');
        settleBetOnServer('draw', 9);
        return;
      }

      // Switch to AI turn
      setCurrentTurn(aiPlayer);
      triggerAiTurn(newBoard);
    },
    [aiPlayer, board, currentTurn, gameStatus, humanPlayer, inProgress, isAiThinking, settleBetOnServer, triggerAiTurn]
  );

  // Switch symbol
  const handleToggleSymbol = useCallback(
    (newSym: Player) => {
      if (inProgress) return;
      setHumanPlayer(newSym);
    },
    [inProgress]
  );

  // Format phone for UI
  const formatPhone = (p?: string) => {
    if (!p) return '(11) 98765-4321';
    const digits = p.replace(/\D/g, '');
    if (digits.length === 11) {
      return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
    }
    return p;
  };

  // Keyboard shortcut listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isAuthModalOpen || isDepositModalOpen || isWithdrawModalOpen || isHowToPlayModalOpen || isSupabaseModalOpen) {
        return;
      }

      const key = e.key;
      if (/^[1-9]$/.test(key) && inProgress) {
        const cellIdx = parseInt(key, 10) - 1;
        handleCellClick(cellIdx);
      } else if (key === 'm' || key === 'M') {
        setSoundEnabled((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    handleCellClick,
    inProgress,
    isAuthModalOpen,
    isDepositModalOpen,
    isHowToPlayModalOpen,
    isSupabaseModalOpen,
    isWithdrawModalOpen,
  ]);

  // If URL routes to /afiliado, load Influencer portal
  if (isInfluencerMode) {
    return <InfluencerApp onGoToHome={navigateToPlayer} />;
  }

  // If URL routes to /admin, load Master Admin panel
  if (isAdminMode) {
    return <AdminApp onExitAdmin={navigateToPlayer} />;
  }

  // If not logged in, present registration/login screen
  if (!user || !user.isLoggedIn) {
    return (
      <AuthScreen
        onSuccess={(newUser) => {
          setUser(newUser);
          showToast(`Bem-vindo, ${newUser.username || newUser.name || 'Jogador'}!`, 'success');
        }}
        onOpenAdmin={navigateToAdmin}
        onOpenInfluencer={navigateToInfluencer}
        defaultTab="register"
      />
    );
  }

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-[#0a0c0f] text-neutral-100 flex flex-col justify-between p-3 sm:p-4 select-none font-sans antialiased touch-pan-y">
      {/* Velha Bet Top Navigation Header */}
      <header className="w-full max-w-md mx-auto pt-1 pb-2">
        <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-neutral-800/80">
          {/* Logo */}
          <div className="flex items-center gap-2">
            <VelhaBetLogo size="md" />
          </div>

          {/* User Account / Wallet & Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Saldo Disponível */}
            <button
              id="btn-balance-view"
              type="button"
              onClick={() => setIsDepositModalOpen(true)}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 bg-neutral-900 hover:bg-neutral-800/90 text-emerald-300 rounded-2xl border border-emerald-500/30 text-xs sm:text-sm font-bold font-mono transition cursor-pointer shadow-md"
              title="Saldo Disponível"
            >
              <Wallet className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="whitespace-nowrap">R$ {user.balance.toFixed(2)}</span>
            </button>

            {/* Botão Depositar */}
            <button
              id="btn-quick-deposit"
              type="button"
              onClick={() => setIsDepositModalOpen(true)}
              className="py-1.5 px-3 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 rounded-2xl transition shadow-md shadow-emerald-500/25 cursor-pointer flex items-center gap-1 text-xs font-black tracking-wide whitespace-nowrap active:scale-95"
              title="Depositar via Pix"
            >
              <Plus className="w-3.5 h-3.5 stroke-[3] shrink-0" />
              <span>Depositar</span>
            </button>

            {/* Botão de Perfil (Ícone) com Dropdown de Saque e Sair */}
            <div className="relative">
              <button
                id="btn-profile-menu"
                type="button"
                onClick={() => setIsProfileMenuOpen((prev) => !prev)}
                className={`p-2 rounded-2xl border transition cursor-pointer flex items-center justify-center shadow-md ${
                  isProfileMenuOpen
                    ? 'bg-neutral-800 text-emerald-400 border-emerald-500/50'
                    : 'bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-white border-neutral-800 hover:border-neutral-700'
                }`}
                title="Menu do Perfil"
              >
                <User className="w-4 h-4 shrink-0" />
              </button>

              {/* Dropdown Menu de Perfil */}
              {isProfileMenuOpen && (
                <>
                  {/* Backdrop para fechar ao clicar fora */}
                  <div
                    className="fixed inset-0 z-40 bg-black/20"
                    onClick={() => setIsProfileMenuOpen(false)}
                  />
                  <div className="absolute right-0 top-full mt-2 w-60 bg-neutral-900 border border-neutral-800 rounded-2xl shadow-2xl z-50 p-2 text-sm">
                    {/* Resumo do Jogador */}
                    <div className="px-3 py-2.5 border-b border-neutral-800 mb-1">
                      <div className="flex items-center gap-2.5 mb-1.5">
                        <div className="w-8 h-8 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
                          <User className="w-4 h-4" />
                        </div>
                        <div className="overflow-hidden">
                          <p className="text-xs font-bold text-white truncate">
                            {user.username || user.name || 'Jogador Velha Bet'}
                          </p>
                          <p className="text-[10px] text-neutral-400 font-mono truncate">
                            {user.phone ? formatPhone(user.phone) : `ID: ${user.id.slice(0, 8)}`}
                          </p>
                        </div>
                      </div>
                      <div className="mt-2 bg-neutral-950/70 rounded-xl px-2.5 py-1.5 flex items-center justify-between border border-neutral-800/60">
                        <span className="text-[11px] text-neutral-400">Saldo:</span>
                        <span className="text-xs font-bold font-mono text-emerald-400">R$ {user.balance.toFixed(2)}</span>
                      </div>
                    </div>

                    {/* Ações do Menu */}
                    <div className="space-y-1">
                      {/* Botão Sacar */}
                      <button
                        id="btn-profile-withdraw"
                        type="button"
                        onClick={() => {
                          setIsProfileMenuOpen(false);
                          setIsWithdrawModalOpen(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-neutral-200 hover:text-white hover:bg-neutral-800 rounded-xl transition cursor-pointer text-xs font-semibold"
                      >
                        <ArrowUpRight className="w-4 h-4 text-amber-400 stroke-[2.5]" />
                        <span>Sacar via PIX</span>
                      </button>

                      {/* Botão Sair da Conta */}
                      <button
                        id="btn-profile-logout"
                        type="button"
                        onClick={() => {
                          setIsProfileMenuOpen(false);
                          setUser(null);
                          showToast('Você saiu da sua conta.', 'info');
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-rose-400 hover:text-rose-300 hover:bg-rose-950/30 rounded-xl transition cursor-pointer text-xs font-semibold border-t border-neutral-800/60 mt-1"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Sair da conta</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Status / Toast notifications */}
        <div className="flex flex-wrap items-center justify-center gap-2 min-h-[26px]">
          {toastMsg ? (
            <div
              key={`toast-${toastMsg.text}`}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold shadow-lg border ${
                toastMsg.type === 'win'
                  ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                  : toastMsg.type === 'loss'
                  ? 'bg-rose-500/20 border-rose-500/50 text-rose-300'
                  : toastMsg.type === 'success'
                  ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                  : 'bg-neutral-800 border-neutral-700 text-neutral-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>{toastMsg.text}</span>
            </div>
          ) : starterNotification ? (
            <div
              key={`starter-${starterNotification}`}
              className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-500/20 border border-amber-500/40 rounded-full text-xs font-medium text-amber-300 shadow-lg"
            >
              <span>{starterNotification}</span>
            </div>
          ) : (
            <div
              key="table-active"
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-neutral-900 border border-neutral-800 text-[11px] text-neutral-400"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>Mesa ativa • {user.username || user.name || formatPhone(user.phone)}</span>
            </div>
          )}
        </div>
      </header>

      {/* Main Game & Betting Stage - Centralized for Mobile */}
      <main className="w-full max-w-md mx-auto flex-1 flex flex-col items-center justify-center gap-3 my-auto">
        {/* 3x3 Board */}
        <div className="w-full flex justify-center">
          <GameBoard
            board={board}
            onCellClick={handleCellClick}
            disabled={!inProgress || currentTurn !== humanPlayer || gameStatus !== 'in_progress' || isAiThinking}
            winInfo={winInfo}
            humanPlayer={humanPlayer}
          />
        </div>

        {/* Betting Controls & Play Button */}
        <BettingControls
          betConfig={betConfig}
          onChangeAmount={(newAmt) =>
            setBetConfig({
              amount: newAmt,
              multiplier: 2.0,
              potentialWin: Number((newAmt * 2.0).toFixed(2)),
            })
          }
          userBalance={user?.balance || 0}
          inProgress={inProgress}
          isStartingRound={isStartingRound}
          onStartRound={handleStartRound}
          onOpenDeposit={() => setIsDepositModalOpen(true)}
        />

        {/* Game & Board Configuration (Symbol & Fixed Draw Starter) */}
        <GameControls
          humanPlayer={humanPlayer}
          onToggleSymbol={handleToggleSymbol}
          soundEnabled={soundEnabled}
          onToggleSound={() => setSoundEnabled((prev) => !prev)}
          onOpenHowToPlay={() => setIsHowToPlayModalOpen(true)}
          inProgress={inProgress}
        />

        {/* User Game History Section */}
        <div className="w-full">
          <UserGameHistory
            history={userHistory}
            loading={isHistoryLoading}
            onRefresh={fetchUserHistory}
          />
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full max-w-md mx-auto text-center pt-4 pb-3 text-[11px] text-neutral-400 flex flex-col items-center justify-center gap-1.5 border-t border-neutral-800/80 mt-3">
        <span className="font-semibold text-neutral-400">
          Velha Bet © 2026 • Plataforma de Apostas (+18)
        </span>
        <div className="flex items-center justify-center gap-3">
          <button
            id="footer-how-to-play-btn"
            type="button"
            onClick={() => setIsHowToPlayModalOpen(true)}
            className="text-neutral-400 hover:text-neutral-200 hover:underline transition cursor-pointer"
          >
            Regras do Jogo
          </button>
        </div>
      </footer>

      {/* How to Play / Rules Modal */}
      <HowToPlayModal
        isOpen={isHowToPlayModalOpen}
        onClose={() => setIsHowToPlayModalOpen(false)}
      />

      {/* Auth Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        initialTab={authModalTab}
        onSuccess={(newUser) => {
          setUser(newUser);
          showToast(`Bem-vindo à Velha Bet! Saldo: R$ ${newUser.balance.toFixed(2)}`, 'success');
        }}
      />

      {/* Deposit Modal via Pix */}
      <DepositModal
        isOpen={isDepositModalOpen}
        onClose={() => setIsDepositModalOpen(false)}
        user={user}
        onBalanceUpdated={(newBal) => {
          setUser((prev) => (prev ? { ...prev, balance: newBal } : null));
          showToast(`Depósito confirmado! Saldo atual: R$ ${newBal.toFixed(2)}`, 'success');
        }}
      />

      {/* Withdraw Modal via Pix */}
      <WithdrawModal
        isOpen={isWithdrawModalOpen}
        onClose={() => setIsWithdrawModalOpen(false)}
        user={user}
        onBalanceUpdated={(newBal) => {
          setUser((prev) => (prev ? { ...prev, balance: newBal } : null));
          showToast(`Saque solicitado com sucesso! Saldo atual: R$ ${newBal.toFixed(2)}`, 'success');
        }}
      />

      {/* Supabase Connection Modal */}
      <SupabaseModal
        isOpen={isSupabaseModalOpen}
        onClose={() => setIsSupabaseModalOpen(false)}
        status={supabaseStatus}
        onRefreshStatus={fetchSupabaseStatus}
      />
    </div>
  );
}
