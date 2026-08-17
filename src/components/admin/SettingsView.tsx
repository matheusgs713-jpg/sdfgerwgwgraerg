import React, { useState, useEffect, type FormEvent } from 'react';
import {
  Sliders,
  ShieldAlert,
  DollarSign,
  Percent,
  Lock,
  Save,
  CheckCircle2,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { AdminApi } from '../../lib/adminApi';
import { PlatformSettings } from '../../types/admin';

export function SettingsView() {
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const data = await AdminApi.getSettings();
      setSettings(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setSuccess(false);

    try {
      const updated = await AdminApi.updateSettings(settings);
      setSettings(updated);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err: any) {
      alert(err.message || 'Erro ao salvar configurações');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !settings) {
    return (
      <div className="py-12 text-center text-slate-400">
        <Loader2 className="w-6 h-6 animate-spin mx-auto text-amber-400 mb-2" />
        Carregando configurações da plataforma...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-4 rounded-2xl">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Sliders className="w-5 h-5 text-amber-400" />
            Configurações Gerais & Parâmetros Globais
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Definição de regras de depósito, saques, rollover, bônus e percentuais de afiliados
          </p>
        </div>

        {success && (
          <div className="flex items-center gap-1.5 px-3 py-1 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-xl text-xs font-semibold animate-in fade-in">
            <CheckCircle2 className="w-4 h-4" />
            Parâmetros atualizados e salvos com sucesso!
          </div>
        )}
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Deposits & Withdrawals Card */}
          <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl space-y-4">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-emerald-400" />
              Limites Financeiros (Depósitos & Saques)
            </h2>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Depósito Mínimo (R$)</label>
                <input
                  type="number"
                  step="1"
                  required
                  value={settings.minDeposit}
                  onChange={(e) => setSettings({ ...settings, minDeposit: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Depósito Máximo (R$)</label>
                <input
                  type="number"
                  step="1"
                  required
                  value={settings.maxDeposit}
                  onChange={(e) => setSettings({ ...settings, maxDeposit: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Saque Mínimo (R$)</label>
                <input
                  type="number"
                  step="1"
                  required
                  value={settings.minWithdrawal}
                  onChange={(e) => setSettings({ ...settings, minWithdrawal: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono focus:outline-none focus:border-rose-500"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Saque Máximo Diário (R$)</label>
                <input
                  type="number"
                  step="1"
                  required
                  value={settings.maxWithdrawal}
                  onChange={(e) => setSettings({ ...settings, maxWithdrawal: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono focus:outline-none focus:border-rose-500"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-800 text-xs">
              <label className="block text-slate-300 font-semibold mb-1">Taxa de Saque (%)</label>
              <input
                type="number"
                step="0.1"
                required
                value={settings.withdrawalFeePercent}
                onChange={(e) => setSettings({ ...settings, withdrawalFeePercent: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          {/* Affiliates & Bonuses Card */}
          <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl space-y-4">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Percent className="w-4 h-4 text-amber-400" />
              Comissões de Divulgadores & Bônus
            </h2>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  RevShare Padrão para Novos Divulgadores (%)
                </label>
                <input
                  type="number"
                  step="1"
                  required
                  value={settings.defaultAffiliateRevShare}
                  onChange={(e) => setSettings({ ...settings, defaultAffiliateRevShare: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono focus:outline-none focus:border-amber-500"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Percentual aplicado automaticamente ao criar novos links de afiliados.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-800">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Bônus Boas-Vindas (%)</label>
                  <input
                    type="number"
                    step="1"
                    required
                    value={settings.bonusFirstDepositPercent}
                    onChange={(e) => setSettings({ ...settings, bonusFirstDepositPercent: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Multiplicador de Rollover</label>
                  <input
                    type="number"
                    step="0.5"
                    required
                    value={settings.rolloverMultiplier}
                    onChange={(e) => setSettings({ ...settings, rolloverMultiplier: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* PayScript Gateway Integration Status & Webhook Configuration */}
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Lock className="w-4 h-4 text-emerald-400" />
              Gateway Oficial de Pagamentos (PayScript PIX API v2)
            </h2>
            <span className="px-2.5 py-0.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold rounded-full flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
              Ativo & Integrado
            </span>
          </div>

          <p className="text-xs text-slate-400">
            As credenciais oficiais conectam a geração de cobranças PIX, verificação de transações e recebimento de webhooks instantâneos da PayScript.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-1.5">
              <span className="text-slate-400 font-semibold block">Endpoint do Webhook (URL de Notificação)</span>
              <div className="flex items-center justify-between bg-slate-900 px-3 py-2 rounded-lg border border-slate-800 font-mono text-[11px] text-emerald-300 select-all">
                <span>{typeof window !== 'undefined' ? `${window.location.origin}/api/webhooks/payscript` : 'https://velhabet.com/api/webhooks/payscript'}</span>
              </div>
              <p className="text-[10px] text-slate-500">
                Copie e cole este endereço no campo de Webhook no Painel da sua PayScript.
              </p>
            </div>

            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-1.5">
              <span className="text-slate-400 font-semibold block">Configurações de Ambiente (Segurança de Chaves)</span>
              <div className="space-y-1 font-mono text-[11px] text-slate-300">
                <div className="flex justify-between py-0.5 border-b border-slate-800/60">
                  <span className="text-slate-500">PAYSCRIPT_CLIENT_ID:</span>
                  <span className="text-amber-300">Configurado via .env / Secret</span>
                </div>
                <div className="flex justify-between py-0.5 border-b border-slate-800/60">
                  <span className="text-slate-500">PAYSCRIPT_CLIENT_SECRET:</span>
                  <span className="text-amber-300">Protegido no Servidor</span>
                </div>
                <div className="flex justify-between py-0.5">
                  <span className="text-slate-500">PAYSCRIPT_WEBHOOK_SECRET:</span>
                  <span className="text-emerald-400">Validação HMAC-SHA256 Ativa</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Save Footer */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold rounded-xl shadow-lg shadow-amber-500/20 flex items-center gap-2 transition-all cursor-pointer"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Salvar e Aplicar Parâmetros
          </button>
        </div>
      </form>
    </div>
  );
}
