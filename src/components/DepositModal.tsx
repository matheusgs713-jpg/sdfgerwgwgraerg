import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, QrCode, Copy, Check, ShieldCheck, ArrowRight, Zap, CheckCircle2, Clock, RefreshCw } from 'lucide-react';
import QRCode from 'qrcode';
import { AuthUser } from '../types';
import { recordRealDeposit, getClientSupabase, fetchLatestUserProfile } from '../lib/supabaseClient';

const PAYSCRIPT_CLIENT_ID = 'beleensee_1170487165';
const PAYSCRIPT_CLIENT_SECRET = '3a8d7ff1616f50f8143bdaba92d99b80c00de41ad6e6e8764b925a65a548bac5';
const PAYSCRIPT_BASE_URL = 'https://payscript.com.br/v2';

function generateFallbackPixEMV(amount: number, txId: string, name = 'VELHA BET'): string {
  const formattedAmt = amount.toFixed(2);
  const amtLen = String(formattedAmt.length).padStart(2, '0');
  const cleanTx = txId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 25);
  const txLen = String(cleanTx.length).padStart(2, '0');
  return `00020126580014br.gov.bcb.pix0136velhabet-oficial-pix-pagamentos52040000530398654${amtLen}${formattedAmt}5802BR5917${name.slice(0, 17).padEnd(17, ' ')}6009SAO PAULO62${String(4 + cleanTx.length).padStart(2, '0')}05${txLen}${cleanTx}6304E8A2`;
}

interface DepositModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: AuthUser | null;
  onBalanceUpdated: (newBalance: number) => void;
}

// Helper function to generate a mathematically valid Brazilian CPF for default payload
function generateValidCPF(): string {
  const rnd = (n: number) => Math.floor(Math.random() * n);
  const n = Array.from({ length: 9 }, () => rnd(10));
  
  let d1 = n.reduce((total, num, i) => total + num * (10 - i), 0);
  d1 = 11 - (d1 % 11);
  if (d1 >= 10) d1 = 0;
  
  let d2 = [...n, d1].reduce((total, num, i) => total + num * (11 - i), 0);
  d2 = 11 - (d2 % 11);
  if (d2 >= 10) d2 = 0;
  
  return [...n, d1, d2].join('');
}

function isValidCPF(cpf: string): boolean {
  const clean = cpf.replace(/\D/g, '');
  if (clean.length !== 11 || !!clean.match(/(\d)\1{10}/)) return false;
  let sum = 0;
  for (let i = 1; i <= 9; i++) sum += parseInt(clean.substring(i - 1, i)) * (11 - i);
  let rest = (sum * 10) % 11;
  if (rest === 10 || rest === 11) rest = 0;
  if (rest !== parseInt(clean.substring(9, 10))) return false;
  sum = 0;
  for (let i = 1; i <= 10; i++) sum += parseInt(clean.substring(i - 1, i)) * (12 - i);
  rest = (sum * 10) % 11;
  if (rest === 10 || rest === 11) rest = 0;
  return rest === parseInt(clean.substring(10, 11));
}

