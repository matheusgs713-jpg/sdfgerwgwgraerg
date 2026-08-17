import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  User,
  Phone,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Grid3X3,
  ArrowRight,
  Check,
} from 'lucide-react';
import { AuthUser } from '../types';
import { VelhaBetLogo } from './VelhaBetLogo';
import { registerAuthUser, loginAuthUser } from '../lib/supabaseClient';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: AuthUser) => void;
  initialTab?: 'login' | 'register';
}

export const AuthModal = ({
  isOpen,
  onClose,
  onSuccess,
  initialTab = 'login',
}: AuthModalProps) => {
  const [tab, setTab] = useState<'login' | 'register'>(initialTab);

  // Form states
  const [username, setUsername] = useState(() => {
    try {
      return localStorage.getItem('velhabet_last_username') || '';
    } catch {
      return '';
    }
  });
  const [phone, setPhone] = useState(() => {
    try {
      return localStorage.getItem('velhabet_last_phone') || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(true);

  // Status feedback
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Auto-format phone input: (XX) XXXXX-XXXX
  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (tab === 'login' && /[a-zA-Z]/.test(val)) {
      setPhone(val);
      setErrorMsg(null);
      return;
    }
    const raw = val.replace(/\D/g, '').slice(0, 11);
    let formatted = raw;
    if (raw.length > 2 && raw.length <= 7) {
      formatted = `(${raw.slice(0, 2)}) ${raw.slice(2)}`;
    } else if (raw.length > 7) {
      formatted = `(${raw.slice(0, 2)}) ${raw.slice(2, 7)}-${raw.slice(7)}`;
    } else {
      formatted = raw;
    }
    setPhone(formatted);
    setErrorMsg(null);
    try {
      localStorage.setItem('velhabet_last_phone', formatted);
    } catch {
      // ignore
    }
  };

  const handleSwitchTab = (newTab: 'login' | 'register') => {
    setTab(newTab);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanUsername = username.trim();
    const digitsOnly = phone.replace(/\D/g, '');

    if (tab === 'register') {
      if (!cleanUsername || cleanUsername.length < 2) {
        setErrorMsg('Informe um nome de usuário válido (mínimo 2 caracteres).');
        return;
      }
      if (digitsOnly.length < 10) {
        setErrorMsg('Digite um número de telefone válido com DDD (ex: (11) 98765-4321).');
        return;
      }
      if (password.length < 4) {
        setErrorMsg('A senha precisa ter no mínimo 4 caracteres.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('As senhas digitadas não coincidem. Verifique e tente novamente.');
        return;
      }
      if (!acceptTerms) {
        setErrorMsg('Você precisa ter mais de 18 anos para se cadastrar na Velha Bet.');
        return;
      }
    } else {
      if (!phone.trim()) {
        setErrorMsg('Informe seu telefone ou usuário.');
        return;
      }
      if (password.length < 4) {
        setErrorMsg('A senha precisa ter no mínimo 4 caracteres.');
        return;
      }
    }

    setLoading(true);

    try {
      try {
        if (cleanUsername) localStorage.setItem('velhabet_last_username', cleanUsername);
        if (phone) localStorage.setItem('velhabet_last_phone', phone);
      } catch {
        // ignore
      }

      let result;
      if (tab === 'register') {
        result = await registerAuthUser(digitsOnly, password, cleanUsername);
      } else {
        result = await loginAuthUser(phone.trim(), password);
      }

      setSuccessMsg(result.message || 'Sucesso!');
      setTimeout(() => {
        onSuccess(result.user);
        onClose();
        setLoading(false);
      }, 400);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Ocorreu um erro. Tente novamente.';
      setErrorMsg(msg);
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md overflow-y-auto">
          <motion.div
            initial={{ scale: 0.94, opacity: 0, y: 15 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.94, opacity: 0, y: 15 }}
            className="relative w-full max-w-md bg-neutral-900 border border-neutral-800/90 rounded-3xl p-5 sm:p-7 shadow-2xl text-neutral-100 my-auto"
          >
            {/* Close Button */}
            <button
              id="btn-close-auth-modal"
              onClick={onClose}
              className="absolute top-4 right-4 p-2 text-neutral-400 hover:text-white rounded-xl bg-neutral-800/80 hover:bg-neutral-700 transition cursor-pointer"
              aria-label="Fechar"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Brand Header */}
            <div className="text-center mb-6">
              <div className="flex items-center justify-center mb-3">
                <VelhaBetLogo size="lg" />
              </div>

              <h2 className="text-xl font-bold text-white tracking-tight">
                {tab === 'register' ? 'Crie sua Conta na Velha Bet' : 'Entrar na Velha Bet'}
              </h2>
            </div>

            {/* Tabs: Entrar / Cadastrar */}
            <div className="flex items-center p-1 bg-neutral-950 rounded-2xl border border-neutral-800 mb-5">
              <button
                id="tab-login"
                type="button"
                onClick={() => handleSwitchTab('login')}
                className={`flex-1 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all duration-200 cursor-pointer ${
                  tab === 'login'
                    ? 'bg-emerald-500 text-neutral-950 shadow-lg shadow-emerald-500/30'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                Entrar (Login)
              </button>
              <button
                id="tab-register"
                type="button"
                onClick={() => handleSwitchTab('register')}
                className={`flex-1 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all duration-200 cursor-pointer ${
                  tab === 'register'
                    ? 'bg-emerald-500 text-neutral-950 shadow-lg shadow-emerald-500/30'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                Cadastrar
              </button>
            </div>

            {/* Error / Success feedback */}
            {errorMsg && (
              <div className="mb-4 p-3.5 bg-rose-500/10 border border-rose-500/30 rounded-2xl flex flex-col gap-2 text-xs text-rose-300">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span className="leading-snug">{errorMsg}</span>
                </div>
                {tab === 'login' && (errorMsg.includes('Nenhuma conta') || errorMsg.includes('não encontrada') || errorMsg.includes('Criar Conta')) && (
                  <button
                    type="button"
                    onClick={() => handleSwitchTab('register')}
                    className="self-start mt-0.5 px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold rounded-xl text-[11px] transition shadow-md cursor-pointer"
                  >
                    Cadastrar {phone || 'este número'} agora ➔
                  </button>
                )}
                {tab === 'register' && (errorMsg.includes('já está cadastrado') || errorMsg.includes('Faça login')) && (
                  <button
                    type="button"
                    onClick={() => handleSwitchTab('login')}
                    className="self-start mt-0.5 px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold rounded-xl text-[11px] transition shadow-md cursor-pointer"
                  >
                    Entrar na conta com {phone || 'este número'} ➔
                  </button>
                )}
              </div>
            )}

            {successMsg && (
              <div className="mb-4 p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-center gap-2.5 text-xs text-emerald-300 font-medium">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* Auth Form */}
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {/* 1. Username Input (Register) */}
              {tab === 'register' && (
                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1.5 text-left">
                    Nome de Usuário
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-400">
                      <User className="w-4 h-4" />
                    </div>
                    <input
                      id="modal-auth-input-username"
                      type="text"
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        setErrorMsg(null);
                      }}
                      placeholder="Ex: joaovictor ou SeuNome"
                      maxLength={30}
                      required
                      className="w-full pl-10 pr-4 py-3 bg-neutral-950 border border-neutral-800 rounded-2xl text-neutral-100 placeholder-neutral-500 text-sm font-medium focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition shadow-inner"
                    />
                  </div>
                </div>
              )}

              {/* 2. Phone Input */}
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1.5 text-left">
                  {tab === 'register' ? 'Número de Telefone (Celular)' : 'Telefone ou Nome de Usuário'}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-400">
                    {tab === 'register' || !/[a-zA-Z]/.test(phone) ? (
                      <Phone className="w-4 h-4" />
                    ) : (
                      <User className="w-4 h-4" />
                    )}
                  </div>
                  <input
                    id="modal-auth-input-phone"
                    type={tab === 'register' ? 'tel' : 'text'}
                    value={phone}
                    onChange={handlePhoneChange}
                    placeholder={tab === 'register' ? '(11) 98765-4321' : 'Telefone ou Nome de Usuário'}
                    maxLength={tab === 'register' ? 15 : 35}
                    required
                    className="w-full pl-10 pr-4 py-3 bg-neutral-950 border border-neutral-800 rounded-2xl text-neutral-100 placeholder-neutral-500 text-sm font-medium focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition shadow-inner"
                  />
                </div>
              </div>

              {/* Password Input */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-neutral-300">
                    Senha
                  </label>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    id="modal-auth-input-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setErrorMsg(null);
                    }}
                    placeholder="Digite sua senha"
                    required
                    className="w-full pl-10 pr-11 py-3 bg-neutral-950 border border-neutral-800 rounded-2xl text-neutral-100 placeholder-neutral-500 text-sm font-medium focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition shadow-inner"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-neutral-400 hover:text-neutral-200 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Confirm Password (Register only) */}
              {tab === 'register' && (
                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1.5 text-left">
                    Confirmar Senha
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-400">
                      <Lock className="w-4 h-4" />
                    </div>
                    <input
                      id="modal-auth-input-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        setErrorMsg(null);
                      }}
                      placeholder="Repita sua senha"
                      required
                      className="w-full pl-10 pr-11 py-3 bg-neutral-950 border border-neutral-800 rounded-2xl text-neutral-100 placeholder-neutral-500 text-sm font-medium focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition shadow-inner"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-neutral-400 hover:text-neutral-200 cursor-pointer"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {confirmPassword && password !== confirmPassword && (
                    <p className="text-[11px] text-rose-400 mt-1">As senhas não coincidem</p>
                  )}
                  {confirmPassword && password === confirmPassword && (
                    <p className="text-[11px] text-emerald-400 mt-1 flex items-center gap-1">
                      <Check className="w-3 h-3" /> Senhas conferem
                    </p>
                  )}
                </div>
              )}

              {/* 18+ Checkbox (Register Only) */}
              {tab === 'register' && (
                <div className="flex items-start gap-2.5 pt-1">
                  <input
                    id="terms-check"
                    type="checkbox"
                    checked={acceptTerms}
                    onChange={(e) => setAcceptTerms(e.target.checked)}
                    className="mt-0.5 rounded bg-neutral-950 border-neutral-700 text-emerald-500 focus:ring-emerald-500 cursor-pointer"
                  />
                  <label htmlFor="terms-check" className="text-[11px] text-neutral-400 leading-tight cursor-pointer text-left">
                    Tenho mais de 18 anos e concordo com os Termos e Políticas de Jogo Responsável da Velha Bet.
                  </label>
                </div>
              )}

              {/* Submit Button */}
              <button
                id="btn-submit-auth"
                type="submit"
                disabled={loading}
                className="w-full mt-3 py-3.5 px-4 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-neutral-950 font-bold text-sm rounded-2xl transition shadow-lg shadow-emerald-500/25 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-neutral-950 border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <span>{tab === 'login' ? 'ENTRAR NA VELHA BET' : 'CADASTRAR E ENTRAR'}</span>
                    <ArrowRight className="w-4 h-4 stroke-[3]" />
                  </>
                )}
              </button>
            </form>

            {/* Footer switcher */}
            <div className="mt-5 pt-4 border-t border-neutral-800 text-center text-xs text-neutral-400">
              {tab === 'login' ? (
                <div>
                  Ainda não tem conta na Velha Bet?{' '}
                  <button
                    id="switch-to-register"
                    type="button"
                    onClick={() => handleSwitchTab('register')}
                    className="text-emerald-400 hover:underline font-semibold cursor-pointer ml-1"
                  >
                    Criar uma nova conta
                  </button>
                </div>
              ) : (
                <div>
                  Já possui uma conta?{' '}
                  <button
                    id="switch-to-login"
                    type="button"
                    onClick={() => handleSwitchTab('login')}
                    className="text-emerald-400 hover:underline font-semibold cursor-pointer ml-1"
                  >
                    Clique para entrar
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
