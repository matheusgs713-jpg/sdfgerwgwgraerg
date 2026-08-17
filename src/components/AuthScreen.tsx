import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  User,
  Phone,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Check,
} from 'lucide-react';
import { AuthUser } from '../types';
import { VelhaBetLogo } from './VelhaBetLogo';
import { registerAuthUser, loginAuthUser } from '../lib/supabaseClient';

interface AuthScreenProps {
  onSuccess: (user: AuthUser) => void;
  onOpenAdmin?: () => void;
  onOpenInfluencer?: () => void;
  defaultTab?: 'register' | 'login';
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onSuccess,
  onOpenAdmin,
  onOpenInfluencer,
  defaultTab = 'register',
}) => {
  const [tab, setTab] = useState<'register' | 'login'>(defaultTab);

  // Active Affiliate Referral
  const [activeRefCode] = useState<string>(() => {
    try {
      return (
        localStorage.getItem('affiliate_ref_code') ||
        sessionStorage.getItem('affiliate_ref_code') ||
        ''
      );
    } catch {
      return '';
    }
  });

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

  const handleSwitchTab = (newTab: 'register' | 'login') => {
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
        setErrorMsg('Por favor, informe um nome de usuário válido (mínimo 2 caracteres).');
        return;
      }
      if (digitsOnly.length < 10) {
        setErrorMsg('Digite um número de telefone celular válido com DDD (ex: (11) 98765-4321).');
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
        setErrorMsg('Você precisa confirmar que tem mais de 18 anos.');
        return;
      }
    } else {
      if (!phone.trim()) {
        setErrorMsg('Informe seu telefone ou nome de usuário.');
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

      setSuccessMsg(result.message || 'Acesso liberado!');
      setTimeout(() => {
        onSuccess(result.user);
        setLoading(false);
      }, 400);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Ocorreu um erro ao processar. Tente novamente.';
      setErrorMsg(msg);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-[#07090c] text-neutral-100 flex flex-col justify-between px-3.5 py-4 sm:p-6 md:p-8 font-sans selection:bg-emerald-500 selection:text-neutral-950 touch-pan-y">
      {/* Top Header matching original UI layout */}
      <header className="w-full max-w-md mx-auto flex items-center justify-between pt-1 pb-3">
        {/* Left: Exact VELHA BET logo matching user image */}
        <VelhaBetLogo size="md" />

        {/* Right: Plataforma Segura (+18) */}
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-neutral-900/90 border border-neutral-800 text-[11px] text-neutral-300">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <div className="flex flex-col sm:flex-row items-start sm:items-center sm:gap-1 text-[11px] leading-tight">
            <span>Plataforma Segura</span>
            <span className="text-neutral-400">(+18)</span>
          </div>
        </div>
      </header>

      {/* Main Form Container */}
      <main className="w-full max-w-md mx-auto my-auto py-2">
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="w-full bg-[#111418]/95 border border-neutral-800/90 rounded-3xl p-5 sm:p-6 shadow-2xl backdrop-blur-xl relative overflow-hidden"
        >
          {/* Heading - Clean: Just 'Crie sua Conta na Velha Bet' */}
          <div className="text-center mb-5">
            <h1 className="text-2xl sm:text-[26px] font-black text-white tracking-tight">
              {tab === 'register' ? 'Crie sua Conta na Velha Bet' : 'Acesse sua Conta'}
            </h1>
          </div>

          {/* Tabs: Cadastro vs Entrar (Login) */}
          <div className="flex items-center p-1 bg-neutral-950 rounded-2xl border border-neutral-800/90 mb-5">
            <button
              id="auth-screen-tab-register"
              type="button"
              onClick={() => handleSwitchTab('register')}
              className={`flex-1 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all duration-200 flex items-center justify-center cursor-pointer ${
                tab === 'register'
                  ? 'bg-emerald-400 text-neutral-950 shadow-lg shadow-emerald-400/30'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              Cadastro
            </button>
            <button
              id="auth-screen-tab-login"
              type="button"
              onClick={() => handleSwitchTab('login')}
              className={`flex-1 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all duration-200 cursor-pointer ${
                tab === 'login'
                  ? 'bg-emerald-400 text-neutral-950 shadow-lg shadow-emerald-400/30'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              Entrar (Login)
            </button>
          </div>

          {/* Feedback Alerts */}
          {errorMsg && (
            <div className="mb-4 p-3.5 bg-rose-500/10 border border-rose-500/30 rounded-2xl flex flex-col gap-2 text-xs text-rose-300 animate-fade-in">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span className="leading-snug">{errorMsg}</span>
              </div>
              {tab === 'login' && (errorMsg.includes('Nenhuma conta') || errorMsg.includes('não encontrada') || errorMsg.includes('Criar Conta') || errorMsg.includes('cadastro')) && (
                <button
                  type="button"
                  onClick={() => handleSwitchTab('register')}
                  className="self-start mt-0.5 px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold rounded-xl text-[11px] transition shadow-md cursor-pointer"
                >
                  Cadastrar agora ➔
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
            <div className="mb-4 p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-center gap-2.5 text-xs text-emerald-300 font-semibold animate-fade-in">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{successMsg} Entrando no jogo...</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {/* 1. Nome de Usuário (Cadastro) */}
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
                    id="auth-input-username"
                    type="text"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      setErrorMsg(null);
                    }}
                    placeholder="Ex: joaovictor ou SeuNome"
                    maxLength={30}
                    required
                    className="w-full pl-10 pr-4 py-3 bg-neutral-950 border border-neutral-800 rounded-2xl text-neutral-100 placeholder-neutral-500 text-sm font-medium focus:outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400 transition"
                  />
                </div>
              </div>
            )}

            {/* 2. Telefone (ou Usuário no Login) */}
            <div>
              <label className="block text-xs font-semibold text-neutral-300 mb-1.5 text-left">
                {tab === 'register' ? 'Número de Telefone' : 'Telefone ou Nome de Usuário'}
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
                  id="auth-input-phone"
                  type={tab === 'register' ? 'tel' : 'text'}
                  value={phone}
                  onChange={handlePhoneChange}
                  placeholder={tab === 'register' ? '(11) 98765-4321' : 'Telefone ou Nome de Usuário'}
                  maxLength={tab === 'register' ? 15 : 35}
                  required
                  className="w-full pl-10 pr-4 py-3 bg-neutral-950 border border-neutral-800 rounded-2xl text-neutral-100 placeholder-neutral-500 text-sm font-medium focus:outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400 transition"
                />
              </div>
            </div>

            {/* 3. Senha */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-neutral-300">
                  Senha
                </label>
                {tab === 'login' && (
                  <button
                    type="button"
                    onClick={() => alert('Em caso de perda de senha, realize um novo cadastro com seu número.')}
                    className="text-[11px] text-neutral-400 hover:text-emerald-400 transition cursor-pointer"
                  >
                    Esqueceu a senha?
                  </button>
                )}
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-400">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  id="auth-input-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setErrorMsg(null);
                  }}
                  placeholder="Digite sua senha"
                  required
                  className="w-full pl-10 pr-11 py-3 bg-neutral-950 border border-neutral-800 rounded-2xl text-neutral-100 placeholder-neutral-500 text-sm font-medium focus:outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400 transition"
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

            {/* 4. Confirmar Senha (Apenas no Cadastro) */}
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
                    id="auth-input-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setErrorMsg(null);
                    }}
                    placeholder="Confirme sua senha"
                    required
                    className="w-full pl-10 pr-11 py-3 bg-neutral-950 border border-neutral-800 rounded-2xl text-neutral-100 placeholder-neutral-500 text-sm font-medium focus:outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400 transition"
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
                  <p className="text-[11px] text-rose-400 mt-1 text-left">As senhas não coincidem</p>
                )}
                {confirmPassword && password === confirmPassword && (
                  <p className="text-[11px] text-emerald-400 mt-1 flex items-center gap-1">
                    <Check className="w-3 h-3" /> Senhas conferem
                  </p>
                )}
              </div>
            )}

            {/* 5. 18+ Checkbox (Apenas no Cadastro) */}
            {tab === 'register' && (
              <div className="flex items-start gap-2.5 pt-1">
                <input
                  id="terms-screen-check"
                  type="checkbox"
                  checked={acceptTerms}
                  onChange={(e) => setAcceptTerms(e.target.checked)}
                  className="mt-0.5 rounded bg-neutral-950 border-neutral-700 text-emerald-500 focus:ring-emerald-500 cursor-pointer"
                />
                <label htmlFor="terms-screen-check" className="text-[11px] text-neutral-400 leading-tight cursor-pointer text-left">
                  Confirmo que tenho mais de 18 anos e aceito os Termos e Políticas de Jogo Responsável da Velha Bet.
                </label>
              </div>
            )}

            {/* Submit Button */}
            <button
              id="btn-auth-submit-screen"
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3.5 px-5 bg-emerald-400 hover:bg-emerald-300 text-neutral-950 font-black text-sm sm:text-base rounded-2xl transition-all shadow-lg shadow-emerald-400/25 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-neutral-950 border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <span>
                    {tab === 'register' ? 'CADASTRAR E ENTRAR' : 'ENTRAR NA VELHA BET'}
                  </span>
                  <ArrowRight className="w-4 h-4 stroke-[3]" />
                </>
              )}
            </button>
          </form>

          {/* Switch Tab Footer */}
          <div className="mt-5 pt-4 border-t border-neutral-800 text-center text-xs text-neutral-400">
            {tab === 'register' ? (
              <div>
                Já possui uma conta criada?{' '}
                <button
                  id="link-switch-login"
                  type="button"
                  onClick={() => handleSwitchTab('login')}
                  className="text-emerald-400 hover:underline font-bold cursor-pointer ml-1"
                >
                  Clique aqui para Entrar
                </button>
              </div>
            ) : (
              <div>
                Ainda não tem conta na Velha Bet?{' '}
                <button
                  id="link-switch-register"
                  type="button"
                  onClick={() => handleSwitchTab('register')}
                  className="text-emerald-400 hover:underline font-bold cursor-pointer ml-1"
                >
                  Criar conta
                </button>
              </div>
            )}
          </div>
        </motion.div>
      </main>

      {/* Footer */}
      <footer className="w-full max-w-md mx-auto text-center py-3 text-[11px] text-neutral-500 space-y-1">
        <p>Velha Bet © 2026 • Plataforma de Entretenimento e Apostas • Jogue com Responsabilidade (+18)</p>
      </footer>
    </div>
  );
};