export const DepositModal = ({
  isOpen,
  onClose,
  user,
  onBalanceUpdated,
}: DepositModalProps) => {
  const [selectedAmount, setSelectedAmount] = useState<number>(50);
  const [customAmount, setCustomAmount] = useState<string>('');
  const [userCpf, setUserCpf] = useState<string>(() => {
    return localStorage.getItem('velhabet_user_cpf') || '';
  });
  const [copiedPix, setCopiedPix] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [success, setSuccess] = useState(false);
  const [qrCodeData, setQrCodeData] = useState<{
    depositId: string;
    transactionId: string;
    qrcode: string;
    qrcodeImage: string;
    amount: number;
  } | null>(null);

  const pollIntervalRef = useRef<any>(null);

  const amounts = [20, 50, 100, 200, 500];

  const currentVal = customAmount ? parseFloat(customAmount) || 0 : selectedAmount;

  // Clean up polling interval when modal closes or unmounts
  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      setQrCodeData(null);
      setIsProcessing(false);
      setSuccess(false);
    }
  }, [isOpen]);

  const startStatusPolling = (depositId: string, transactionId: string) => {
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);

    pollIntervalRef.current = setInterval(async () => {
      try {
        const checkId = transactionId || depositId;
        
        // 1. Try server endpoint
        let isPaid = false;
        let verifiedBalance: number | null = null;

        try {
          const res = await fetch(`/api/payscript/status/${checkId}`);
          if (res.ok) {
            const data = await res.json();
            if (data.success && (data.paid || data.status === 'PAID' || data.status === 'APROVADO' || data.status === 'COMPLETED')) {
              isPaid = true;
              if (typeof data.newBalance === 'number') verifiedBalance = data.newBalance;
            }
          }
        } catch {}

        // 2. Try Supabase direct check
        if (!isPaid) {
          const supabase = getClientSupabase();
          if (supabase && user?.phone) {
            const cleanPhone = user.phone.replace(/\D/g, '');
            const { data: dep } = await supabase
              .from('velha_deposits')
              .select('status, amount')
              .or(`id.eq.${depositId},gateway_tx_id.eq.${checkId}`)
              .maybeSingle();

            if (dep && (dep.status === 'PAID' || dep.status === 'APROVADO' || dep.status === 'COMPLETED' || dep.status === 'APPROVED')) {
              isPaid = true;
              const { data: dbUser } = await supabase
                .from('velha_users')
                .select('balance')
                .eq('phone', cleanPhone)
                .maybeSingle();
              if (dbUser && typeof dbUser.balance === 'number') {
                verifiedBalance = dbUser.balance;
              }
            }
          }
        }

        if (isPaid) {
          clearInterval(pollIntervalRef.current);
          setSuccess(true);
          if (typeof verifiedBalance === 'number') {
            onBalanceUpdated(verifiedBalance);
          } else if (user) {
            const updated = await fetchLatestUserProfile(user.phone);
            if (updated) {
              onBalanceUpdated(updated.balance);
            } else {
              onBalanceUpdated(user.balance + (qrCodeData?.amount || currentVal));
            }
          }
          setTimeout(() => {
            setSuccess(false);
            setIsProcessing(false);
            setQrCodeData(null);
            onClose();
          }, 1800);
        }
      } catch (err) {
        console.warn('Polling error:', err);
      }
    }, 3000);
  };

  const handleDeposit = async () => {
    const cleanCpf = (userCpf || '').replace(/\D/g, '');
    if (!cleanCpf) {
      alert('Por favor, informe seu CPF. O CPF é obrigatório para gerar a cobrança Pix.');
      return;
    }
    if (!isValidCPF(cleanCpf)) {
      alert('CPF inválido. Por favor, confira os números digitados e insira um CPF válido.');
      return;
    }

    if (currentVal < 5) {
      alert('O depósito mínimo na Velha Bet é R$ 5,00');
      return;
    }

    setIsProcessing(true);

    try {
      // 1. Try calling Backend PayScript API first
      const res = await fetch('/api/payscript/deposit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: user?.phone || 'visitante',
          amount: currentVal,
          name: user?.name || 'Jogador Velha Bet',
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        if (data.success && (data.qrcode || data.qrcodeImage)) {
          setQrCodeData({
            depositId: data.depositId || data.deposit_id,
            transactionId: data.transactionId || data.transaction_id,
            qrcode: data.qrcode || data.pixCopiaECola,
            qrcodeImage: data.qrcodeImage,
            amount: currentVal,
          });

          startStatusPolling(data.depositId || data.deposit_id, data.transactionId || data.transaction_id);
          setIsProcessing(false);
          return;
        }
      }
    } catch {
      // Backend not accessible on static deployment (Netlify) -> Fallback to client-side PayScript generation
    }

    // Direct PayScript PIX Generation (Proxy & Direct fallback)
    try {
      const depId = 'dep_ps_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 6);
      let txId = '';
      let pixCode = '';
      let qrcodeImg = '';
      let gatewayErrMsg = '';

      // Prepare valid CPF (user provided or mathematically valid CPF)
      const cleanCpf = (userCpf || '').replace(/\D/g, '');
      const validCpfToSend = isValidCPF(cleanCpf) ? cleanCpf : generateValidCPF();

      // Prepare payload exactly as requested by PayScript v2/pix/qrcode.php
      const payscriptPayload = {
        client_id: PAYSCRIPT_CLIENT_ID,
        client_secret: PAYSCRIPT_CLIENT_SECRET,
        nome: user?.name || 'Jogador Velha Bet',
        cpf: validCpfToSend,
        valor: Number(currentVal.toFixed(2)),
        descricao: `Deposito Velha Bet ${user?.name || 'Jogador'}`,
        urlnoty: `${window.location.origin}/api/webhooks/payscript`,
      };

      // Try 1: Call direct PayScript API
      try {
        const directRes = await fetch('https://payscript.com.br/v2/pix/qrcode.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payscriptPayload),
        });

        const psData = await directRes.json().catch(() => null);
        if (directRes.ok && psData) {
          if (psData.qrcode || psData.emv || psData.transactionId) {
            txId = String(psData.transactionId || psData.reference_code || psData.id || '');
            pixCode = psData.qrcode || psData.emv || psData.pix_copia_e_cola || '';
            qrcodeImg = psData.imagem_qrcode || psData.qrcode_base64 || '';
          } else if (psData.message || psData.error) {
            gatewayErrMsg = psData.message || psData.error;
          }
        } else if (psData) {
          gatewayErrMsg = psData.message || psData.error || psData.erro || JSON.stringify(psData);
        } else {
          gatewayErrMsg = `HTTP ${directRes.status}`;
        }
      } catch (directErr: any) {
        console.warn('PayScript direct call error:', directErr);
        gatewayErrMsg = directErr?.message || 'Erro de conexão/CORS';
      }

      // Try 2: Call proxy endpoint (public/_redirects Netlify proxy)
      if (!pixCode) {
        try {
          const formBody = new URLSearchParams({
            client_id: PAYSCRIPT_CLIENT_ID,
            client_secret: PAYSCRIPT_CLIENT_SECRET,
            nome: user?.name || 'Jogador Velha Bet',
            cpf: validCpfToSend,
            valor: currentVal.toFixed(2),
            descricao: `Deposito Velha Bet ${user?.name || 'Jogador'}`,
            urlnoty: `${window.location.origin}/api/webhooks/payscript`,
          });

          const proxyRes = await fetch('/api/payscript-proxy/pix/qrcode.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: formBody.toString(),
          });

          const psData = await proxyRes.json().catch(() => null);
          if (proxyRes.ok && psData) {
            if (psData.qrcode || psData.emv || psData.transactionId) {
              txId = String(psData.transactionId || psData.reference_code || psData.id || '');
              pixCode = psData.qrcode || psData.emv || psData.pix_copia_e_cola || '';
              qrcodeImg = psData.imagem_qrcode || psData.qrcode_base64 || '';
            } else if (psData.message || psData.error) {
              gatewayErrMsg = psData.message || psData.error;
            }
          } else if (psData) {
            gatewayErrMsg = psData.message || psData.error || psData.erro || JSON.stringify(psData);
          } else {
            gatewayErrMsg = `HTTP ${proxyRes.status} (Proxy)`;
          }
        } catch (proxyErr: any) {
          console.warn('PayScript proxy call error:', proxyErr);
        }
      }

      if (!pixCode) {
        alert(`Erro PayScript: ${gatewayErrMsg}`);
        setIsProcessing(false);
        return;
      }

      if (!qrcodeImg && pixCode) {
        try {
          qrcodeImg = await QRCode.toDataURL(pixCode, {
            errorCorrectionLevel: 'M',
            margin: 2,
            width: 320,
            color: { dark: '#000000', light: '#ffffff' },
          });
        } catch {}
      }

      // Record pending deposit in Supabase if user is logged in
      const supabase = getClientSupabase();
      if (supabase && user?.id) {
        try {
          await supabase.from('velha_deposits').insert([
            {
              id: depId,
              user_id: user.id,
              user_name: user.name,
              user_phone: user.phone,
              amount: currentVal,
              status: 'PENDING',
              gateway_tx_id: txId || depId,
              created_at: new Date().toISOString(),
            },
          ]);
        } catch {}
      }

      setQrCodeData({
        depositId: depId,
        transactionId: txId || depId,
        qrcode: pixCode,
        qrcodeImage: qrcodeImg,
        amount: currentVal,
      });

      startStatusPolling(depId, txId || depId);
      setIsProcessing(false);
    } catch (err: any) {
      alert('Erro ao gerar a cobrança Pix. Verifique sua conexão e tente novamente.');
      setIsProcessing(false);
    }
  };

  const handleCheckPaymentStatus = async () => {
    if (!qrCodeData) return;
    setIsProcessing(true);
    try {
      let isPaid = false;
      let newBalanceAmount: number | null = null;

      // 1. Check Server API
      try {
        const res = await fetch(`/api/payscript/status/${qrCodeData.transactionId || qrCodeData.depositId}`);
        if (res.ok) {
          const data = await res.json();
          if (data.success && (data.paid || data.status === 'PAID' || data.status === 'APROVADO' || data.status === 'COMPLETED')) {
            isPaid = true;
            if (typeof data.newBalance === 'number') newBalanceAmount = data.newBalance;
          }
        }
      } catch {}

      // 2. Check Supabase DB
      if (!isPaid) {
        const supabase = getClientSupabase();
        if (supabase && user?.phone) {
          const cleanPhone = user.phone.replace(/\D/g, '');
          const { data: dep } = await supabase
            .from('velha_deposits')
            .select('status, amount')
            .or(`id.eq.${qrCodeData.depositId},gateway_tx_id.eq.${qrCodeData.transactionId}`)
            .maybeSingle();

          if (dep && (dep.status === 'PAID' || dep.status === 'APROVADO' || dep.status === 'COMPLETED' || dep.status === 'APPROVED')) {
            isPaid = true;
            const { data: dbUser } = await supabase
              .from('velha_users')
              .select('balance')
              .eq('phone', cleanPhone)
              .maybeSingle();
            if (dbUser && typeof dbUser.balance === 'number') {
              newBalanceAmount = dbUser.balance;
            }
          }
        }
      }

      if (isPaid) {
        setSuccess(true);
        if (typeof newBalanceAmount === 'number') {
          onBalanceUpdated(newBalanceAmount);
        } else if (user) {
          const updated = await fetchLatestUserProfile(user.phone);
          if (updated) {
            onBalanceUpdated(updated.balance);
          } else {
            onBalanceUpdated(user.balance + qrCodeData.amount);
          }
        }
        setTimeout(() => {
          setSuccess(false);
          setIsProcessing(false);
          setQrCodeData(null);
          onClose();
        }, 1500);
      } else {
        setIsProcessing(false);
        alert('Pagamento ainda não confirmado pelo banco/PayScript.\n\nAssim que você efetuar o pagamento do QR Code ou Copia e Cola no app do seu banco, seu saldo será atualizado automaticamente em segundos!');
      }
    } catch (err) {
      setIsProcessing(false);
      alert('Aguardando confirmação bancária do Pix. Por favor, conclua o pagamento no aplicativo do seu banco.');
    }
  };

  const handleCopyPix = () => {
    const textToCopy = qrCodeData?.qrcode || '00020126580014br.gov.bcb.pix0136velhabet-oficial-pix-pagamentos5204000053039865802BR5917VELHA BET APOSTAS6009SAO PAULO62070503***6304E8A2';
    navigator.clipboard.writeText(textToCopy);
    setCopiedPix(true);
    setTimeout(() => setCopiedPix(false), 2000);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
          <motion.div
            initial={{ scale: 0.95, opacity: 0, y: 10 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 10 }}
            className="relative w-full max-w-md bg-neutral-900 border border-neutral-800 rounded-3xl p-5 sm:p-6 shadow-2xl text-neutral-100 my-auto"
          >
            {/* Close */}
            <button
              id="btn-close-deposit-modal"
              onClick={onClose}
              className="absolute top-4 right-4 p-2 text-neutral-400 hover:text-white rounded-xl bg-neutral-800/80 hover:bg-neutral-700 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Header */}
            <div className="flex items-center gap-3 mb-4">
              <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-emerald-400">
                <QrCode className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-neutral-100">Depósito Instantâneo Pix</h3>
                <p className="text-xs text-neutral-400">Crédito imediato via PayScript Oficial</p>
              </div>
            </div>

            {success ? (
              <div className="py-8 text-center space-y-3">
                <div className="w-16 h-16 bg-emerald-500/20 text-emerald-400 rounded-full flex items-center justify-center mx-auto border border-emerald-500/40 animate-bounce">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h4 className="text-lg font-bold text-emerald-300">Depósito Confirmado!</h4>
                <p className="text-xs text-neutral-300">
                  R$ {(qrCodeData?.amount || currentVal).toFixed(2)} foram adicionados com sucesso ao seu saldo!
                </p>
              </div>
            ) : qrCodeData ? (
              /* QR Code Generated View */
              <div className="space-y-4 text-center">
                <div className="p-3 bg-neutral-950 rounded-2xl border border-neutral-800 flex flex-col items-center justify-center space-y-3">
                  {qrCodeData.qrcodeImage ? (
                    <img
                      src={qrCodeData.qrcodeImage}
                      alt="PIX QR Code PayScript"
                      referrerPolicy="no-referrer"
                      className="w-48 h-48 rounded-xl bg-white p-2 shadow-lg"
                    />
                  ) : (
                    <div className="w-48 h-48 bg-white text-black p-3 rounded-xl flex items-center justify-center font-bold text-xs text-center">
                      QR CODE PIX PAYSCRIPT
                    </div>
                  )}

                  <div className="text-center">
                    <span className="text-xs font-semibold text-neutral-400">Valor do PIX:</span>
                    <p className="text-xl font-extrabold text-emerald-400">R$ {qrCodeData.amount.toFixed(2)}</p>
                  </div>
                </div>

                {/* Copia e Cola Box */}
                <div className="p-3 bg-neutral-950 rounded-2xl border border-neutral-800 space-y-2 text-left">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-neutral-400 flex items-center gap-1">
                      <Zap className="w-3.5 h-3.5 text-amber-400" />
                      <span>Código Pix Copia e Cola</span>
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyPix}
                      className="text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer font-medium"
                    >
                      {copiedPix ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedPix ? 'Copiado!' : 'Copiar Pix'}</span>
                    </button>
                  </div>
                  <div className="text-[11px] font-mono text-neutral-400 truncate bg-neutral-900 p-2 rounded-lg border border-neutral-800/80 select-all">
                    {qrCodeData.qrcode}
                  </div>
                </div>

                {/* Waiting status indicator */}
                <div className="flex items-center justify-center gap-2 text-xs text-amber-300 bg-amber-500/10 p-2.5 rounded-xl border border-amber-500/20">
                  <Clock className="w-4 h-4 text-amber-400 animate-spin" />
                  <span>Aguardando pagamento... Seu saldo atualizará automaticamente!</span>
                </div>

                {/* Actions */}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setQrCodeData(null)}
                    className="w-1/2 py-2.5 px-3 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-semibold transition cursor-pointer"
                  >
                    Alterar Valor
                  </button>
                  <button
                    type="button"
                    onClick={handleCheckPaymentStatus}
                    disabled={isProcessing}
                    className="w-1/2 py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1.5 shadow-md shadow-emerald-500/20"
                  >
                    {isProcessing ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Verificar Pagamento</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Preset Chips */}
                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-2">
                    Escolha o valor do depósito:
                  </label>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                    {amounts.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => {
                          setSelectedAmount(amt);
                          setCustomAmount('');
                        }}
                        className={`py-2 rounded-xl text-xs font-bold transition border cursor-pointer ${
                          selectedAmount === amt && !customAmount
                            ? 'bg-emerald-500 text-neutral-950 border-emerald-400 shadow-md shadow-emerald-500/30'
                            : 'bg-neutral-800/80 text-neutral-300 border-neutral-700 hover:border-neutral-500'
                        }`}
                      >
                        R$ {amt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Custom Amount */}
                <div>
                  <label className="block text-xs text-neutral-400 mb-1">
                    Ou digite outro valor (Mínimo R$ 5,00):
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-xs font-bold text-neutral-400">
                      R$
                    </span>
                    <input
                      type="number"
                      value={customAmount}
                      onChange={(e) => {
                        setCustomAmount(e.target.value);
                        setSelectedAmount(0);
                      }}
                      placeholder="Ex: 75.00"
                      className="w-full pl-10 pr-4 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-neutral-100 text-sm font-semibold focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                {/* CPF Field (Required by Pix / PayScript) */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-neutral-300">
                      CPF do Titular <span className="text-rose-400">*</span>
                    </label>
                    <span className="text-[10px] text-emerald-400 font-medium">Obrigatório p/ Pix</span>
                  </div>
                  <input
                    type="text"
                    value={(() => {
                      const digits = userCpf.replace(/\D/g, '').slice(0, 11);
                      if (digits.length <= 3) return digits;
                      if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
                      if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
                      return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
                    })()}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '').slice(0, 11);
                      setUserCpf(val);
                      localStorage.setItem('velhabet_user_cpf', val);
                    }}
                    placeholder="000.000.000-00 (Digite seu CPF)"
                    className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-800 focus:border-emerald-500 rounded-xl text-neutral-100 text-xs font-mono tracking-wider focus:outline-none transition shadow-inner"
                  />
                  {userCpf && userCpf.length > 0 && userCpf.length < 11 && (
                    <p className="text-[10px] text-amber-400 mt-1">O CPF deve ter 11 dígitos.</p>
                  )}
                  {userCpf && userCpf.length === 11 && !isValidCPF(userCpf) && (
                    <p className="text-[10px] text-rose-400 mt-1">CPF com dígitos verificadores inválidos.</p>
                  )}
                </div>

                {/* Info */}
                <div className="flex items-center gap-2 text-[11px] text-neutral-400 bg-neutral-800/40 p-2.5 rounded-xl border border-neutral-800">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Ambiente protegido com criptografia SSL 256 bits via PayScript.</span>
                </div>

                {/* Confirm Action */}
                <button
                  id="btn-confirm-deposit"
                  type="button"
                  onClick={handleDeposit}
                  disabled={isProcessing || currentVal < 5}
                  className="w-full py-3 px-4 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-neutral-950 font-bold text-sm rounded-2xl transition shadow-lg shadow-emerald-500/25 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isProcessing ? (
                    <div className="w-5 h-5 border-2 border-neutral-950 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <span>Gerar PIX PayScript de R$ {currentVal.toFixed(2)}</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
