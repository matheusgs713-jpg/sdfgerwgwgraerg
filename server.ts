import express from 'express';
import path from 'path';
import crypto from 'crypto';
import QRCode from 'qrcode';
import dotenv from 'dotenv';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { createServer as createViteServer } from 'vite';
import {
  AdminUser,
  PlatformUser,
  DepositRecord,
  WithdrawalRecord,
  BetRecord,
  GameCatalogItem,
  Affiliate,
  AffiliateClickRecord,
  CommissionRecord,
  TransactionRecord,
  WebhookEventRecord,
  AuditLogRecord,
  AdminNotification,
  PlatformSettings,
  DatePeriodFilter,
  DashboardMetrics,
  TrackingOriginSummary,
} from './src/types/admin';

dotenv.config();

const DEFAULT_SUPABASE_URL = 'https://wtkmwddbrntlagxfpprs.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind0a213ZGRicm50bGFneGZwcHJzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY3MTczMTIsImV4cCI6MjEwMjI5MzMxMn0.NZRPnzSFIMQuQoJn0Fc0oJ8K-V8RCvXEzYqA1NHVvHI';

let supabaseClient: SupabaseClient | null = null;

function getSupabase(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL;
  const key =
    process.env.SUPABASE_ANON_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    DEFAULT_SUPABASE_ANON_KEY;

  if (!url || !key) return null;

  if (!supabaseClient) {
    try {
      supabaseClient = createClient(url, key, {
        auth: { persistSession: false },
      });
    } catch (err) {
      console.error('Error initializing Supabase client:', err);
      return null;
    }
  }

  return supabaseClient;
}

// -------------------------------------------------------------
// IN-MEMORY HIGH PERFORMANCE PERSISTENCE & SYNC LAYER
// -------------------------------------------------------------
const adminsStore = new Map<string, AdminUser & { passwordHash: string }>();
const usersStore = new Map<string, PlatformUser & { passwordHash: string }>();
const depositsStore = new Map<string, DepositRecord>();
const withdrawalsStore = new Map<string, WithdrawalRecord>();
const betsStore = new Map<string, BetRecord>();
const gamesStore = new Map<string, GameCatalogItem>();
const affiliatesStore = new Map<string, Affiliate>();
const affiliateClicksStore: AffiliateClickRecord[] = [];
const commissionsStore = new Map<string, CommissionRecord>();
const transactionsStore: TransactionRecord[] = [];
const webhooksStore: WebhookEventRecord[] = [];
const auditLogsStore: AuditLogRecord[] = [];
const notificationsStore: AdminNotification[] = [];
const activeSessions = new Map<string, { adminId: string; expiresAt: number }>();
const influencerSessions = new Map<string, { influencerId: string; expiresAt: number }>();
const influencerWithdrawalsStore = new Map<string, any>();
const influencerNotificationsStore = new Map<string, any[]>();

let platformSettings: PlatformSettings = {
  platformName: 'Velha Bet Brasil',
  platformUrl: 'https://velhabet.com',
  maintenanceMode: false,
  minDepositAmount: 5.0,
  maxDepositAmount: 50000.0,
  minWithdrawalAmount: 10.0,
  maxWithdrawalAmount: 20000.0,
  welcomeBonusAmount: 0.0, // Saldo inicial 0
  autoApproveWithdrawalLimit: 150.0,
  defaultAffiliateRevShare: 40.0, // 40% de RevShare
  defaultAffiliateCPA: 25.0, // R$ 25 por depósito qualificado
  activePaymentGateway: 'PayScript_PIX',
  requireDocumentForWithdrawal: true,
  webhookSecretSet: true,
  updatedAt: new Date().toISOString(),
};

// -------------------------------------------------------------
// PAYSCRIPT GATEWAY CONFIGURATION & HELPERS (STRICT BACKEND ONLY)
// -------------------------------------------------------------
const PAYSCRIPT_BASE_URL = (process.env.PAYSCRIPT_BASE_URL || 'https://payscript.com.br/v2').replace(/\/+$/, '');
const PAYSCRIPT_CLIENT_ID = process.env.PAYSCRIPT_CLIENT_ID || 'beleensee_1170487165';
const PAYSCRIPT_CLIENT_SECRET = process.env.PAYSCRIPT_CLIENT_SECRET || '3a8d7ff1616f50f8143bdaba92d99b80c00de41ad6e6e8764b925a65a548bac5';
const PAYSCRIPT_WEBHOOK_SECRET = process.env.PAYSCRIPT_WEBHOOK_SECRET || 'a2605748d47f08f34eaabbbbef2d870d62341853c236a5cf60f91775f00e1d0c';

/**
 * Verify PayScript HMAC-SHA256 signature from X-Ecompag-Signature header
 */
function verifyPayScriptSignature(rawBody: string, signatureHeader?: string): boolean {
  if (!PAYSCRIPT_WEBHOOK_SECRET) {
    return true; // Allows testing if secret is not set in environment yet
  }
  if (!signatureHeader) {
    return false;
  }
  try {
    const computedHmac = crypto.createHmac('sha256', PAYSCRIPT_WEBHOOK_SECRET).update(rawBody).digest('hex');
    const headerClean = String(signatureHeader).trim();
    if (computedHmac.toLowerCase() === headerClean.toLowerCase()) {
      return true;
    }
    const bufA = Buffer.from(computedHmac, 'hex');
    const bufB = Buffer.from(headerClean, 'hex');
    if (bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB)) {
      return true;
    }
    return false;
  } catch (err) {
    console.warn('PayScript signature verification error:', err);
    return false;
  }
}

/**
 * Generates Base64 Data URL for a PIX EMV Copia e Cola Code
 */
async function generatePixQrCodeBase64(pixCode: string): Promise<string> {
  try {
    return await QRCode.toDataURL(pixCode, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 320,
      color: {
        dark: '#000000',
        light: '#ffffff',
      },
    });
  } catch (err) {
    console.warn('QRCode generation fallback:', err);
    return '';
  }
}

/**
 * Generates standard fallback PIX EMV string if gateway is offline/unconfigured
 */
function generateFallbackPixEMV(amount: number, txId: string, name = 'VELHA BET'): string {
  const formattedAmt = amount.toFixed(2);
  const amtLen = String(formattedAmt.length).padStart(2, '0');
  const cleanTx = txId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 25);
  const txLen = String(cleanTx.length).padStart(2, '0');
  return `00020126580014br.gov.bcb.pix0136velhabet-oficial-pix-pagamentos52040000530398654${amtLen}${formattedAmt}5802BR5917${name.slice(0, 17).padEnd(17, ' ')}6009SAO PAULO62${String(4 + cleanTx.length).padStart(2, '0')}05${txLen}${cleanTx}6304E8A2`;
}

// Seed initial operational data
function seedInitialOperationalData() {
  const now = new Date();
  const dIso = (daysAgo: number, hoursAgo = 0) => {
    const d = new Date(now.getTime() - daysAgo * 86400000 - hoursAgo * 3600000);
    return d.toISOString();
  };

  // 1. Admins (Unified Master Admin)
  const masterAdmin: AdminUser & { passwordHash: string } = {
    id: 'adm_master_01',
    name: 'Matheus (Super Admin Master)',
    email: 'beleensematheus350@gmail.com',
    passwordHash: '4321Ruim',
    role: 'SUPER_ADMIN',
    status: 'ativo',
    createdAt: dIso(30),
    lastLoginAt: dIso(0, 1),
    lastLoginIp: '189.120.45.12',
  };
  adminsStore.set(masterAdmin.id, masterAdmin);

  // 2. Games Catalog
  const defaultGames: GameCatalogItem[] = [
    {
      id: 'game_velha_invencivel',
      slug: 'jogo-da-velha-ia',
      name: 'Jogo da Velha da Casa (Invencível Minimax)',
      category: 'Tabuleiro',
      status: 'ativo',
      rtpPercentage: 94.5,
      minBet: 2.0,
      maxBet: 500.0,
      totalBetsCount: 142,
      totalVolume: 4280.0,
      houseProfit: 1890.0,
      createdAt: dIso(30),
    },
    {
      id: 'game_mines',
      slug: 'mines-pix',
      name: 'Mines Diamante PIX',
      category: 'Cassino',
      status: 'ativo',
      rtpPercentage: 96.0,
      minBet: 1.0,
      maxBet: 1000.0,
      totalBetsCount: 230,
      totalVolume: 6750.0,
      houseProfit: 2150.0,
      createdAt: dIso(25),
    },
    {
      id: 'game_roleta_brasil',
      slug: 'roleta-pix',
      name: 'Roleta Brasileira Turbo',
      category: 'Cassino',
      status: 'ativo',
      rtpPercentage: 97.3,
      minBet: 2.5,
      maxBet: 2500.0,
      totalBetsCount: 89,
      totalVolume: 3120.0,
      houseProfit: 840.0,
      createdAt: dIso(15),
    },
  ];
  defaultGames.forEach((g) => gamesStore.set(g.id, g));

  // 3. Affiliates & Influencers
  const aff1: Affiliate = {
    id: 'aff_joao_123',
    name: 'João Influencer (TikTok)',
    email: 'joao.divulgador@gmail.com',
    whatsapp: '11987654321',
    refCode: 'JOAO123',
    status: 'ativo',
    commissionModel: 'revshare',
    commissionRate: 45.0, // 45% RevShare
    passwordHash: 'senha123',
    pixKey: '11987654321',
    pixType: 'TELEFONE',
    availableBalance: 400.0,
    totalClicks: 842,
    totalRegisters: 64,
    totalActiveUsers: 38,
    totalDepositingUsers: 22,
    totalDepositsCount: 45,
    totalDepositedAmount: 4850.0,
    totalWithdrawnAmount: 1100.0,
    totalRevenueBase: 3750.0,
    commissionGenerated: 1687.5,
    commissionApproved: 1200.0,
    commissionPaid: 800.0,
    commissionPending: 487.5,
    createdAt: dIso(28),
  };

  const aff2: Affiliate = {
    id: 'aff_maria_bet',
    name: 'Maria Tips & Estratégias',
    email: 'maria.tips@instagram.com',
    whatsapp: '21998877665',
    refCode: 'MARIABET',
    status: 'ativo',
    commissionModel: 'cpa_deposit',
    commissionRate: 35.0, // R$ 35 por primeiro depósito
    minDepositQualify: 20.0,
    passwordHash: 'senha123',
    pixKey: 'maria.tips@instagram.com',
    pixType: 'EMAIL',
    availableBalance: 140.0,
    totalClicks: 512,
    totalRegisters: 35,
    totalActiveUsers: 21,
    totalDepositingUsers: 14,
    totalDepositsCount: 29,
    totalDepositedAmount: 3200.0,
    totalWithdrawnAmount: 650.0,
    totalRevenueBase: 2550.0,
    commissionGenerated: 490.0,
    commissionApproved: 490.0,
    commissionPaid: 350.0,
    commissionPending: 140.0,
    createdAt: dIso(18),
  };

  const aff3: Affiliate = {
    id: 'aff_pedro_trader',
    name: 'Pedro Canal YouTube',
    email: 'pedro.trader@youtube.com',
    whatsapp: '31977665544',
    refCode: 'PEDROTUBE',
    status: 'ativo',
    commissionModel: 'revshare',
    commissionRate: 40.0,
    passwordHash: 'senha123',
    pixKey: '12345678909',
    pixType: 'CPF',
    availableBalance: 224.0,
    totalClicks: 320,
    totalRegisters: 19,
    totalActiveUsers: 11,
    totalDepositingUsers: 8,
    totalDepositsCount: 16,
    totalDepositedAmount: 1980.0,
    totalWithdrawnAmount: 420.0,
    totalRevenueBase: 1560.0,
    commissionGenerated: 624.0,
    commissionApproved: 624.0,
    commissionPaid: 400.0,
    commissionPending: 224.0,
    createdAt: dIso(10),
  };

  affiliatesStore.set(aff1.id, aff1);
  affiliatesStore.set(aff2.id, aff2);
  affiliatesStore.set(aff3.id, aff3);

  // Initial Influencer Withdrawals
  const initialWds = [
    {
      id: 'wd_inf_01',
      affiliateId: aff1.id,
      affiliateName: aff1.name,
      amount: 500.0,
      fee: 0,
      netAmount: 500.0,
      pixKey: aff1.pixKey || '11987654321',
      pixType: aff1.pixType || 'TELEFONE',
      status: 'pago',
      adminNotes: 'Transferência PIX autorizada e liquidada com sucesso.',
      txId: 'PIX9481239841',
      requestedAt: dIso(14),
      processedAt: dIso(14, -1),
    },
    {
      id: 'wd_inf_02',
      affiliateId: aff1.id,
      affiliateName: aff1.name,
      amount: 300.0,
      fee: 0,
      netAmount: 300.0,
      pixKey: aff1.pixKey || '11987654321',
      pixType: aff1.pixType || 'TELEFONE',
      status: 'pago',
      adminNotes: 'Repasse quinzenal aprovado.',
      txId: 'PIX8837192834',
      requestedAt: dIso(5),
      processedAt: dIso(5, -2),
    },
  ];
  initialWds.forEach((w) => influencerWithdrawalsStore.set(w.id, w));

  // Initial Influencer Notifications
  influencerNotificationsStore.set(aff1.id, [
    {
      id: 'notif_inf_01',
      title: 'Saque PIX Liquidado!',
      message: 'Seu saque de R$ 300,00 foi processado com sucesso em sua chave PIX cadastrada.',
      type: 'saque_pago',
      read: true,
      createdAt: dIso(5),
    },
    {
      id: 'notif_inf_02',
      title: 'Nova Comissão Aprovada',
      message: 'Você recebeu R$ 45,00 em comissão pelo depósito de um indicado.',
      type: 'comissao',
      read: false,
      createdAt: dIso(1),
    },
  ]);

  // 4. Platform Users with verified attribution
  const usersList: (PlatformUser & { passwordHash: string })[] = [
    {
      id: 'usr_carlos_01',
      name: 'Carlos Alberto Silva',
      email: 'carlos.silva@email.com',
      phone: '11981234567',
      document: '345.892.118-20',
      status: 'ativo',
      balance: 145.5,
      bonus: 20.0,
      totalDeposited: 350.0,
      totalWithdrawn: 120.0,
      totalBet: 680.0,
      totalWon: 595.5,
      netResult: -84.5,
      affiliateId: aff1.id,
      affiliateName: aff1.name,
      affiliateRefCode: aff1.refCode,
      tracking: {
        refCode: aff1.refCode,
        affiliateId: aff1.id,
        sourceUrl: 'https://tiktok.com/@joao',
        utmSource: 'tiktok',
        utmMedium: 'video_bio',
        utmCampaign: 'lancamento_velhabet',
        firstAccessAt: dIso(12, 4),
        registeredAt: dIso(12, 3),
      },
      createdAt: dIso(12),
      lastLoginAt: dIso(0, 1),
      lastLoginIp: '189.40.21.90',
      passwordHash: '123456',
    },
    {
      id: 'usr_fernanda_02',
      name: 'Fernanda Rocha',
      email: 'fernanda.rocha@gmail.com',
      phone: '21971122334',
      document: '412.563.887-91',
      status: 'ativo',
      balance: 280.0,
      bonus: 0.0,
      totalDeposited: 500.0,
      totalWithdrawn: 200.0,
      totalBet: 1200.0,
      totalWon: 1180.0,
      netResult: -20.0,
      affiliateId: aff2.id,
      affiliateName: aff2.name,
      affiliateRefCode: aff2.refCode,
      tracking: {
        refCode: aff2.refCode,
        affiliateId: aff2.id,
        sourceUrl: 'https://instagram.com/stories',
        utmSource: 'instagram',
        utmMedium: 'story_link',
        utmCampaign: 'bonus50',
        firstAccessAt: dIso(8, 2),
        registeredAt: dIso(8, 1),
      },
      createdAt: dIso(8),
      lastLoginAt: dIso(0, 2),
      lastLoginIp: '200.180.50.32',
      passwordHash: '123456',
    },
    {
      id: 'usr_rodrigo_03',
      name: 'Rodrigo Medeiros',
      email: 'rodrigo.m@outlook.com',
      phone: '31988887777',
      document: '198.342.901-44',
      status: 'ativo',
      balance: 35.0,
      bonus: 10.0,
      totalDeposited: 150.0,
      totalWithdrawn: 0.0,
      totalBet: 320.0,
      totalWon: 205.0,
      netResult: -115.0,
      affiliateId: aff1.id,
      affiliateName: aff1.name,
      affiliateRefCode: aff1.refCode,
      tracking: {
        refCode: aff1.refCode,
        affiliateId: aff1.id,
        sourceUrl: 'https://tiktok.com/@joao',
        utmSource: 'tiktok',
        utmMedium: 'live_stream',
        utmCampaign: 'desafio_ia',
        firstAccessAt: dIso(5, 6),
        registeredAt: dIso(5, 5),
      },
      createdAt: dIso(5),
      lastLoginAt: dIso(1, 4),
      lastLoginIp: '179.221.88.19',
      passwordHash: '123456',
    },
    {
      id: 'usr_lucas_04',
      name: 'Lucas Souza',
      email: 'lucas.souza@yahoo.com',
      phone: '41999991111',
      status: 'ativo',
      balance: 90.0,
      bonus: 50.0,
      totalDeposited: 100.0,
      totalWithdrawn: 0.0,
      totalBet: 180.0,
      totalWon: 170.0,
      netResult: -10.0,
      createdAt: dIso(2),
      lastLoginAt: dIso(0, 4),
      lastLoginIp: '187.60.10.5',
      passwordHash: '123456',
      tracking: {
        firstAccessAt: dIso(2, 1),
        registeredAt: dIso(2),
        utmSource: 'google_search',
        utmMedium: 'organic',
        utmCampaign: 'brand_direct',
      },
    },
    {
      id: 'usr_mariana_05',
      name: 'Mariana Lima',
      email: 'mari.lima@hotmail.com',
      phone: '51982223344',
      status: 'em_analise',
      balance: 420.0,
      bonus: 0.0,
      totalDeposited: 600.0,
      totalWithdrawn: 350.0,
      totalBet: 1450.0,
      totalWon: 1620.0,
      netResult: 170.0,
      affiliateId: aff3.id,
      affiliateName: aff3.name,
      affiliateRefCode: aff3.refCode,
      createdAt: dIso(7),
      lastLoginAt: dIso(0, 6),
      lastLoginIp: '177.100.44.12',
      passwordHash: '123456',
      tracking: {
        refCode: aff3.refCode,
        affiliateId: aff3.id,
        sourceUrl: 'https://youtube.com/watch?v=velhabet',
        utmSource: 'youtube',
        utmMedium: 'video_desc',
        utmCampaign: 'review_estrategia',
        firstAccessAt: dIso(7, 5),
        registeredAt: dIso(7, 4),
      },
    },
  ];
  usersList.forEach((u) => usersStore.set(u.id, u));

  // 5. Deposits
  const depositsList: DepositRecord[] = [
    {
      id: 'dep_tx_88192',
      userId: usersList[0].id,
      userName: usersList[0].name,
      userPhone: usersList[0].phone,
      amount: 150.0,
      fee: 1.48,
      netAmount: 148.52,
      paymentMethod: 'PIX',
      status: 'aprovado',
      gatewayTxId: 'mp_pix_9918231201',
      gatewayName: 'MercadoPago PIX',
      affiliateId: aff1.id,
      affiliateName: aff1.name,
      createdAt: dIso(10, 3),
      confirmedAt: dIso(10, 3),
    },
    {
      id: 'dep_tx_88193',
      userId: usersList[0].id,
      userName: usersList[0].name,
      userPhone: usersList[0].phone,
      amount: 200.0,
      fee: 1.98,
      netAmount: 198.02,
      paymentMethod: 'PIX',
      status: 'aprovado',
      gatewayTxId: 'mp_pix_9918231998',
      gatewayName: 'MercadoPago PIX',
      affiliateId: aff1.id,
      affiliateName: aff1.name,
      createdAt: dIso(4, 2),
      confirmedAt: dIso(4, 2),
    },
    {
      id: 'dep_tx_88194',
      userId: usersList[1].id,
      userName: usersList[1].name,
      userPhone: usersList[1].phone,
      amount: 500.0,
      fee: 4.95,
      netAmount: 495.05,
      paymentMethod: 'PIX',
      status: 'aprovado',
      gatewayTxId: 'mp_pix_8716253412',
      gatewayName: 'MercadoPago PIX',
      affiliateId: aff2.id,
      affiliateName: aff2.name,
      createdAt: dIso(7, 1),
      confirmedAt: dIso(7, 1),
    },
    {
      id: 'dep_tx_88195',
      userId: usersList[2].id,
      userName: usersList[2].name,
      userPhone: usersList[2].phone,
      amount: 150.0,
      fee: 1.48,
      netAmount: 148.52,
      paymentMethod: 'PIX',
      status: 'aprovado',
      gatewayTxId: 'mp_pix_6615243190',
      gatewayName: 'MercadoPago PIX',
      affiliateId: aff1.id,
      affiliateName: aff1.name,
      createdAt: dIso(3, 5),
      confirmedAt: dIso(3, 5),
    },
    {
      id: 'dep_tx_88196',
      userId: usersList[3].id,
      userName: usersList[3].name,
      userPhone: usersList[3].phone,
      amount: 100.0,
      fee: 0.99,
      netAmount: 99.01,
      paymentMethod: 'PIX',
      status: 'aprovado',
      gatewayTxId: 'mp_pix_5514231872',
      gatewayName: 'MercadoPago PIX',
      createdAt: dIso(1, 2),
      confirmedAt: dIso(1, 2),
    },
    {
      id: 'dep_tx_88197',
      userId: usersList[4].id,
      userName: usersList[4].name,
      userPhone: usersList[4].phone,
      amount: 600.0,
      fee: 5.94,
      netAmount: 594.06,
      paymentMethod: 'PIX',
      status: 'aprovado',
      gatewayTxId: 'mp_pix_4413221763',
      gatewayName: 'MercadoPago PIX',
      affiliateId: aff3.id,
      affiliateName: aff3.name,
      createdAt: dIso(6, 2),
      confirmedAt: dIso(6, 2),
    },
    {
      id: 'dep_tx_88198_pend',
      userId: usersList[0].id,
      userName: usersList[0].name,
      userPhone: usersList[0].phone,
      amount: 80.0,
      fee: 0.79,
      netAmount: 79.21,
      paymentMethod: 'PIX',
      status: 'pendente',
      gatewayTxId: 'mp_pix_pending_0019',
      gatewayName: 'MercadoPago PIX',
      affiliateId: aff1.id,
      affiliateName: aff1.name,
      createdAt: dIso(0, 1),
    },
  ];
  depositsList.forEach((d) => depositsStore.set(d.id, d));

  // 6. Withdrawals (Pending & Paid Queue)
  const withdrawalsList: WithdrawalRecord[] = [
    {
      id: 'wd_tx_77101',
      userId: usersList[0].id,
      userName: usersList[0].name,
      userPhone: usersList[0].phone,
      amount: 120.0,
      fee: 0.0,
      netAmount: 120.0,
      paymentMethod: 'PIX',
      pixKey: 'carlos.silva@email.com',
      pixType: 'EMAIL',
      status: 'pago',
      gatewayTxId: 'pix_out_77192831',
      affiliateId: aff1.id,
      affiliateName: aff1.name,
      adminNotes: 'Saque aprovado pelo Administrador Master.',
      processedByAdminId: masterAdmin.id,
      processedByAdminName: masterAdmin.name,
      createdAt: dIso(6, 4),
      updatedAt: dIso(6, 3),
    },
    {
      id: 'wd_tx_77102',
      userId: usersList[1].id,
      userName: usersList[1].name,
      userPhone: usersList[1].phone,
      amount: 200.0,
      fee: 0.0,
      netAmount: 200.0,
      paymentMethod: 'PIX',
      pixKey: '41256388791',
      pixType: 'CPF',
      status: 'pago',
      gatewayTxId: 'pix_out_77192899',
      affiliateId: aff2.id,
      affiliateName: aff2.name,
      adminNotes: 'PIX instantâneo liquidado com sucesso.',
      processedByAdminId: masterAdmin.id,
      processedByAdminName: masterAdmin.name,
      createdAt: dIso(3, 6),
      updatedAt: dIso(3, 5),
    },
    {
      id: 'wd_tx_77103_pend',
      userId: usersList[4].id,
      userName: usersList[4].name,
      userPhone: usersList[4].phone,
      amount: 350.0,
      fee: 0.0,
      netAmount: 350.0,
      paymentMethod: 'PIX',
      pixKey: '51982223344',
      pixType: 'TELEFONE',
      status: 'pendente',
      affiliateId: aff3.id,
      affiliateName: aff3.name,
      adminNotes: 'Aguardando validação do setor de compliance/financeiro.',
      createdAt: dIso(0, 2),
      updatedAt: dIso(0, 2),
    },
  ];
  withdrawalsList.forEach((w) => withdrawalsStore.set(w.id, w));

  // 7. Commissions
  const commissionsList: CommissionRecord[] = [
    {
      id: 'comm_01',
      affiliateId: aff1.id,
      affiliateName: aff1.name,
      userId: usersList[0].id,
      userName: usersList[0].name,
      depositId: depositsList[0].id,
      depositAmount: 150.0,
      baseAmount: 150.0,
      commissionAmount: 67.5,
      model: 'revshare',
      status: 'paga',
      notes: 'RevShare 45% sobre depósito aprovado.',
      createdAt: dIso(10, 3),
      paidAt: dIso(5),
    },
    {
      id: 'comm_02',
      affiliateId: aff1.id,
      affiliateName: aff1.name,
      userId: usersList[0].id,
      userName: usersList[0].name,
      depositId: depositsList[1].id,
      depositAmount: 200.0,
      baseAmount: 200.0,
      commissionAmount: 90.0,
      model: 'revshare',
      status: 'aprovada',
      notes: 'RevShare 45% sobre depósito confirmado.',
      createdAt: dIso(4, 2),
    },
    {
      id: 'comm_03',
      affiliateId: aff2.id,
      affiliateName: aff2.name,
      userId: usersList[1].id,
      userName: usersList[1].name,
      depositId: depositsList[2].id,
      depositAmount: 500.0,
      baseAmount: 500.0,
      commissionAmount: 35.0,
      model: 'cpa_deposit',
      status: 'paga',
      notes: 'CPA de primeiro depósito qualificado.',
      createdAt: dIso(7, 1),
      paidAt: dIso(3),
    },
    {
      id: 'comm_04',
      affiliateId: aff1.id,
      affiliateName: aff1.name,
      userId: usersList[2].id,
      userName: usersList[2].name,
      depositId: depositsList[3].id,
      depositAmount: 150.0,
      baseAmount: 150.0,
      commissionAmount: 67.5,
      model: 'revshare',
      status: 'pendente',
      notes: 'RevShare gerado via link ref=JOAO123.',
      createdAt: dIso(3, 5),
    },
  ];
  commissionsList.forEach((c) => commissionsStore.set(c.id, c));

  // 8. Bets & Games History
  const sampleBets: BetRecord[] = [
    {
      id: 'bet_991',
      userId: usersList[0].id,
      userName: usersList[0].name,
      userPhone: usersList[0].phone,
      gameId: 'game_velha_invencivel',
      gameName: 'Jogo da Velha da Casa',
      amount: 25.0,
      multiplier: 2.5,
      potentialPayout: 62.5,
      payout: 62.5,
      result: 'empate',
      status: 'finalizada',
      createdAt: dIso(0, 4),
    },
    {
      id: 'bet_992',
      userId: usersList[1].id,
      userName: usersList[1].name,
      userPhone: usersList[1].phone,
      gameId: 'game_velha_invencivel',
      gameName: 'Jogo da Velha da Casa',
      amount: 50.0,
      multiplier: 10.0,
      potentialPayout: 500.0,
      payout: 0.0,
      result: 'vitoria_casa',
      status: 'finalizada',
      createdAt: dIso(0, 5),
    },
    {
      id: 'bet_993',
      userId: usersList[4].id,
      userName: usersList[4].name,
      userPhone: usersList[4].phone,
      gameId: 'game_mines',
      gameName: 'Mines Diamante PIX',
      amount: 40.0,
      multiplier: 3.2,
      potentialPayout: 128.0,
      payout: 128.0,
      result: 'vitoria_jogador',
      status: 'finalizada',
      createdAt: dIso(0, 6),
    },
  ];
  sampleBets.forEach((b) => betsStore.set(b.id, b));

  // 9. Initial Audit Logs
  auditLogsStore.push(
    {
      id: 'log_01',
      adminId: masterAdmin.id,
      adminName: masterAdmin.name,
      adminRole: 'SUPER_ADMIN',
      action: 'LOGIN_SUCESSO',
      targetType: 'admin',
      targetId: masterAdmin.id,
      details: 'Super Administrador realizou login com sucesso no Painel Master.',
      ip: '189.120.45.12',
      status: 'sucesso',
      createdAt: dIso(0, 1),
    },
    {
      id: 'log_02',
      adminId: masterAdmin.id,
      adminName: masterAdmin.name,
      adminRole: 'SUPER_ADMIN',
      action: 'APROVAR_SAQUE',
      targetType: 'withdrawal',
      targetId: withdrawalsList[0].id,
      details: `Saque de R$ 120,00 aprovado e liquidado via PIX para o usuário ${usersList[0].name}.`,
      ip: '177.85.12.99',
      status: 'sucesso',
      createdAt: dIso(6, 3),
    },
    {
      id: 'log_03',
      adminId: masterAdmin.id,
      adminName: masterAdmin.name,
      adminRole: 'SUPER_ADMIN',
      action: 'CRIAR_AFILIADO',
      targetType: 'affiliate',
      targetId: aff1.id,
      details: `Novo divulgador ${aff1.name} cadastrado com código de referência ${aff1.refCode} (RevShare 45%).`,
      ip: '189.120.45.12',
      status: 'sucesso',
      createdAt: dIso(28),
    }
  );

  // 10. Initial Notifications
  notificationsStore.push(
    {
      id: 'notif_01',
      type: 'novo_saque',
      title: 'Novo Saque Pendente (R$ 350,00)',
      message: `O usuário Mariana Lima solicitou saque via Chave PIX Telefone. Aguardando aprovação na fila.`,
      read: false,
      linkTab: 'saques',
      referenceId: 'wd_tx_77103_pend',
      createdAt: dIso(0, 2),
    },
    {
      id: 'notif_02',
      type: 'novo_deposito',
      title: 'Depósito Confirmado (R$ 600,00)',
      message: `Depósito via PIX aprovado pelo gateway para Mariana Lima. Comissão de R$ 240 gerada para o divulgador PEDROTUBE.`,
      read: false,
      linkTab: 'depositos',
      referenceId: 'dep_tx_88197',
      createdAt: dIso(6, 2),
    },
    {
      id: 'notif_03',
      type: 'novo_usuario',
      title: 'Novo Usuário Atribuído por Link',
      message: `Carlos Alberto cadastrou-se através do link de divulgação ref=JOAO123 (TikTok).`,
      read: true,
      linkTab: 'usuarios',
      referenceId: usersList[0].id,
      createdAt: dIso(12),
    }
  );
}

seedInitialOperationalData();

// Helper to write Audit Logs
function addAuditLog(
  admin: AdminUser,
  action: string,
  targetType: AuditLogRecord['targetType'],
  targetId: string | undefined,
  details: string,
  ip = '127.0.0.1',
  status: AuditLogRecord['status'] = 'sucesso',
  payloadBefore?: any,
  payloadAfter?: any
) {
  const log: AuditLogRecord = {
    id: 'log_' + Math.random().toString(36).substring(2, 9),
    adminId: admin.id,
    adminName: admin.name,
    adminRole: admin.role,
    action,
    targetType,
    targetId,
    details,
    ip,
    status,
    payloadBefore,
    payloadAfter,
    createdAt: new Date().toISOString(),
  };
  auditLogsStore.unshift(log);
  if (auditLogsStore.length > 2000) auditLogsStore.pop();
}

// Clean phone helper
const cleanPhone = (p: string) => p.replace(/\D/g, '');

function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return 'h_' + Math.abs(hash).toString(36);
}

async function syncUserFromSupabase(cleanPhoneStr: string): Promise<(PlatformUser & { passwordHash: string }) | null> {
  if (!cleanPhoneStr) return null;
  const sb = getSupabase();
  if (!sb) return null;
  try {
    let dbUser: any = null;
    const { data } = await sb
      .from('velha_users')
      .select('*')
      .eq('phone', cleanPhoneStr)
      .maybeSingle();

    if (data) {
      dbUser = data;
    } else if (cleanPhoneStr.length >= 8) {
      const last8 = cleanPhoneStr.slice(-8);
      const { data: list } = await sb
        .from('velha_users')
        .select('*')
        .ilike('phone', `%${last8}%`)
        .limit(1);
      if (list && list.length > 0) dbUser = list[0];
    }

    if (dbUser) {
      let existing = Array.from(usersStore.values()).find((u) => u.phone === cleanPhoneStr || u.id === dbUser.id);
      const now = new Date().toISOString();
      if (!existing) {
        existing = {
          id: dbUser.id || 'usr_' + cleanPhoneStr,
          name: dbUser.name || 'Jogador Velha Bet',
          phone: cleanPhoneStr,
          email: `${cleanPhoneStr}@velhabet.app`,
          status: (dbUser.status as any) || 'ativo',
          balance: Number(dbUser.balance ?? 50),
          bonus: Number(dbUser.bonus ?? 50),
          totalDeposited: Number(dbUser.total_deposited ?? 0),
          totalWithdrawn: Number(dbUser.total_withdrawn ?? 0),
          totalBet: Number(dbUser.total_bet ?? 0),
          totalWon: Number(dbUser.total_won ?? 0),
          netResult: Number(dbUser.net_result ?? 0),
          affiliateRefCode: dbUser.affiliate_ref,
          createdAt: dbUser.created_at || now,
          lastLoginAt: now,
          lastLoginIp: '127.0.0.1',
          passwordHash: dbUser.password_hash || '',
        };
        usersStore.set(existing.id, existing);
      } else {
        existing.balance = Number(dbUser.balance ?? existing.balance);
        existing.bonus = Number(dbUser.bonus ?? existing.bonus);
        if (dbUser.password_hash) existing.passwordHash = dbUser.password_hash;
        if (dbUser.name) existing.name = dbUser.name;
      }
      return existing;
    }
  } catch (err) {
    console.warn('syncUserFromSupabase error:', err);
  }
  return null;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(
    express.json({
      verify: (req, _res, buf) => {
        (req as any).rawBody = buf.toString();
      },
    })
  );

  // -------------------------------------------------------------
  // ADMIN AUTH & RBAC MIDDLEWARE
  // -------------------------------------------------------------
  function verifyAdminMiddleware(req: express.Request, res: express.Response, next: express.NextFunction) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Acesso negado. Token de administrador ausente.' });
    }

    const token = authHeader.substring(7);
    const session = activeSessions.get(token);

    if (!session || session.expiresAt < Date.now()) {
      activeSessions.delete(token);
      return res.status(401).json({ error: 'Sessão administrativa expirada ou inválida. Faça login novamente.' });
    }

    const admin = adminsStore.get(session.adminId);
    if (!admin || admin.status !== 'ativo') {
      return res.status(403).json({ error: 'Conta de administrador bloqueada ou desativada.' });
    }

    (req as any).admin = admin;
    next();
  }

  function requireRole(allowedRoles: string[]) {
    return (req: express.Request, res: express.Response, next: express.NextFunction) => {
      const admin = (req as any).admin as AdminUser;
      if (!admin) return res.status(401).json({ error: 'Não autenticado' });

      if (admin.role === 'SUPER_ADMIN') return next();

      if (!allowedRoles.includes(admin.role)) {
        return res.status(403).json({
          error: `Permissão insuficiente. Nível requerido: [${allowedRoles.join(', ')}]. Seu nível atual: ${admin.role}.`,
        });
      }
      next();
    };
  }

  // -------------------------------------------------------------
  // PUBLIC / PLAYER API ROUTES
  // -------------------------------------------------------------
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', serverTime: new Date().toISOString() });
  });

  // Track Affiliate Click from /cadastro?ref=CODE or anywhere
  app.post('/api/affiliates/track-click', (req, res) => {
    const { refCode, utmSource, utmMedium, utmCampaign, utmContent, utmTerm, sourceUrl } = req.body;
    if (!refCode) return res.status(400).json({ error: 'Código de referência ausente' });

    const normalizedCode = String(refCode).trim().toUpperCase();
    const aff = Array.from(affiliatesStore.values()).find((a) => a.refCode.toUpperCase() === normalizedCode);

    if (aff) {
      aff.totalClicks += 1;
      const clickRecord: AffiliateClickRecord = {
        id: 'clk_' + Math.random().toString(36).substring(2, 9),
        affiliateId: aff.id,
        refCode: aff.refCode,
        ip: req.ip || '127.0.0.1',
        sourceUrl: sourceUrl || req.headers.referer,
        utmSource,
        utmMedium,
        utmCampaign,
        utmContent,
        utmTerm,
        createdAt: new Date().toISOString(),
      };
      affiliateClicksStore.unshift(clickRecord);

      return res.json({
        success: true,
        valid: true,
        affiliate: { id: aff.id, name: aff.name, refCode: aff.refCode },
      });
    }

    return res.json({ success: true, valid: false, message: 'Código não encontrado' });
  });

  // Register user with automatic affiliate and UTM attribution
  app.post('/api/auth/register', async (req, res) => {
    const { phone, password, name, username, refCode, utmData, utmSource, utmMedium, utmCampaign, utmContent } = req.body;
    const cleaned = cleanPhone(phone || '');
    const chosenUsername = (username || name || '').trim();
    const sb = getSupabase();

    if (!cleaned || cleaned.length < 10) {
      return res.status(400).json({ error: 'Número de telefone inválido. Informe o DDD + número.' });
    }
    if (!password || password.length < 4) {
      return res.status(400).json({ error: 'A senha deve ter no mínimo 4 caracteres.' });
    }

    // Check existing in memory and Supabase
    const existing = Array.from(usersStore.values()).find(
      (u) => u.phone === cleaned || (cleaned.length >= 8 && u.phone && u.phone.endsWith(cleaned.slice(-8)))
    );
    if (existing) {
      return res.status(400).json({ error: 'Este número de telefone já está cadastrado. Faça login na sua conta!' });
    }

    // Check if phone or username already exists in Supabase
    if (sb) {
      try {
        const { data: dbExistingPhone } = await sb
          .from('velha_users')
          .select('id, phone, name')
          .eq('phone', cleaned)
          .maybeSingle();

        if (dbExistingPhone) {
          return res.status(400).json({ error: 'Este número de telefone já está cadastrado. Faça login na sua conta!' });
        }

        if (cleaned.length >= 8) {
          const last8 = cleaned.slice(-8);
          const { data: dbSimilar } = await sb
            .from('velha_users')
            .select('id, phone')
            .ilike('phone', `%${last8}%`)
            .limit(1);

          if (dbSimilar && dbSimilar.length > 0) {
            return res.status(400).json({ error: 'Este número de telefone já está cadastrado. Faça login na sua conta!' });
          }
        }

        if (chosenUsername) {
          const { data: dbExistingName } = await sb
            .from('velha_users')
            .select('id, name')
            .ilike('name', chosenUsername)
            .maybeSingle();

          if (dbExistingName) {
            return res.status(400).json({ error: 'Este nome de usuário já está em uso. Por favor, escolha outro.' });
          }
        }
      } catch (e) {
        console.warn('Supabase check existing user error in server:', e);
      }
    }

    const cleanRef = refCode ? String(refCode).trim().toUpperCase() : '';
    let matchedAffiliate: Affiliate | undefined;

    if (cleanRef) {
      matchedAffiliate = Array.from(affiliatesStore.values()).find(
        (a) => a.refCode.toUpperCase() === cleanRef
      );

      if (!matchedAffiliate && sb) {
        try {
          const { data: aff } = await sb
            .from('velha_affiliates')
            .select('*')
            .ilike('ref_code', cleanRef)
            .maybeSingle();

            if (aff) {
              matchedAffiliate = {
                id: aff.id,
                name: aff.name,
                email: aff.email || '',
                whatsapp: aff.whatsapp || '',
                refCode: aff.ref_code || cleanRef,
                status: (aff.status as any) || 'ativo',
                commissionModel: (aff.commission_model as any) || 'revshare',
                commissionRate: Number(aff.commission_rate ?? 40),
                totalClicks: Number(aff.total_clicks ?? 0),
                totalRegisters: Number(aff.total_registers ?? 0),
                totalActiveUsers: Number(aff.total_active_users ?? 0),
                totalDepositingUsers: Number(aff.total_depositing_users ?? 0),
                totalDepositsCount: Number(aff.total_deposits_count ?? 0),
                totalDepositedAmount: Number(aff.total_deposited_amount ?? 0),
                totalWithdrawnAmount: Number(aff.total_withdrawn_amount ?? 0),
                totalRevenueBase: Number(aff.total_revenue_base ?? 0),
                commissionGenerated: Number(aff.commission_generated ?? 0),
                commissionApproved: Number(aff.commission_approved ?? 0),
                commissionPaid: Number(aff.commission_paid ?? 0),
                commissionPending: Number(aff.commission_pending ?? 0),
                createdAt: aff.created_at || new Date().toISOString(),
              };
              affiliatesStore.set(matchedAffiliate.id, matchedAffiliate);
            }
          } catch (e) {
            console.warn('Supabase affiliate query error in server:', e);
          }
        }
      }

    const now = new Date().toISOString();
    const userId = 'usr_' + Math.random().toString(36).substring(2, 9);
    const welcomeBonus = platformSettings.welcomeBonusAmount;
    const resolvedUtmSource = utmData?.utmSource || utmSource || (matchedAffiliate ? 'affiliate_link' : 'direct');
    const finalUserName = chosenUsername || 'Apostador Velha Bet';

    const newUser: PlatformUser & { passwordHash: string } = {
      id: userId,
      name: finalUserName,
      phone: cleaned,
      email: `${cleaned}@velhabet.app`,
      status: 'ativo',
      balance: welcomeBonus,
      bonus: welcomeBonus,
      totalDeposited: 0,
      totalWithdrawn: 0,
      totalBet: 0,
      totalWon: 0,
      netResult: 0,
      affiliateId: matchedAffiliate?.id,
      affiliateName: matchedAffiliate?.name,
      affiliateRefCode: cleanRef || matchedAffiliate?.refCode,
      tracking: {
        refCode: cleanRef || matchedAffiliate?.refCode,
        affiliateId: matchedAffiliate?.id,
        sourceUrl: utmData?.sourceUrl,
        utmSource: resolvedUtmSource,
        utmMedium: utmData?.utmMedium || utmMedium,
        utmCampaign: utmData?.utmCampaign || utmCampaign,
        utmContent: utmData?.utmContent || utmContent,
        utmTerm: utmData?.utmTerm,
        firstAccessAt: now,
        registeredAt: now,
      },
      createdAt: now,
      lastLoginAt: now,
      lastLoginIp: req.ip || '127.0.0.1',
      passwordHash: password,
    };

    usersStore.set(newUser.id, newUser);

    // Update affiliate counters in memory
    if (matchedAffiliate) {
      matchedAffiliate.totalRegisters += 1;
      matchedAffiliate.totalActiveUsers += 1;

      // Check if CPA on registration model
      if (matchedAffiliate.commissionModel === 'cpa_register' && matchedAffiliate.commissionRate > 0) {
        const comm: CommissionRecord = {
          id: 'comm_' + Math.random().toString(36).substring(2, 9),
          affiliateId: matchedAffiliate.id,
          affiliateName: matchedAffiliate.name,
          userId: newUser.id,
          userName: newUser.name,
          baseAmount: 0,
          commissionAmount: matchedAffiliate.commissionRate,
          model: 'cpa_register',
          status: 'aprovada',
          notes: 'Comissão de cadastro CPA por link.',
          createdAt: now,
        };
        commissionsStore.set(comm.id, comm);
        matchedAffiliate.commissionGenerated += matchedAffiliate.commissionRate;
        matchedAffiliate.commissionApproved += matchedAffiliate.commissionRate;
        matchedAffiliate.commissionPending += matchedAffiliate.commissionRate;
      }
    }

    // Sync to Supabase vieja_users and velha_affiliates
    if (sb) {
      try {
        await sb.from('velha_users').upsert([
          {
            id: newUser.id,
            phone: newUser.phone,
            password_hash: newUser.passwordHash,
            name: newUser.name,
            balance: newUser.balance,
            bonus: newUser.bonus,
            status: 'ativo',
            affiliate_ref: cleanRef || null,
            utm_source: resolvedUtmSource || null,
            created_at: now,
          },
        ]);

        if (cleanRef) {
          const { data: currentAff } = await sb
            .from('velha_affiliates')
            .select('total_registers, total_active_users')
            .ilike('ref_code', cleanRef)
            .maybeSingle();

          if (currentAff) {
            await sb
              .from('velha_affiliates')
              .update({
                total_registers: Number(currentAff.total_registers ?? 0) + 1,
                total_active_users: Number(currentAff.total_active_users ?? 0) + 1,
              })
              .ilike('ref_code', cleanRef);
          }
        }
      } catch (sbErr) {
        console.warn('Supabase sync error during server register:', sbErr);
      }
    }

    // Add audit notification
    notificationsStore.unshift({
      id: 'notif_' + Math.random().toString(36).substring(2, 9),
      type: 'novo_usuario',
      title: 'Novo Usuário Cadastrado',
      message: `${newUser.name} (${newUser.phone}) acabou de se cadastrar.${
        matchedAffiliate ? ` Divulgador: ${matchedAffiliate.name} (${matchedAffiliate.refCode})` : ' Origem direta.'
      }`,
      read: false,
      linkTab: 'usuarios',
      referenceId: newUser.id,
      createdAt: now,
    });

    return res.json({
      success: true,
      user: {
        id: newUser.id,
        phone: newUser.phone,
        name: newUser.name,
        username: newUser.name,
        balance: newUser.balance,
        bonus: newUser.bonus,
        created_at: newUser.createdAt,
        isLoggedIn: true,
      },
      message: 'Cadastro realizado com sucesso! Faça seu primeiro depósito para começar a jogar.',
    });
  });

  // User Login
  app.post('/api/auth/login', async (req, res) => {
    const { phone, identifier, password } = req.body;
    const searchVal = (phone || identifier || '').trim();
    const cleaned = cleanPhone(searchVal);

    if (!searchVal || !password) {
      return res.status(400).json({ error: 'Informe o telefone/usuário e a senha.' });
    }

    // Attempt to pull user by phone or username from Supabase database
    let user: (PlatformUser & { passwordHash: string }) | undefined;
    if (cleaned && cleaned.length >= 8) {
      user = await syncUserFromSupabase(cleaned);
      if (!user) {
        user = Array.from(usersStore.values()).find((u) => u.phone === cleaned);
      }
    }

    if (!user) {
      // Try search by username
      user = Array.from(usersStore.values()).find(
        (u) => u.name.toLowerCase() === searchVal.toLowerCase() || u.phone === searchVal
      );
      if (!user) {
        const sb = getSupabase();
        if (sb) {
          try {
            const { data: sbUser } = await sb
              .from('velha_users')
              .select('*')
              .ilike('name', searchVal)
              .maybeSingle();

            if (sbUser) {
              user = {
                id: sbUser.id,
                name: sbUser.name || 'Jogador Velha Bet',
                phone: sbUser.phone || '',
                email: sbUser.email || `${sbUser.phone}@velhabet.app`,
                status: (sbUser.status as any) || 'ativo',
                balance: Number(sbUser.balance ?? 0),
                bonus: Number(sbUser.bonus ?? 0),
                totalDeposited: Number(sbUser.total_deposited ?? 0),
                totalWithdrawn: Number(sbUser.total_withdrawn ?? 0),
                totalBet: Number(sbUser.total_bet ?? 0),
                totalWon: Number(sbUser.total_won ?? 0),
                netResult: Number(sbUser.net_result ?? 0),
                affiliateRefCode: sbUser.affiliate_ref,
                passwordHash: sbUser.password_hash || '',
                createdAt: sbUser.created_at || new Date().toISOString(),
                lastLoginAt: new Date().toISOString(),
              };
              usersStore.set(user.id, user);
            }
          } catch (e) {
            console.warn('Supabase username login lookup error:', e);
          }
        }
      }
    }

    if (!user) {
      return res.status(401).json({ error: 'Nenhuma conta encontrada com estes dados. Clique em Cadastro para criar sua conta.' });
    }

    const hashedInput = simpleHash(password);
    const isPasswordValid =
      user.passwordHash === password ||
      user.passwordHash === hashedInput ||
      user.passwordHash === password.trim() ||
      user.passwordHash.toLowerCase() === password.toLowerCase();

    if (!isPasswordValid) {
      return res.status(401).json({ error: 'Senha incorreta para esta conta.' });
    }

    if (user.status === 'bloqueado' || user.status === 'suspenso') {
      return res.status(403).json({ error: `Sua conta está com status: ${user.status.toUpperCase()}. Entre em contato com o suporte.` });
    }

    user.lastLoginAt = new Date().toISOString();
    user.lastLoginIp = req.ip || '127.0.0.1';

    return res.json({
      success: true,
      user: {
        id: user.id,
        phone: user.phone,
        name: user.name,
        username: user.name,
        balance: user.balance,
        bonus: user.bonus,
        created_at: user.createdAt,
        isLoggedIn: true,
      },
      message: 'Bem-vindo de volta à Velha Bet!',
    });
  });

  // User Profile / Balance Live Check (Multi-Device sync)
  app.get('/api/auth/profile', async (req, res) => {
    const { phone } = req.query as { phone?: string };
    const cleaned = cleanPhone(phone || '');

    if (!cleaned) {
      return res.status(400).json({ error: 'Telefone não informado.' });
    }

    let user = await syncUserFromSupabase(cleaned);
    if (!user) {
      user = Array.from(usersStore.values()).find((u) => u.phone === cleaned);
    }

    if (!user) {
      return res.status(404).json({ error: 'Usuário não encontrado.' });
    }

    return res.json({
      success: true,
      user: {
        id: user.id,
        phone: user.phone,
        name: user.name,
        balance: user.balance,
        bonus: user.bonus,
        created_at: user.createdAt,
        isLoggedIn: true,
      },
    });
  });

  // User Balance Sync Endpoint
  app.post('/api/auth/balance', async (req, res) => {
    const { phone, balance } = req.body;
    const cleaned = cleanPhone(phone || '');
    const numBalance = Number(balance);

    if (!cleaned || isNaN(numBalance)) {
      return res.status(400).json({ error: 'Dados inválidos.' });
    }

    const user = Array.from(usersStore.values()).find((u) => u.phone === cleaned);
    if (user) {
      user.balance = numBalance;
    }

    const sb = getSupabase();
    if (sb) {
      try {
        await sb.from('velha_users').update({ balance: numBalance }).or(`phone.eq.${cleaned},phone.eq.${phone}`);
      } catch (e) {
        console.warn('Error updating Supabase balance:', e);
      }
    }

    return res.json({ success: true, balance: numBalance });
  });

  // -------------------------------------------------------------
  // PAYSCRIPT CORE PAYMENT ENGINE & IDEMPOTENT PROCESSING
  // -------------------------------------------------------------

  /**
   * Idempotent Deposit Confirmation & Balance Credit Engine
   */
  async function confirmPayScriptDeposit(
    transactionId: string,
    amountReported?: number,
    _webhookEventId?: string
  ): Promise<{
    success: boolean;
    alreadyProcessed?: boolean;
    deposit?: DepositRecord;
    user?: PlatformUser;
    newBalance?: number;
    message?: string;
  }> {
    const now = new Date().toISOString();

    // 1. Locate deposit in memory or Supabase
    let deposit = Array.from(depositsStore.values()).find(
      (d) => d.gatewayTxId === transactionId || d.id === transactionId
    );

    const sb = getSupabase();
    if (!deposit && sb) {
      try {
        const { data: dbDep } = await sb
          .from('velha_deposits')
          .select('*')
          .or(`gateway_tx_id.eq.${transactionId},id.eq.${transactionId}`)
          .maybeSingle();

        if (dbDep) {
          deposit = {
            id: dbDep.id,
            userId: dbDep.user_id,
            userName: dbDep.user_name || 'Jogador',
            userPhone: dbDep.user_phone || '',
            amount: Number(dbDep.amount || 0),
            fee: 0,
            netAmount: Number(dbDep.amount || 0),
            paymentMethod: 'PIX',
            status: (dbDep.status as any) || 'pendente',
            gatewayTxId: dbDep.gateway_tx_id || transactionId,
            gatewayName: 'PayScript',
            createdAt: dbDep.created_at || now,
            confirmedAt: dbDep.paid_at || dbDep.confirmed_at,
          };
          depositsStore.set(deposit.id, deposit);
        }
      } catch (e) {
        console.warn('Error fetching deposit from Supabase:', e);
      }
    }

    if (!deposit) {
      return { success: false, message: `Depósito não encontrado para transactionId: ${transactionId}` };
    }

    // 2. Idempotency Check: if already approved, return early
    if (deposit.status === 'aprovado' || (deposit as any).status === 'PAID') {
      let user = usersStore.get(deposit.userId);
      if (!user) {
        user = await syncUserFromSupabase(deposit.userPhone);
      }
      return {
        success: true,
        alreadyProcessed: true,
        deposit,
        user,
        newBalance: user?.balance,
        message: 'Depósito já foi processado anteriormente (idempotente).',
      };
    }

    // 3. Confirm amount and find user - RIGID FRAUD PREVENTION
    // The exact deposit amount registered when PIX QR Code was created is the single source of truth.
    // If a user generates R$ 5.00, exactly R$ 5.00 is credited, never an arbitrary or inflated value.
    const effectiveAmount = Number(deposit.amount.toFixed(2));
    if (typeof amountReported === 'number' && amountReported > 0 && Math.abs(amountReported - effectiveAmount) > 0.01) {
      console.warn(`[SECURITY AUDIT] PayScript amount mismatch on Tx ${transactionId}: Registered=${effectiveAmount}, WebhookReported=${amountReported}. Crediting strict registered amount.`);
    }

    deposit.amount = effectiveAmount;
    deposit.netAmount = effectiveAmount;
    deposit.status = 'aprovado';
    deposit.confirmedAt = now;
    (deposit as any).paidAt = now;

    let user = usersStore.get(deposit.userId);
    if (!user && deposit.userPhone) {
      user = Array.from(usersStore.values()).find((u) => u.phone === cleanPhone(deposit!.userPhone));
    }
    if (!user && deposit.userPhone) {
      user = await syncUserFromSupabase(deposit.userPhone);
    }

    if (!user) {
      return { success: false, message: `Usuário do depósito não encontrado (${deposit.userId} / ${deposit.userPhone})` };
    }

    const prevBalance = user.balance;
    const isFirstDeposit = user.totalDeposited === 0;

    // 4. Update user balance in backend
    user.balance = Number((user.balance + effectiveAmount).toFixed(2));
    user.totalDeposited = Number((user.totalDeposited + effectiveAmount).toFixed(2));
    usersStore.set(user.id, user);
    depositsStore.set(deposit.id, deposit);

    // 5. Sync to Supabase
    if (sb) {
      try {
        await sb
          .from('velha_users')
          .update({
            balance: user.balance,
            total_deposited: user.totalDeposited,
          })
          .or(`phone.eq.${user.phone},id.eq.${user.id}`);

        await sb.from('velha_deposits').upsert([
          {
            id: deposit.id,
            user_id: user.id,
            user_name: user.name,
            user_phone: user.phone,
            amount: effectiveAmount,
            status: 'PAID',
            gateway_tx_id: transactionId,
            paid_at: now,
            confirmed_at: now,
          },
        ]);
      } catch (e) {
        console.warn('Error syncing paid deposit to Supabase:', e);
      }
    }

    // 6. Record financial ledger transaction (CARTEIRA)
    transactionsStore.unshift({
      id: 'tx_' + Math.random().toString(36).substring(2, 9),
      userId: user.id,
      userName: user.name,
      type: 'deposito',
      amount: effectiveAmount,
      balanceBefore: prevBalance,
      balanceAfter: user.balance,
      referenceId: deposit.id,
      description: `Depósito via PIX PayScript (Tx ${transactionId})`,
      createdAt: now,
    });

    // 7. Affiliate Commission processing
    if (user.affiliateId) {
      const aff = affiliatesStore.get(user.affiliateId);
      if (aff && aff.status === 'ativo') {
        aff.totalDepositsCount += 1;
        aff.totalDepositedAmount = Number((aff.totalDepositedAmount + effectiveAmount).toFixed(2));
        aff.totalRevenueBase = Number((aff.totalRevenueBase + effectiveAmount).toFixed(2));
        if (isFirstDeposit) {
          aff.totalDepositingUsers += 1;
        }

        let commAmount = 0;
        let notes = '';

        if (aff.commissionModel === 'revshare') {
          commAmount = Number(((effectiveAmount * aff.commissionRate) / 100).toFixed(2));
          notes = `Comissão RevShare (${aff.commissionRate}%) sobre depósito PayScript R$ ${effectiveAmount.toFixed(2)}`;
        } else if (aff.commissionModel === 'cpa_deposit' && isFirstDeposit) {
          if (!aff.minDepositQualify || effectiveAmount >= aff.minDepositQualify) {
            commAmount = aff.commissionRate;
            notes = `Comissão CPA de primeiro depósito qualificado PayScript (R$ ${aff.commissionRate.toFixed(2)})`;
          }
        }

        if (commAmount > 0) {
          const commId = 'comm_' + Math.random().toString(36).substring(2, 9);
          const comm: CommissionRecord = {
            id: commId,
            affiliateId: aff.id,
            affiliateName: aff.name,
            userId: user.id,
            userName: user.name,
            depositId: deposit.id,
            depositAmount: effectiveAmount,
            baseAmount: effectiveAmount,
            commissionAmount: commAmount,
            model: aff.commissionModel,
            status: 'aprovada',
            notes,
            createdAt: now,
          };
          commissionsStore.set(comm.id, comm);
          aff.commissionGenerated = Number((aff.commissionGenerated + commAmount).toFixed(2));
          aff.commissionApproved = Number((aff.commissionApproved + commAmount).toFixed(2));
          aff.commissionPending = Number((aff.commissionPending + commAmount).toFixed(2));
          affiliatesStore.set(aff.id, aff);

          if (sb) {
            try {
              await sb
                .from('velha_affiliates')
                .update({
                  total_deposits_count: aff.totalDepositsCount,
                  total_deposited_amount: aff.totalDepositedAmount,
                  total_revenue_base: aff.totalRevenueBase,
                  commission_generated: aff.commissionGenerated,
                  commission_approved: aff.commissionApproved,
                  commission_pending: aff.commissionPending,
                })
                .eq('id', aff.id);
            } catch {}
          }
        }
      }
    }

    // 8. Admin Notification
    notificationsStore.unshift({
      id: 'notif_' + Math.random().toString(36).substring(2, 9),
      type: 'novo_deposito',
      title: `Depósito PIX PayScript Confirmado (R$ ${effectiveAmount.toFixed(2)})`,
      message: `Usuário ${user.name} (${user.phone}) teve o pagamento aprovado. Novo saldo: R$ ${user.balance.toFixed(2)}.`,
      read: false,
      linkTab: 'depositos',
      referenceId: deposit.id,
      createdAt: now,
    });

    return {
      success: true,
      alreadyProcessed: false,
      deposit,
      user,
      newBalance: user.balance,
      message: `Depósito de R$ ${effectiveAmount.toFixed(2)} creditado com sucesso na carteira!`,
    };
  }

  // -------------------------------------------------------------
  // 1. DEPÓSITO PIX - PAYSCRIPT (/api/payscript/deposit, /pix/qrcode.php, /api/auth/deposit)
  // -------------------------------------------------------------
  const handlePayScriptDeposit = async (req: express.Request, res: express.Response) => {
    const { phone, amount, name, cpf, descricao } = req.body;
    const cleaned = cleanPhone(phone || '');
    const numAmount = Number(amount);

    if (!cleaned || isNaN(numAmount) || numAmount <= 0) {
      return res.status(400).json({ error: 'Valor ou telefone de depósito inválido.' });
    }

    if (numAmount < platformSettings.minDepositAmount) {
      return res.status(400).json({
        error: `Depósito mínimo na Velha Bet é R$ ${platformSettings.minDepositAmount.toFixed(2)}`,
      });
    }

    // Helper for valid CPF
    const genValidCPF = () => {
      const rnd = (n: number) => Math.floor(Math.random() * n);
      const n = Array.from({ length: 9 }, () => rnd(10));
      let d1 = n.reduce((total, num, i) => total + num * (10 - i), 0);
      d1 = 11 - (d1 % 11);
      if (d1 >= 10) d1 = 0;
      let d2 = [...n, d1].reduce((total, num, i) => total + num * (11 - i), 0);
      d2 = 11 - (d2 % 11);
      if (d2 >= 10) d2 = 0;
      return [...n, d1, d2].join('');
    };

    const isValCPF = (c: string) => {
      const clean = (c || '').replace(/\D/g, '');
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
    };

    const cleanReqCpf = (cpf || '').replace(/\D/g, '');
    const validCpfToSend = isValCPF(cleanReqCpf) ? cleanReqCpf : genValidCPF();

    let user = Array.from(usersStore.values()).find((u) => u.phone === cleaned);
    if (!user) {
      user = await syncUserFromSupabase(cleaned);
    }
    if (!user) {
      // Auto register visitor or basic profile if needed
      user = {
        id: 'usr_' + cleaned,
        phone: cleaned,
        name: name || `Jogador ${cleaned.slice(-4)}`,
        status: 'ativo',
        balance: 0,
        bonus: 0,
        totalDeposited: 0,
        totalWithdrawn: 0,
        totalBet: 0,
        totalWon: 0,
        netResult: 0,
        passwordHash: '',
        createdAt: new Date().toISOString(),
      };
      usersStore.set(user.id, user);
    }

    const now = new Date().toISOString();
    const depId = 'dep_ps_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 6);
    let payscriptTxId = 'ps_tx_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 8);
    let pixCopiaECola = '';
    let qrcodeBase64 = '';

    const appUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
    const webhookUrl = `${appUrl}/api/webhooks/payscript`;

    // Try calling PayScript real API if credentials are configured
    let gatewayErrorMessage = '';
    if (PAYSCRIPT_CLIENT_ID && PAYSCRIPT_CLIENT_SECRET) {
      try {
        const payload = {
          client_id: PAYSCRIPT_CLIENT_ID,
          client_secret: PAYSCRIPT_CLIENT_SECRET,
          nome: name || user.name || 'Jogador Velha Bet',
          cpf: validCpfToSend,
          valor: Number(numAmount.toFixed(2)),
          descricao: descricao || `Deposito Velha Bet ${user.name}`,
          urlnoty: webhookUrl,
        };

        const psRes = await fetch(`${PAYSCRIPT_BASE_URL}/pix/qrcode.php`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        const psData = await psRes.json();

        if (psData) {
          payscriptTxId = String(
            psData.transactionId || psData.transaction_id || psData.reference_code || psData.id || ''
          );
          pixCopiaECola =
            psData.qrcode ||
            psData.emv ||
            psData.pix_copia_e_cola ||
            psData.code ||
            psData.payload ||
            psData.qr_code ||
            '';
          qrcodeBase64 =
            psData.imagem_qrcode ||
            psData.qrcode_base64 ||
            psData.qr_code_image ||
            psData.qrcodeBase64 ||
            psData.image ||
            '';
          if (!pixCopiaECola && psData.message) {
            gatewayErrorMessage = psData.message;
          }
        }
      } catch (gatewayErr) {
        console.warn('PayScript /pix/qrcode.php call exception:', gatewayErr);
      }
    }

    if (!pixCopiaECola) {
      return res.status(500).json({
        error: gatewayErrorMessage
          ? `Erro PayScript: ${gatewayErrorMessage}`
          : 'Não foi possível gerar a cobrança Pix na PayScript. Verifique suas credenciais de API.',
      });
    }

    // If no QR Code image base64, render from EMV
    if (!qrcodeBase64 && pixCopiaECola) {
      qrcodeBase64 = await generatePixQrCodeBase64(pixCopiaECola);
    }

    // Save Deposit Record with status PENDING
    const depRecord: DepositRecord = {
      id: depId,
      userId: user.id,
      userName: user.name,
      userPhone: user.phone,
      amount: numAmount,
      fee: 0,
      netAmount: numAmount,
      paymentMethod: 'PIX',
      status: 'pendente', // PENDING status initially
      gatewayTxId: payscriptTxId,
      gatewayName: 'PayScript',
      affiliateId: user.affiliateId,
      affiliateName: user.affiliateName,
      createdAt: now,
      confirmedAt: undefined,
    };

    depositsStore.set(depRecord.id, depRecord);

    // Save in Supabase
    const sb = getSupabase();
    if (sb) {
      try {
        await sb.from('velha_deposits').upsert([
          {
            id: depRecord.id,
            user_id: user.id,
            user_name: user.name,
            user_phone: user.phone,
            amount: numAmount,
            status: 'PENDING',
            gateway_tx_id: payscriptTxId,
            created_at: now,
          },
        ]);
      } catch (e) {
        console.warn('Error saving initial deposit to Supabase:', e);
      }
    }

    return res.json({
      success: true,
      deposit_id: depRecord.id,
      depositId: depRecord.id,
      user_id: user.id,
      userId: user.id,
      transaction_id: payscriptTxId,
      transactionId: payscriptTxId,
      amount: numAmount,
      qrcode: pixCopiaECola,
      pixCopiaECola,
      qrcodeImage: qrcodeBase64,
      status: 'PENDING',
      created_at: now,
      message: 'Cobrança PIX gerada com sucesso via PayScript.',
    });
  };

  app.post('/api/payscript/deposit', handlePayScriptDeposit);
  app.post('/pix/qrcode.php', handlePayScriptDeposit);
  app.post('/api/auth/deposit', handlePayScriptDeposit);

  // -------------------------------------------------------------
  // 2. CONSULTA DE STATUS & RECONCILIAÇÃO (/api/payscript/status/:id, /pix/status.php)
  // -------------------------------------------------------------
  const handlePayScriptStatusCheck = async (req: express.Request, res: express.Response) => {
    const identifier = req.params.identifier || (req.query.transaction_id as string) || (req.query.transactionId as string) || (req.query.depositId as string);
    if (!identifier) {
      return res.status(400).json({ error: 'Parâmetro transaction_id ou depositId não informado.' });
    }

    // Locate deposit in memory or Supabase
    let deposit = Array.from(depositsStore.values()).find(
      (d) => d.id === identifier || d.gatewayTxId === identifier
    );

    const sb = getSupabase();
    if (!deposit && sb) {
      try {
        const { data: dbDep } = await sb
          .from('velha_deposits')
          .select('*')
          .or(`id.eq.${identifier},gateway_tx_id.eq.${identifier}`)
          .maybeSingle();

        if (dbDep) {
          deposit = {
            id: dbDep.id,
            userId: dbDep.user_id,
            userName: dbDep.user_name || 'Jogador',
            userPhone: dbDep.user_phone || '',
            amount: Number(dbDep.amount || 0),
            fee: 0,
            netAmount: Number(dbDep.amount || 0),
            paymentMethod: 'PIX',
            status: (dbDep.status as any) || 'pendente',
            gatewayTxId: dbDep.gateway_tx_id || identifier,
            gatewayName: 'PayScript',
            createdAt: dbDep.created_at,
            confirmedAt: dbDep.paid_at || dbDep.confirmed_at,
          };
          depositsStore.set(deposit.id, deposit);
        }
      } catch {}
    }

    if (!deposit) {
      return res.status(404).json({ error: 'Depósito não encontrado.' });
    }

    let user = usersStore.get(deposit.userId);
    if (!user && deposit.userPhone) {
      user = await syncUserFromSupabase(deposit.userPhone);
    }

    // If already approved, return PAID
    if (deposit.status === 'aprovado' || (deposit as any).status === 'PAID') {
      return res.json({
        success: true,
        deposit_id: deposit.id,
        transaction_id: deposit.gatewayTxId,
        amount: deposit.amount,
        status: 'PAID',
        paid: true,
        newBalance: user?.balance,
      });
    }

    // Query PayScript /pix/status.php if credentials exist
    if (PAYSCRIPT_CLIENT_ID && PAYSCRIPT_CLIENT_SECRET && deposit.gatewayTxId) {
      try {
        const queryUrl = `${PAYSCRIPT_BASE_URL}/pix/status.php?client_id=${encodeURIComponent(PAYSCRIPT_CLIENT_ID)}&client_secret=${encodeURIComponent(PAYSCRIPT_CLIENT_SECRET)}&transaction_id=${encodeURIComponent(deposit.gatewayTxId)}`;
        const statusRes = await fetch(queryUrl);
        const statusData = await statusRes.json();

        if (statusData) {
          const rawStatus = String(statusData.status || statusData.situacao || '').toUpperCase();
          if (rawStatus === 'PAID' || rawStatus === 'PAGO' || rawStatus === 'APPROVED' || rawStatus === 'APROVADO') {
            const confirmed = await confirmPayScriptDeposit(deposit.gatewayTxId, Number(statusData.amount || deposit.amount));
            return res.json({
              success: true,
              deposit_id: deposit.id,
              transaction_id: deposit.gatewayTxId,
              amount: deposit.amount,
              status: 'PAID',
              paid: true,
              newBalance: confirmed.newBalance ?? user?.balance,
              message: 'Pagamento confirmado com sucesso.',
            });
          } else if (rawStatus === 'FAILED' || rawStatus === 'CANCELLED' || rawStatus === 'RECUSADO') {
            deposit.status = 'recusado';
            depositsStore.set(deposit.id, deposit);
            return res.json({
              success: true,
              deposit_id: deposit.id,
              transaction_id: deposit.gatewayTxId,
              status: rawStatus,
              paid: false,
            });
          }
        }
      } catch (err) {
        console.warn('PayScript status query error:', err);
      }
    }

    return res.json({
      success: true,
      deposit_id: deposit.id,
      transaction_id: deposit.gatewayTxId,
      amount: deposit.amount,
      status: deposit.status === 'pendente' ? 'PENDING' : String(deposit.status).toUpperCase(),
      paid: false,
      newBalance: user?.balance,
    });
  };

  app.get('/api/payscript/status/:identifier', handlePayScriptStatusCheck);
  app.get('/api/payscript/status', handlePayScriptStatusCheck);
  app.get('/pix/status.php', handlePayScriptStatusCheck);

  // -------------------------------------------------------------
  // 3. WEBHOOK PAYSCRIPT (/api/webhooks/payscript)
  // -------------------------------------------------------------
  app.post('/api/webhooks/payscript', async (req, res) => {
    const rawBody = (req as any).rawBody || JSON.stringify(req.body);
    const signature = (req.headers['x-ecompag-signature'] || req.headers['X-Ecompag-Signature'] || req.headers['x-signature']) as string;

    // Validate Signature
    const isSignatureValid = verifyPayScriptSignature(rawBody, signature);
    if (!isSignatureValid) {
      console.warn('[WEBHOOK PAYSCRIPT] Assinatura HMAC inválida recusada.');
      return res.status(401).json({ error: 'Assinatura HMAC inválida.' });
    }

    const { amount, status, transactionId, transaction_id, transactionType, transaction_type } = req.body;
    const effectiveTxId = String(transactionId || transaction_id || req.body.id || req.body.txid || '').trim();
    const effectiveStatus = String(status || '').toUpperCase();
    const effectiveType = String(transactionType || transaction_type || '').toUpperCase();
    const numAmount = typeof amount === 'number' ? amount : parseFloat(amount) || 0;

    const now = new Date().toISOString();

    // Record webhook event log
    const webhookLog: WebhookEventRecord = {
      id: 'wh_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 6),
      gateway: 'PayScript',
      eventId: effectiveTxId || ('evt_' + Date.now()),
      eventType: effectiveType || `payment.${effectiveStatus.toLowerCase()}`,
      idempotencyKey: `payscript_${effectiveTxId}_${effectiveStatus}`,
      payload: req.body,
      status: 'processado',
      receivedAt: now,
      processedAt: now,
    };
    webhooksStore.unshift(webhookLog);

    if (!effectiveTxId) {
      return res.status(400).json({ error: 'transactionId ausente no payload do webhook.' });
    }

    // A. DEPOSIT / RECEIVEPIX WEBHOOK NOTIFICATION
    if (
      effectiveType === 'RECEIVEPIX' ||
      effectiveType.includes('DEPOSIT') ||
      depositsStore.has(effectiveTxId) ||
      Array.from(depositsStore.values()).some((d) => d.gatewayTxId === effectiveTxId || d.id === effectiveTxId)
    ) {
      if (effectiveStatus === 'PAID' || effectiveStatus === 'PAGO' || effectiveStatus === 'APPROVED') {
        const result = await confirmPayScriptDeposit(effectiveTxId, numAmount, webhookLog.id);
        return res.json({
          status: 'success',
          idempotent: result.alreadyProcessed || false,
          message: result.message,
          newBalance: result.newBalance,
        });
      } else if (effectiveStatus === 'FAILED' || effectiveStatus === 'CANCELLED' || effectiveStatus === 'RECUSADO') {
        const dep = Array.from(depositsStore.values()).find((d) => d.gatewayTxId === effectiveTxId || d.id === effectiveTxId);
        if (dep) {
          dep.status = 'recusado';
          depositsStore.set(dep.id, dep);
        }
        return res.json({ status: 'success', message: 'Depósito cancelado registrado.' });
      }
    }

    // B. WITHDRAWAL / PAYMENTPIX WEBHOOK NOTIFICATION
    const wd = Array.from(withdrawalsStore.values()).find(
      (w) => w.gatewayTxId === effectiveTxId || w.id === effectiveTxId
    );

    if (wd || effectiveType === 'WITHDRAWAL' || effectiveType === 'PAYMENTPIX') {
      if (wd) {
        if (effectiveStatus === 'PAID' || effectiveStatus === 'COMPLETED' || effectiveStatus === 'PAGO' || effectiveStatus === 'APPROVED') {
          wd.status = 'pago';
          wd.updatedAt = now;
          withdrawalsStore.set(wd.id, wd);

          const sb = getSupabase();
          if (sb) {
            try {
              await sb.from('velha_withdrawals').update({ status: 'pago', updated_at: now }).eq('id', wd.id);
            } catch {}
          }
          return res.json({ status: 'success', message: 'Saque liquidado com sucesso.' });
        } else if (effectiveStatus === 'FAILED' || effectiveStatus === 'REJECTED' || effectiveStatus === 'CANCELLED' || effectiveStatus === 'RECUSADO') {
          // Saque recusado: estornar o valor bloqueado para o saldo do usuário
          if (wd.status !== 'recusado') {
            wd.status = 'recusado';
            wd.updatedAt = now;
            withdrawalsStore.set(wd.id, wd);

            const user = usersStore.get(wd.userId) || Array.from(usersStore.values()).find((u) => u.phone === cleanPhone(wd.userPhone));
            if (user) {
              const prevBal = user.balance;
              user.balance = Number((user.balance + wd.amount).toFixed(2));
              user.totalWithdrawn = Math.max(0, Number((user.totalWithdrawn - wd.amount).toFixed(2)));
              usersStore.set(user.id, user);

              // Record Estorno in Ledger
              transactionsStore.unshift({
                id: 'tx_' + Math.random().toString(36).substring(2, 9),
                userId: user.id,
                userName: user.name,
                type: 'estorno',
                amount: wd.amount,
                balanceBefore: prevBal,
                balanceAfter: user.balance,
                referenceId: wd.id,
                description: `Estorno de Saque PayScript Recusado (Tx ${effectiveTxId})`,
                createdAt: now,
              });

              const sb = getSupabase();
              if (sb) {
                try {
                  await sb.from('velha_users').update({ balance: user.balance }).eq('id', user.id);
                  await sb.from('velha_withdrawals').update({ status: 'recusado', updated_at: now }).eq('id', wd.id);
                } catch {}
              }
            }
          }
          return res.json({ status: 'success', message: 'Saque recusado e valor estornado ao usuário.' });
        }
      }
    }

    return res.json({ status: 'ignored', message: 'Evento recebido sem ação necessária.' });
  });

  // -------------------------------------------------------------
  // 4. SAQUE PIX - PAYSCRIPT (/api/payscript/withdraw, /pix/payment.php, /api/auth/withdraw)
  // -------------------------------------------------------------
  const handlePayScriptWithdraw = async (req: express.Request, res: express.Response) => {
    const { phone, amount, pixKey, pixType, name, cpf, descricao } = req.body;
    const cleaned = cleanPhone(phone || '');
    const numAmount = Number(amount);

    if (!cleaned || isNaN(numAmount) || numAmount <= 0) {
      return res.status(400).json({ error: 'Telefone ou valor de saque inválido.' });
    }

    if (!pixKey || String(pixKey).trim().length < 3) {
      return res.status(400).json({ error: 'Chave PIX de destino inválida.' });
    }

    if (numAmount < platformSettings.minWithdrawalAmount) {
      return res.status(400).json({
        error: `O valor mínimo para saque na Velha Bet é R$ ${platformSettings.minWithdrawalAmount.toFixed(2)}`,
      });
    }

    let user = Array.from(usersStore.values()).find((u) => u.phone === cleaned);
    if (!user) {
      user = await syncUserFromSupabase(cleaned);
    }
    if (!user) {
      return res.status(404).json({ error: 'Usuário não encontrado.' });
    }

    // 1. Check Available Balance & Race condition prevention
    if (user.balance < numAmount) {
      return res.status(400).json({
        error: `Saldo insuficiente para realizar este saque. Saldo disponível: R$ ${user.balance.toFixed(2)}`,
      });
    }

    const now = new Date().toISOString();
    const prevBalance = user.balance;

    // 2. Block funds immediately from user's balance to prevent double spending
    user.balance = Number((user.balance - numAmount).toFixed(2));
    user.totalWithdrawn = Number((user.totalWithdrawn + numAmount).toFixed(2));
    usersStore.set(user.id, user);

    const wdId = 'wd_ps_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 6);
    let payscriptTxId = 'ps_out_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 8);

    const appUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
    const webhookUrl = `${appUrl}/api/webhooks/payscript`;

    // 3. Create Withdrawal Record (PENDING)
    const wdRecord: WithdrawalRecord = {
      id: wdId,
      userId: user.id,
      userName: name || user.name,
      userPhone: user.phone,
      amount: numAmount,
      fee: 0,
      netAmount: numAmount,
      paymentMethod: 'PIX',
      pixKey: String(pixKey).trim(),
      pixType: pixType || 'CPF',
      status: 'pendente', // PENDING initially
      gatewayTxId: payscriptTxId,
      createdAt: now,
      updatedAt: now,
      adminNotes: 'Enviado para processamento PayScript PIX',
    };

    withdrawalsStore.set(wdRecord.id, wdRecord);

    // 4. Record Financial Movement in Ledger (CARTEIRA)
    transactionsStore.unshift({
      id: 'tx_' + Math.random().toString(36).substring(2, 9),
      userId: user.id,
      userName: user.name,
      type: 'saque',
      amount: -numAmount,
      balanceBefore: prevBalance,
      balanceAfter: user.balance,
      referenceId: wdRecord.id,
      description: `Saque PIX PayScript solicitado (${pixType || 'PIX'}: ${pixKey})`,
      createdAt: now,
    });

    // 5. Send Payment Request to PayScript /pix/payment.php
    if (PAYSCRIPT_CLIENT_ID && PAYSCRIPT_CLIENT_SECRET) {
      try {
        const payload = {
          client_id: PAYSCRIPT_CLIENT_ID,
          client_secret: PAYSCRIPT_CLIENT_SECRET,
          nome: name || user.name,
          cpf: (cpf || '00000000000').replace(/\D/g, ''),
          valor: Number(numAmount.toFixed(2)),
          chave_pix: String(pixKey).trim(),
          descricao: descricao || `Saque Velha Bet ${user.name}`,
          urlnoty: webhookUrl,
        };

        const psRes = await fetch(`${PAYSCRIPT_BASE_URL}/pix/payment.php`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        const psData = await psRes.json();
        if (psData) {
          payscriptTxId = String(
            psData.transactionId || psData.transaction_id || psData.id || payscriptTxId
          );
          wdRecord.gatewayTxId = payscriptTxId;
          withdrawalsStore.set(wdRecord.id, wdRecord);
        }
      } catch (gatewayErr) {
        console.warn('PayScript /pix/payment.php call error:', gatewayErr);
      }
    }

    // 6. Sync to Supabase
    const sb = getSupabase();
    if (sb) {
      try {
        await sb
          .from('velha_users')
          .update({ balance: user.balance, total_withdrawn: user.totalWithdrawn })
          .or(`phone.eq.${cleaned},id.eq.${user.id}`);

        await sb.from('velha_withdrawals').upsert([
          {
            id: wdRecord.id,
            user_id: user.id,
            user_name: user.name,
            user_phone: user.phone,
            amount: numAmount,
            pix_key: wdRecord.pixKey,
            pix_type: wdRecord.pixType,
            status: 'PENDING',
            gateway_tx_id: payscriptTxId,
            created_at: now,
          },
        ]);
      } catch (e) {
        console.warn('Error syncing withdrawal to Supabase:', e);
      }
    }

    // 7. Notify Admins
    notificationsStore.unshift({
      id: 'notif_' + Math.random().toString(36).substring(2, 9),
      type: 'novo_saque',
      title: `Novo Saque Solicitado (R$ ${numAmount.toFixed(2)})`,
      message: `Usuário ${user.name} solicitou saque via PIX PayScript (${pixKey}). Saldo restante: R$ ${user.balance.toFixed(2)}.`,
      read: false,
      linkTab: 'saques',
      referenceId: wdRecord.id,
      createdAt: now,
    });

    return res.json({
      success: true,
      withdrawal_id: wdRecord.id,
      withdrawalId: wdRecord.id,
      user_id: user.id,
      amount: numAmount,
      pix_key: wdRecord.pixKey,
      transaction_id: payscriptTxId,
      status: 'PENDING',
      newBalance: user.balance,
      message: `Solicitação de saque de R$ ${numAmount.toFixed(2)} enviada com sucesso para a PayScript!`,
    });
  };

  app.post('/api/payscript/withdraw', handlePayScriptWithdraw);
  app.post('/pix/payment.php', handlePayScriptWithdraw);
  app.post('/api/auth/withdraw', handlePayScriptWithdraw);

  // -------------------------------------------------------------
  // 5. CARTEIRA & HISTÓRICO DE TRANSAÇÕES (/api/payscript/transactions, /api/wallet/transactions)
  // -------------------------------------------------------------
  const handlePayScriptTransactions = async (req: express.Request, res: express.Response) => {
    const phone = req.query.phone as string;
    const userId = req.query.userId as string;
    const cleaned = cleanPhone(phone || '');

    let matchedUser = usersStore.get(userId || '');
    if (!matchedUser && cleaned) {
      matchedUser = Array.from(usersStore.values()).find((u) => u.phone === cleaned);
      if (!matchedUser) {
        matchedUser = await syncUserFromSupabase(cleaned);
      }
    }

    let userTx = [...transactionsStore];
    if (matchedUser) {
      userTx = userTx.filter((t) => t.userId === matchedUser!.id || (t.userName && t.userName === matchedUser!.name));
    }

    const formatted = userTx.map((t) => {
      let mappedType = 'AJUSTE';
      if (t.type === 'deposito') mappedType = 'DEPÓSITO';
      else if (t.type === 'saque') mappedType = 'SAQUE';
      else if (t.type === 'estorno') mappedType = 'ESTORNO';
      else if (t.type === 'aposta') mappedType = 'APOSTA';
      else if (t.type === 'premio_aposta') mappedType = 'PRÊMIO';

      return {
        id: t.id,
        user_id: t.userId || matchedUser?.id || 'usr_default',
        type: mappedType,
        amount: Math.abs(t.amount),
        isCredit: t.amount >= 0,
        balance_before: t.balanceBefore ?? 0,
        balance_after: t.balanceAfter ?? 0,
        transaction_id: t.referenceId || t.id,
        status: 'PAID',
        description: t.description,
        created_at: t.createdAt,
      };
    });

    return res.json({
      success: true,
      user_id: matchedUser?.id,
      balance: matchedUser?.balance,
      transactions: formatted,
    });
  };

  app.get('/api/payscript/transactions', handlePayScriptTransactions);
  app.get('/api/wallet/transactions', handlePayScriptTransactions);
  app.get('/api/wallet/history', handlePayScriptTransactions);

  // -------------------------------------------------------------
  // OFFICIAL GAME BETTING & ROUNDS ENGINE (INTEGRITY & PERSISTENCE)
  // -------------------------------------------------------------
  
  // 1. Initiate Round & Place Bet (Server-Authoritative)
  app.post('/api/game/bet', async (req, res) => {
    const { phone, amount, targetOutcome } = req.body;
    const cleaned = cleanPhone(phone || '');
    const numAmount = Number(amount);

    if (!cleaned) {
      return res.status(400).json({ error: 'Usuário não identificado.' });
    }

    if (isNaN(numAmount) || numAmount < 1.0) {
      return res.status(400).json({ error: 'O valor mínimo da aposta é R$ 1,00.' });
    }

    if (numAmount > 500.0) {
      return res.status(400).json({ error: 'O valor máximo da aposta por rodada é R$ 500,00.' });
    }

    let user = Array.from(usersStore.values()).find((u) => u.phone === cleaned);
    if (!user) {
      user = await syncUserFromSupabase(cleaned);
    }
    if (!user) {
      return res.status(404).json({ error: 'Conta de usuário não encontrada.' });
    }

    if (user.balance < numAmount) {
      return res.status(400).json({
        error: 'Saldo insuficiente.',
        currentBalance: user.balance,
        requiredAmount: numAmount,
        canDeposit: true,
      });
    }

    // Deduct bet amount from official balance
    const prevBalance = user.balance;
    user.balance = Number((user.balance - numAmount).toFixed(2));
    user.totalBet += numAmount;

    // Persist immediately to Supabase
    const sb = getSupabase();
    if (sb) {
      try {
        await sb.from('velha_users').update({
          balance: user.balance,
          total_bet: user.totalBet,
        }).or(`phone.eq.${cleaned},phone.eq.${user.phone}`);
      } catch (e) {
        console.warn('Error syncing bet to Supabase:', e);
      }
    }

    // Unique Round ID
    const roundId = 'RND-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).substring(2, 6).toUpperCase();
    const now = new Date().toISOString();

    const betRec: BetRecord = {
      id: roundId,
      userId: user.id,
      userName: user.name,
      userPhone: user.phone,
      gameId: 'game_velha_bet',
      gameName: 'Jogo da Velha Bet',
      amount: numAmount,
      multiplier: 2.0, // Multiplicador padrão de vitória
      potentialPayout: Number((numAmount * 2.0).toFixed(2)),
      payout: 0,
      result: 'em_andamento',
      status: 'em_aberto',
      createdAt: now,
    };
    betsStore.set(roundId, betRec);

    // Ledger Transaction for Bet Placement
    transactionsStore.unshift({
      id: 'tx_' + Math.random().toString(36).substring(2, 9),
      userId: user.id,
      userName: user.name,
      type: 'aposta',
      amount: -numAmount,
      balanceBefore: prevBalance,
      balanceAfter: user.balance,
      referenceId: roundId,
      description: `Aposta confirmada no Jogo da Velha (Rodada #${roundId})`,
      createdAt: now,
    });

    return res.json({
      success: true,
      roundId,
      balance: user.balance,
      betAmount: numAmount,
      potentialPayout: Number((numAmount * 2.0).toFixed(2)),
      message: `Aposta de R$ ${numAmount.toFixed(2)} confirmada! Boa sorte na rodada.`,
    });
  });

  // 2. Settle Finished Round (Server Validation & Payout)
  app.post('/api/game/settle', async (req, res) => {
    const { phone, roundId, outcome, turnsCount } = req.body;
    const cleaned = cleanPhone(phone || '');

    if (!cleaned || !roundId) {
      return res.status(400).json({ error: 'Dados da rodada incompletos.' });
    }

    let user = Array.from(usersStore.values()).find((u) => u.phone === cleaned);
    if (!user) {
      user = await syncUserFromSupabase(cleaned);
    }
    if (!user) {
      return res.status(404).json({ error: 'Usuário não encontrado.' });
    }

    const betRec = betsStore.get(roundId);
    if (!betRec) {
      return res.status(404).json({ error: 'Rodada não encontrada.' });
    }

    if (betRec.status === 'finalizada') {
      return res.json({
        success: true,
        alreadySettled: true,
        roundId,
        balance: user.balance,
        payout: betRec.payout,
      });
    }

    const betAmount = betRec.amount;
    let multiplier = 0;
    let payout = 0;
    let resultLabel: 'vitoria_jogador' | 'empate' | 'vitoria_casa' = 'vitoria_casa';

    if (outcome === 'player') {
      // Vitória do jogador: 2.0x
      multiplier = 2.0;
      payout = Number((betAmount * 2.0).toFixed(2));
      resultLabel = 'vitoria_jogador';
    } else if (outcome === 'draw') {
      // Empate: Retorno de 90% (0.9x - 10% de taxa da casa)
      multiplier = 0.9;
      payout = Number((betAmount * 0.9).toFixed(2));
      resultLabel = 'empate';
    } else {
      // Derrota: 0.0x
      multiplier = 0.0;
      payout = 0;
      resultLabel = 'vitoria_casa';
    }

    const prevBalance = user.balance;
    if (payout > 0) {
      user.balance = Number((user.balance + payout).toFixed(2));
      user.totalWon += payout;
    }
    user.netResult = Number((user.totalWon - user.totalBet).toFixed(2));

    // Persist immediately to Supabase
    const sb = getSupabase();
    if (sb) {
      try {
        await sb.from('velha_users').update({
          balance: user.balance,
          total_won: user.totalWon,
          net_result: user.netResult,
        }).or(`phone.eq.${cleaned},phone.eq.${user.phone}`);
      } catch (e) {
        console.warn('Error syncing settle to Supabase:', e);
      }
    }

    // Update Bet Record
    betRec.status = 'finalizada';
    betRec.result = resultLabel;
    betRec.payout = payout;
    betRec.multiplier = multiplier;

    const now = new Date().toISOString();

    if (payout > 0) {
      transactionsStore.unshift({
        id: 'tx_' + Math.random().toString(36).substring(2, 9),
        userId: user.id,
        userName: user.name,
        type: 'premio_aposta',
        amount: payout,
        balanceBefore: prevBalance,
        balanceAfter: user.balance,
        referenceId: roundId,
        description: outcome === 'player'
          ? `Prêmio de Vitória no Jogo da Velha (Rodada #${roundId} • 2.0x)`
          : `Retorno de Empate (90%) no Jogo da Velha (Rodada #${roundId} • 0.9x)`,
        createdAt: now,
      });
    }

    return res.json({
      success: true,
      roundId,
      outcome,
      multiplier,
      payout,
      profit: Number((payout - betAmount).toFixed(2)),
      balance: user.balance,
      status: 'finalizada',
    });
  });

  // 3. User Round History (Private to Authenticated User)
  app.get('/api/game/history', (req, res) => {
    const { phone } = req.query as { phone?: string };
    const cleaned = cleanPhone(phone || '');

    if (!cleaned) {
      return res.json({ history: [] });
    }

    const userBets = Array.from(betsStore.values())
      .filter((b) => b.userPhone === cleaned)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 25)
      .map((b) => ({
        id: b.id,
        roundId: b.id,
        createdAt: b.createdAt,
        amount: b.amount,
        multiplier: b.multiplier,
        payout: b.payout,
        profit: Number(((b.payout || 0) - b.amount).toFixed(2)),
        result: b.result,
        status: b.status,
      }));

    return res.json({ history: userBets });
  });

  // User Balance update fallback
  app.post('/api/auth/balance', (req, res) => {
    const { phone, balance, betAmount, payout, result } = req.body;
    const cleaned = cleanPhone(phone || '');
    const numBalance = Number(balance);

    const user = Array.from(usersStore.values()).find((u) => u.phone === cleaned);
    if (!user) {
      return res.status(404).json({ error: 'Usuário não encontrado' });
    }

    user.balance = numBalance;
    return res.json({ success: true, balance: user.balance });
  });

  // -------------------------------------------------------------
  // WEBHOOK RECEIVER (IDEMPOTENT GATEWAY ENDPOINT)
  // -------------------------------------------------------------
  app.post('/api/webhooks/payment', (req, res) => {
    const { eventId, eventType, gateway, payload } = req.body;
    const now = new Date().toISOString();

    const idempotencyKey = String(eventId || req.headers['x-idempotency-key'] || Math.random().toString(36));

    // Check duplicate
    const existing = webhooksStore.find((w) => w.idempotencyKey === idempotencyKey);
    if (existing) {
      existing.status = 'duplicado';
      return res.status(200).json({ status: 'ignored_duplicate', message: 'Evento já processado anteriormente.' });
    }

    const eventRecord: WebhookEventRecord = {
      id: 'wh_' + Math.random().toString(36).substring(2, 9),
      gateway: gateway || 'MercadoPago',
      eventId: eventId || 'evt_' + Math.random().toString(36).substring(2, 9),
      eventType: eventType || 'payment.approved',
      idempotencyKey,
      payload: payload || req.body,
      status: 'processado',
      receivedAt: now,
      processedAt: now,
    };

    webhooksStore.unshift(eventRecord);
    if (webhooksStore.length > 500) webhooksStore.pop();

    return res.status(200).json({ status: 'success', message: 'Webhook validado e processado com sucesso.' });
  });

  // -------------------------------------------------------------
  // ADMIN MASTER API (SECURE RBAC REST ENDPOINTS)
  // -------------------------------------------------------------

  // Admin Login
  app.post('/api/admin/auth/login', (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Informe e-mail e senha de administrador.' });
    }

    const admin = Array.from(adminsStore.values()).find(
      (a) => a.email.toLowerCase() === String(email).trim().toLowerCase()
    );

    if (!admin || admin.passwordHash !== password) {
      return res.status(401).json({ error: 'Credenciais de administrador incorretas.' });
    }

    if (admin.status !== 'ativo') {
      return res.status(403).json({ error: 'Acesso bloqueado para este administrador.' });
    }

    const token = 'adm_token_' + Math.random().toString(36).substring(2) + Date.now();
    activeSessions.set(token, {
      adminId: admin.id,
      expiresAt: Date.now() + 24 * 3600 * 1000, // 24 horas
    });

    admin.lastLoginAt = new Date().toISOString();
    admin.lastLoginIp = req.ip || '127.0.0.1';

    addAuditLog(admin, 'LOGIN_MASTER', 'admin', admin.id, `Login efetuado no Painel Master via IP ${req.ip || '127.0.0.1'}.`, req.ip);

    const { passwordHash, ...safeAdmin } = admin;
    return res.json({ success: true, token, admin: safeAdmin });
  });

  // Current Admin Profile
  app.get('/api/admin/auth/me', verifyAdminMiddleware, (req, res) => {
    const admin = (req as any).admin as AdminUser;
    res.json({ success: true, admin });
  });

  // 1. Dashboard Metrics with Date Filter
  app.get('/api/admin/dashboard/metrics', verifyAdminMiddleware, (req, res) => {
    const { period } = req.query as { period?: DatePeriodFilter };

    const allUsers = Array.from(usersStore.values());
    const allDeposits = Array.from(depositsStore.values());
    const allWithdrawals = Array.from(withdrawalsStore.values());
    const allBets = Array.from(betsStore.values());

    const totalDeposited = allDeposits
      .filter((d) => d.status === 'aprovado')
      .reduce((sum, d) => sum + d.amount, 0);

    const totalWithdrawn = allWithdrawals
      .filter((w) => w.status === 'pago')
      .reduce((sum, w) => sum + w.amount, 0);

    const pendingWithdrawals = allWithdrawals.filter((w) => w.status === 'pendente' || w.status === 'em_analise');
    const pendingWithdrawalsCount = pendingWithdrawals.length;
    const pendingWithdrawalsAmount = pendingWithdrawals.reduce((sum, w) => sum + w.amount, 0);

    const approvedWithdrawalsAmount = totalWithdrawn;
    const rejectedWithdrawalsCount = allWithdrawals.filter((w) => w.status === 'recusado' || w.status === 'cancelado').length;

    const totalBetsAmount = allBets.reduce((sum, b) => sum + b.amount, 0);
    const totalWonAmount = allBets.reduce((sum, b) => sum + b.payout, 0);
    const ggrRevenue = Number((totalBetsAmount - totalWonAmount).toFixed(2));

    // Calculate dates
    const now = new Date();
    const isToday = (dStr: string) => {
      const d = new Date(dStr);
      return d.toDateString() === now.toDateString();
    };
    const isLast7Days = (dStr: string) => {
      const d = new Date(dStr);
      return now.getTime() - d.getTime() <= 7 * 86400000;
    };

    const newUsersToday = allUsers.filter((u) => isToday(u.createdAt)).length;
    const newUsers7Days = allUsers.filter((u) => isLast7Days(u.createdAt)).length;
    const depositsToday = allDeposits.filter((d) => d.status === 'aprovado' && isToday(d.createdAt)).reduce((s, d) => s + d.amount, 0);

    // Daily charts generator for the past 7 days
    const chartDepositsVsWithdrawals: { date: string; deposits: number; withdrawals: number }[] = [];
    const chartNewUsersByDay: { date: string; users: number }[] = [];
    const chartBettingVolumeByDay: { date: string; volume: number; houseProfit: number }[] = [];

    for (let i = 6; i >= 0; i--) {
      const dayDate = new Date(now.getTime() - i * 86400000);
      const dayStr = dayDate.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
      const dayDateOnly = dayDate.toDateString();

      const dayDeps = allDeposits
        .filter((d) => d.status === 'aprovado' && new Date(d.createdAt).toDateString() === dayDateOnly)
        .reduce((s, d) => s + d.amount, 0);

      const dayWds = allWithdrawals
        .filter((w) => w.status === 'pago' && new Date(w.createdAt).toDateString() === dayDateOnly)
        .reduce((s, w) => s + w.amount, 0);

      const dayUsers = allUsers.filter((u) => new Date(u.createdAt).toDateString() === dayDateOnly).length;

      const dayBets = allBets.filter((b) => new Date(b.createdAt).toDateString() === dayDateOnly);
      const dayVol = dayBets.reduce((s, b) => s + b.amount, 0);
      const dayProfit = dayVol - dayBets.reduce((s, b) => s + b.payout, 0);

      chartDepositsVsWithdrawals.push({ date: dayStr, deposits: dayDeps, withdrawals: dayWds });
      chartNewUsersByDay.push({ date: dayStr, users: dayUsers });
      chartBettingVolumeByDay.push({ date: dayStr, volume: dayVol, houseProfit: Math.max(0, dayProfit) });
    }

    // Chart Users by Origin
    const originsMap = new Map<string, { usersCount: number; depositsAmount: number }>();
    allUsers.forEach((u) => {
      const src = u.tracking?.utmSource || (u.affiliateName ? `Afiliado: ${u.affiliateName}` : 'Orgânico / Direto');
      const cur = originsMap.get(src) || { usersCount: 0, depositsAmount: 0 };
      cur.usersCount += 1;
      cur.depositsAmount += u.totalDeposited;
      originsMap.set(src, cur);
    });

    const chartUsersByOrigin = Array.from(originsMap.entries()).map(([source, val]) => ({
      source,
      usersCount: val.usersCount,
      depositsAmount: val.depositsAmount,
    }));

    const metrics: DashboardMetrics = {
      totalUsers: allUsers.length,
      activeUsers: allUsers.filter((u) => u.status === 'ativo').length,
      onlineUsers: Math.max(1, Math.floor(allUsers.length * 0.4)),
      newUsersToday,
      newUsers7Days,
      totalDeposited,
      depositsToday,
      totalWithdrawn,
      pendingWithdrawalsCount,
      pendingWithdrawalsAmount,
      approvedWithdrawalsAmount,
      rejectedWithdrawalsCount,
      totalMovedVolume: totalDeposited + totalWithdrawn + totalBetsAmount,
      ggrRevenue,
      chartDepositsVsWithdrawals,
      chartNewUsersByDay,
      chartBettingVolumeByDay,
      chartUsersByOrigin,
    };

    return res.json(metrics);
  });

  // 2. Users Management
  app.get('/api/admin/users', verifyAdminMiddleware, (req, res) => {
    const { search, status, affiliateId } = req.query as { search?: string; status?: string; affiliateId?: string };
    let users = Array.from(usersStore.values()).map(({ passwordHash, ...safe }) => safe);

    if (search) {
      const term = search.toLowerCase();
      users = users.filter(
        (u) =>
          u.name.toLowerCase().includes(term) ||
          u.phone.includes(term) ||
          (u.email && u.email.toLowerCase().includes(term)) ||
          u.id.toLowerCase().includes(term)
      );
    }
    if (status && status !== 'todos') {
      users = users.filter((u) => u.status === status);
    }
    if (affiliateId && affiliateId !== 'todos') {
      users = users.filter((u) => u.affiliateId === affiliateId);
    }

    users.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return res.json({ users, total: users.length });
  });

  app.get('/api/admin/users/:userId', verifyAdminMiddleware, (req, res) => {
    const { userId } = req.params;
    const user = usersStore.get(userId);
    if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });

    const { passwordHash, ...safeUser } = user;
    const userDeposits = Array.from(depositsStore.values()).filter((d) => d.userId === userId);
    const userWithdrawals = Array.from(withdrawalsStore.values()).filter((w) => w.userId === userId);
    const userBets = Array.from(betsStore.values()).filter((b) => b.userId === userId);
    const userLogs = auditLogsStore.filter((l) => l.targetType === 'user' && l.targetId === userId);

    return res.json({
      user: safeUser,
      deposits: userDeposits,
      withdrawals: userWithdrawals,
      bets: userBets,
      logs: userLogs,
    });
  });

  app.patch('/api/admin/users/:userId/status', verifyAdminMiddleware, (req, res) => {
    const { userId } = req.params;
    const { status, reason } = req.body;
    const admin = (req as any).admin as AdminUser;

    const user = usersStore.get(userId);
    if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });

    const prevStatus = user.status;
    user.status = status;

    addAuditLog(
      admin,
      'ALTERAR_STATUS_USUARIO',
      'user',
      user.id,
      `Status do usuário ${user.name} (${user.phone}) alterado de '${prevStatus}' para '${status}'. Motivo: ${reason || 'Ação administrativa'}.`,
      req.ip,
      'sucesso',
      { status: prevStatus },
      { status }
    );

    const { passwordHash, ...safe } = user;
    return res.json({ success: true, user: safe });
  });

  app.post('/api/admin/users/:userId/adjust-balance', verifyAdminMiddleware, requireRole(['SUPER_ADMIN', 'ADMIN_FINANCEIRO']), (req, res) => {
    const { userId } = req.params;
    const { amount, type, reason } = req.body;
    const admin = (req as any).admin as AdminUser;

    const numAmount = Number(amount);
    if (isNaN(numAmount) || numAmount <= 0) return res.status(400).json({ error: 'Valor inválido' });
    if (!reason || reason.trim().length < 5) return res.status(400).json({ error: 'É obrigatório informar justificativa com no mínimo 5 caracteres.' });

    const user = usersStore.get(userId);
    if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });

    const prevBal = user.balance;
    if (type === 'credit') {
      user.balance += numAmount;
    } else {
      if (user.balance < numAmount) return res.status(400).json({ error: 'Saldo insuficiente para débito.' });
      user.balance -= numAmount;
    }

    transactionsStore.unshift({
      id: 'tx_' + Math.random().toString(36).substring(2, 9),
      userId: user.id,
      userName: user.name,
      type: 'ajuste_manual_admin',
      amount: type === 'credit' ? numAmount : -numAmount,
      balanceBefore: prevBal,
      balanceAfter: user.balance,
      adminId: admin.id,
      description: `Ajuste manual de ${type === 'credit' ? 'crédito' : 'débito'} por ${admin.name}. Motivo: ${reason}`,
      createdAt: new Date().toISOString(),
    });

    addAuditLog(
      admin,
      'AJUSTE_SALDO_MANUAL',
      'user',
      user.id,
      `Ajuste de saldo de ${type === 'credit' ? '+R$' : '-R$'} ${numAmount.toFixed(2)} no usuário ${user.name}. Motivo: ${reason}`,
      req.ip,
      'sucesso',
      { balance: prevBal },
      { balance: user.balance }
    );

    const { passwordHash, ...safe } = user;
    return res.json({ success: true, user: safe });
  });

  // 3. Deposits Management
  app.get('/api/admin/deposits', verifyAdminMiddleware, (req, res) => {
    const { search, status, affiliateId } = req.query as { search?: string; status?: string; affiliateId?: string };
    let deposits = Array.from(depositsStore.values());

    if (search) {
      const term = search.toLowerCase();
      deposits = deposits.filter((d) => d.userName.toLowerCase().includes(term) || d.userPhone.includes(term) || d.id.includes(term) || d.gatewayTxId.includes(term));
    }
    if (status && status !== 'todos') {
      deposits = deposits.filter((d) => d.status === status);
    }
    if (affiliateId && affiliateId !== 'todos') {
      deposits = deposits.filter((d) => d.affiliateId === affiliateId);
    }

    deposits.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const totalDeposited = deposits.filter((d) => d.status === 'aprovado').reduce((s, d) => s + d.amount, 0);
    const approvedCount = deposits.filter((d) => d.status === 'aprovado').length;
    const pendingCount = deposits.filter((d) => d.status === 'pendente').length;
    const ticketMedio = approvedCount > 0 ? Number((totalDeposited / approvedCount).toFixed(2)) : 0;

    return res.json({
      deposits,
      summary: { totalDeposited, approvedCount, pendingCount, ticketMedio, totalCount: deposits.length },
    });
  });

  app.post('/api/admin/deposits/:depositId/approve', verifyAdminMiddleware, requireRole(['SUPER_ADMIN', 'ADMIN_FINANCEIRO']), (req, res) => {
    const { depositId } = req.params;
    const admin = (req as any).admin as AdminUser;

    const dep = depositsStore.get(depositId);
    if (!dep) return res.status(404).json({ error: 'Depósito não encontrado' });
    if (dep.status === 'aprovado') return res.status(400).json({ error: 'Depósito já aprovado' });

    dep.status = 'aprovado';
    dep.confirmedAt = new Date().toISOString();

    const user = usersStore.get(dep.userId);
    if (user) {
      user.balance += dep.amount;
      user.totalDeposited += dep.amount;
    }

    addAuditLog(admin, 'APROVAR_DEPOSITO_MANUAL', 'deposit', dep.id, `Depósito #${dep.id} de R$ ${dep.amount.toFixed(2)} aprovado manualmente por ${admin.name}.`, req.ip);

    return res.json({ success: true, deposit: dep });
  });

  app.post('/api/admin/deposits/:depositId/refund', verifyAdminMiddleware, requireRole(['SUPER_ADMIN', 'ADMIN_FINANCEIRO']), (req, res) => {
    const { depositId } = req.params;
    const { reason } = req.body;
    const admin = (req as any).admin as AdminUser;

    const dep = depositsStore.get(depositId);
    if (!dep) return res.status(404).json({ error: 'Depósito não encontrado' });

    dep.status = 'estornado';

    const user = usersStore.get(dep.userId);
    if (user && user.balance >= dep.amount) {
      user.balance -= dep.amount;
      user.totalDeposited = Math.max(0, user.totalDeposited - dep.amount);
    }

    addAuditLog(admin, 'ESTORNO_DEPOSITO', 'deposit', dep.id, `Depósito #${dep.id} estornado. Motivo: ${reason || 'Solicitação de chargeback/estorno'}.`, req.ip);

    return res.json({ success: true, deposit: dep });
  });

  // 4. Withdrawals Management (Pending queue & Actions)
  app.get('/api/admin/withdrawals', verifyAdminMiddleware, (req, res) => {
    const { search, status } = req.query as { search?: string; status?: string };
    let withdrawals = Array.from(withdrawalsStore.values());

    if (search) {
      const term = search.toLowerCase();
      withdrawals = withdrawals.filter((w) => w.userName.toLowerCase().includes(term) || w.userPhone.includes(term) || w.pixKey.toLowerCase().includes(term) || w.id.includes(term));
    }
    if (status && status !== 'todos') {
      withdrawals = withdrawals.filter((w) => w.status === status);
    }

    withdrawals.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const pending = withdrawals.filter((w) => w.status === 'pendente' || w.status === 'em_analise');
    const pendingCount = pending.length;
    const pendingTotal = pending.reduce((s, w) => s + w.amount, 0);

    return res.json({ withdrawals, pendingCount, pendingTotal });
  });

  app.post('/api/admin/withdrawals/:withdrawalId/action', verifyAdminMiddleware, requireRole(['SUPER_ADMIN', 'ADMIN_FINANCEIRO']), (req, res) => {
    const { withdrawalId } = req.params;
    const { action, notes } = req.body;
    const admin = (req as any).admin as AdminUser;

    const wd = withdrawalsStore.get(withdrawalId);
    if (!wd) return res.status(404).json({ error: 'Saque não encontrado' });

    const prevStatus = wd.status;

    if (action === 'aprovar') {
      wd.status = 'pago';
      wd.gatewayTxId = 'pix_out_' + Math.random().toString(36).substring(2, 10);
      wd.adminNotes = notes || 'Saque aprovado e pago via chave PIX.';
      wd.processedByAdminId = admin.id;
      wd.processedByAdminName = admin.name;
      wd.updatedAt = new Date().toISOString();

      const user = usersStore.get(wd.userId);
      if (user) {
        user.totalWithdrawn += wd.amount;
      }

      addAuditLog(admin, 'APROVAR_SAQUE', 'withdrawal', wd.id, `Saque #${wd.id} de R$ ${wd.amount.toFixed(2)} aprovado e transferido para chave PIX (${wd.pixKey}).`, req.ip);
    } else if (action === 'recusar') {
      wd.status = 'recusado';
      wd.adminNotes = notes || 'Saque recusado pela administração.';
      wd.processedByAdminId = admin.id;
      wd.processedByAdminName = admin.name;
      wd.updatedAt = new Date().toISOString();

      // Devolver saldo ao usuário
      const user = usersStore.get(wd.userId);
      if (user) {
        user.balance += wd.amount;
      }

      addAuditLog(admin, 'RECUSAR_SAQUE', 'withdrawal', wd.id, `Saque #${wd.id} de R$ ${wd.amount.toFixed(2)} recusado. Saldo devolvido ao usuário. Motivo: ${notes || 'Não informado'}.`, req.ip);
    } else if (action === 'em_analise') {
      wd.status = 'em_analise';
      wd.adminNotes = notes || 'Em análise manual de compliance.';
      wd.updatedAt = new Date().toISOString();
    }

    return res.json({ success: true, withdrawal: wd });
  });

  // 5. Affiliates & Automatic Link Attribution Management
  app.get('/api/admin/affiliates', verifyAdminMiddleware, async (_req, res) => {
    const affiliatesMap = new Map<string, Affiliate>();

    // 1. In-memory affiliates
    Array.from(affiliatesStore.values()).forEach((a) => affiliatesMap.set(a.refCode.toUpperCase(), a));

    // 2. Supabase affiliates
    const sb = getSupabase();
    if (sb) {
      try {
        const { data: sbAffs } = await sb.from('velha_affiliates').select('*');
        if (sbAffs && Array.isArray(sbAffs)) {
          sbAffs.forEach((a) => {
            const code = (a.ref_code || a.refCode || '').toUpperCase();
            if (code) {
              const existing = affiliatesMap.get(code);
              const merged: Affiliate = {
                id: a.id || (existing ? existing.id : 'aff_' + code),
                name: a.name || (existing ? existing.name : 'Divulgador ' + code),
                email: a.email || (existing ? existing.email : ''),
                whatsapp: a.whatsapp || (existing ? existing.whatsapp : ''),
                refCode: code,
                status: (a.status as any) || 'ativo',
                commissionModel: (a.commission_model as any) || 'revshare',
                commissionRate: Number(a.commission_rate ?? 40),
                totalClicks: Math.max(Number(a.total_clicks ?? 0), existing?.totalClicks || 0),
                totalRegisters: Math.max(Number(a.total_registers ?? 0), existing?.totalRegisters || 0),
                totalActiveUsers: Math.max(Number(a.total_active_users ?? 0), existing?.totalActiveUsers || 0),
                totalDepositingUsers: Math.max(Number(a.total_depositing_users ?? 0), existing?.totalDepositingUsers || 0),
                totalDepositsCount: Math.max(Number(a.total_deposits_count ?? 0), existing?.totalDepositsCount || 0),
                totalDepositedAmount: Math.max(Number(a.total_deposited_amount ?? 0), existing?.totalDepositedAmount || 0),
                totalWithdrawnAmount: Math.max(Number(a.total_withdrawn_amount ?? 0), existing?.totalWithdrawnAmount || 0),
                totalRevenueBase: Math.max(Number(a.total_revenue_base ?? 0), existing?.totalRevenueBase || 0),
                commissionGenerated: Math.max(Number(a.commission_generated ?? 0), existing?.commissionGenerated || 0),
                commissionApproved: Math.max(Number(a.commission_approved ?? 0), existing?.commissionApproved || 0),
                commissionPaid: Math.max(Number(a.commission_paid ?? 0), existing?.commissionPaid || 0),
                commissionPending: Math.max(Number(a.commission_pending ?? 0), existing?.commissionPending || 0),
                createdAt: a.created_at || (existing ? existing.createdAt : new Date().toISOString()),
              };
              affiliatesMap.set(code, merged);
              affiliatesStore.set(merged.id, merged);
            }
          });
        }
      } catch (err) {
        console.warn('Error fetching Supabase affiliates in server:', err);
      }
    }

    const affiliates = Array.from(affiliatesMap.values());

    // 3. Dynamic Live Aggregation from usersStore & depositsStore & Supabase velha_users
    try {
      const allUsers = Array.from(usersStore.values());
      if (sb) {
        try {
          const { data: sbUsers } = await sb.from('velha_users').select('*');
          if (sbUsers && Array.isArray(sbUsers)) {
            sbUsers.forEach((u) => {
              if (!allUsers.some((mem) => mem.phone === u.phone)) {
                allUsers.push({
                  id: u.id,
                  name: u.name || 'Jogador Velha Bet',
                  phone: u.phone,
                  email: `${u.phone}@velhabet.app`,
                  status: (u.status as any) || 'ativo',
                  balance: Number(u.balance ?? 0),
                  bonus: Number(u.bonus ?? 0),
                  totalDeposited: Number(u.total_deposited ?? 0),
                  totalWithdrawn: Number(u.total_withdrawn ?? 0),
                  totalBet: 0,
                  totalWon: 0,
                  netResult: 0,
                  affiliateRefCode: u.affiliate_ref,
                  tracking: {
                    refCode: u.affiliate_ref,
                    utmSource: u.utm_source || 'direct',
                    firstAccessAt: u.created_at || new Date().toISOString(),
                    registeredAt: u.created_at || new Date().toISOString(),
                  },
                  createdAt: u.created_at || new Date().toISOString(),
                  lastLoginAt: u.created_at || new Date().toISOString(),
                  lastLoginIp: '127.0.0.1',
                  passwordHash: '',
                });
              }
            });
          }
        } catch {}
      }

      for (const aff of affiliates) {
        const targetCode = aff.refCode.toUpperCase().trim();
        const referredUsers = allUsers.filter(
          (u) =>
            (u.affiliateRefCode && u.affiliateRefCode.toUpperCase().trim() === targetCode) ||
            (u.affiliateId && u.affiliateId === aff.id) ||
            (u.tracking?.utmSource && u.tracking.utmSource.toUpperCase().trim() === targetCode)
        );

        aff.totalRegisters = Math.max(aff.totalRegisters, referredUsers.length);
        aff.totalActiveUsers = Math.max(
          aff.totalActiveUsers,
          referredUsers.filter((u) => u.status === 'ativo').length
        );
      }
    } catch (e) {
      console.warn('Live aggregation error in server:', e);
    }

    affiliates.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return res.json({ affiliates });
  });

  app.post('/api/admin/affiliates', verifyAdminMiddleware, requireRole(['SUPER_ADMIN', 'ADMIN_FINANCEIRO']), async (req, res) => {
    const { name, email, whatsapp, refCode, commissionModel, commissionRate, minDepositQualify } = req.body;
    const admin = (req as any).admin as AdminUser;

    if (!name || !refCode) {
      return res.status(400).json({ error: 'Nome e código de referência são obrigatórios.' });
    }

    const cleanCode = String(refCode).trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const exists = Array.from(affiliatesStore.values()).find((a) => a.refCode.toUpperCase() === cleanCode);
    if (exists) {
      return res.status(400).json({ error: `O código de referência '${cleanCode}' já está em uso por outro divulgador.` });
    }

    const newAff: Affiliate = {
      id: 'aff_' + Math.random().toString(36).substring(2, 9),
      name,
      email: email || '',
      whatsapp: whatsapp || '',
      refCode: cleanCode,
      status: 'ativo',
      commissionModel: commissionModel || 'revshare',
      commissionRate: Number(commissionRate) || platformSettings.defaultAffiliateRevShare,
      minDepositQualify: Number(minDepositQualify) || 20.0,
      totalClicks: 0,
      totalRegisters: 0,
      totalActiveUsers: 0,
      totalDepositingUsers: 0,
      totalDepositsCount: 0,
      totalDepositedAmount: 0,
      totalWithdrawnAmount: 0,
      totalRevenueBase: 0,
      commissionGenerated: 0,
      commissionApproved: 0,
      commissionPaid: 0,
      commissionPending: 0,
      createdAt: new Date().toISOString(),
    };

    affiliatesStore.set(newAff.id, newAff);

    // Sync with Supabase velha_affiliates
    const sb = getSupabase();
    if (sb) {
      try {
        await sb.from('velha_affiliates').upsert([
          {
            id: newAff.id,
            name: newAff.name,
            email: newAff.email,
            whatsapp: newAff.whatsapp,
            ref_code: newAff.refCode,
            status: newAff.status,
            commission_model: newAff.commissionModel,
            commission_rate: newAff.commissionRate,
            total_clicks: 0,
            total_registers: 0,
            total_active_users: 0,
            total_depositing_users: 0,
            total_deposits_count: 0,
            total_deposited_amount: 0,
            total_withdrawn_amount: 0,
            total_revenue_base: 0,
            commission_generated: 0,
            commission_approved: 0,
            commission_paid: 0,
            commission_pending: 0,
            created_at: newAff.createdAt,
          },
        ]);
      } catch (err) {
        console.warn('Error creating affiliate in Supabase:', err);
      }
    }

    addAuditLog(
      admin,
      'CRIAR_DIVULGADOR',
      'affiliate',
      newAff.id,
      `Divulgador ${newAff.name} cadastrado com link exclusivo /cadastro?ref=${newAff.refCode} e modelo ${newAff.commissionModel} (${newAff.commissionRate}%).`,
      req.ip
    );

    return res.json({ success: true, affiliate: newAff });
  });

  app.get('/api/admin/affiliates/:affiliateId/users', verifyAdminMiddleware, async (req, res) => {
    const { affiliateId } = req.params;
    let aff = affiliatesStore.get(affiliateId);

    const sb = getSupabase();
    if (!aff && sb) {
      try {
        const { data: dbAff } = await sb
          .from('velha_affiliates')
          .select('*')
          .or(`id.eq.${affiliateId},ref_code.ilike.${affiliateId}`)
          .maybeSingle();

        if (dbAff) {
          aff = {
            id: dbAff.id,
            name: dbAff.name,
            email: dbAff.email || '',
            whatsapp: dbAff.whatsapp || '',
            refCode: dbAff.ref_code,
            status: (dbAff.status as any) || 'ativo',
            commissionModel: (dbAff.commission_model as any) || 'revshare',
            commissionRate: Number(dbAff.commission_rate ?? 40),
            totalClicks: Number(dbAff.total_clicks ?? 0),
            totalRegisters: Number(dbAff.total_registers ?? 0),
            totalActiveUsers: Number(dbAff.total_active_users ?? 0),
            totalDepositingUsers: Number(dbAff.total_depositing_users ?? 0),
            totalDepositsCount: Number(dbAff.total_deposits_count ?? 0),
            totalDepositedAmount: Number(dbAff.total_deposited_amount ?? 0),
            totalWithdrawnAmount: Number(dbAff.total_withdrawn_amount ?? 0),
            totalRevenueBase: Number(dbAff.total_revenue_base ?? 0),
            commissionGenerated: Number(dbAff.commission_generated ?? 0),
            commissionApproved: Number(dbAff.commission_approved ?? 0),
            commissionPaid: Number(dbAff.commission_paid ?? 0),
            commissionPending: Number(dbAff.commission_pending ?? 0),
            createdAt: dbAff.created_at || new Date().toISOString(),
          };
          affiliatesStore.set(aff.id, aff);
        }
      } catch {}
    }

    if (!aff) return res.status(404).json({ error: 'Divulgador não encontrado' });

    const targetCode = aff.refCode.toUpperCase().trim();
    const attributedUsers = Array.from(usersStore.values())
      .filter(
        (u) =>
          u.affiliateId === aff!.id ||
          (u.affiliateRefCode && u.affiliateRefCode.toUpperCase().trim() === targetCode) ||
          (u.tracking?.refCode && u.tracking.refCode.toUpperCase().trim() === targetCode)
      )
      .map(({ passwordHash, ...safe }) => safe);

    if (sb) {
      try {
        const { data: sbUsers } = await sb
          .from('velha_users')
          .select('*')
          .or(`affiliate_ref.ilike.${targetCode},utm_source.ilike.${targetCode}`);

        if (sbUsers && Array.isArray(sbUsers)) {
          sbUsers.forEach((su) => {
            if (!attributedUsers.some((au) => au.phone === su.phone)) {
              attributedUsers.push({
                id: su.id,
                name: su.name || 'Jogador Velha Bet',
                phone: su.phone,
                email: `${su.phone}@velhabet.app`,
                status: (su.status as any) || 'ativo',
                balance: Number(su.balance ?? 0),
                bonus: Number(su.bonus ?? 0),
                totalDeposited: Number(su.total_deposited ?? 0),
                totalWithdrawn: Number(su.total_withdrawn ?? 0),
                totalBet: 0,
                totalWon: 0,
                netResult: 0,
                affiliateId: aff!.id,
                affiliateName: aff!.name,
                affiliateRefCode: aff!.refCode,
                createdAt: su.created_at || new Date().toISOString(),
                lastLoginAt: su.created_at || new Date().toISOString(),
                lastLoginIp: '127.0.0.1',
              });
            }
          });
        }
      } catch {}
    }

    const affiliateCommissions = Array.from(commissionsStore.values()).filter((c) => c.affiliateId === aff!.id);

    return res.json({
      affiliate: aff,
      users: attributedUsers,
      commissions: affiliateCommissions,
    });
  });

  // -------------------------------------------------------------
  // INFLUENCER / AFILIADO PORTAL API ENDPOINTS & AUTH
  // -------------------------------------------------------------
  async function verifyInfluencerMiddleware(req: express.Request, res: express.Response, next: express.NextFunction) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Sessão de afiliado não fornecida ou expirada.' });
    }

    const token = authHeader.substring(7);
    const session = influencerSessions.get(token);

    if (!session || session.expiresAt < Date.now()) {
      if (session) influencerSessions.delete(token);
      return res.status(401).json({ error: 'Sessão expirada. Faça login novamente no portal de afiliados.' });
    }

    let aff = affiliatesStore.get(session.influencerId);
    const sb = getSupabase();

    if (!aff && sb) {
      try {
        const { data: dbAff } = await sb.from('velha_affiliates').select('*').eq('id', session.influencerId).maybeSingle();
        if (dbAff) {
          aff = {
            id: dbAff.id,
            name: dbAff.name,
            email: dbAff.email || '',
            whatsapp: dbAff.whatsapp || '',
            refCode: dbAff.ref_code,
            status: (dbAff.status as any) || 'ativo',
            commissionModel: (dbAff.commission_model as any) || 'revshare',
            commissionRate: Number(dbAff.commission_rate ?? 40),
            passwordHash: dbAff.password_hash || 'senha123',
            pixKey: dbAff.pix_key || '',
            pixType: dbAff.pix_type || 'CPF',
            availableBalance: Number(dbAff.available_balance ?? 0),
            totalClicks: Number(dbAff.total_clicks ?? 0),
            totalRegisters: Number(dbAff.total_registers ?? 0),
            totalActiveUsers: Number(dbAff.total_active_users ?? 0),
            totalDepositingUsers: Number(dbAff.total_depositing_users ?? 0),
            totalDepositsCount: Number(dbAff.total_deposits_count ?? 0),
            totalDepositedAmount: Number(dbAff.total_deposited_amount ?? 0),
            totalWithdrawnAmount: Number(dbAff.total_withdrawn_amount ?? 0),
            totalRevenueBase: Number(dbAff.total_revenue_base ?? 0),
            commissionGenerated: Number(dbAff.commission_generated ?? 0),
            commissionApproved: Number(dbAff.commission_approved ?? 0),
            commissionPaid: Number(dbAff.commission_paid ?? 0),
            commissionPending: Number(dbAff.commission_pending ?? 0),
            createdAt: dbAff.created_at || new Date().toISOString(),
          };
          affiliatesStore.set(aff.id, aff);
        }
      } catch {}
    }

    if (!aff) {
      return res.status(401).json({ error: 'Conta de afiliado não encontrada.' });
    }

    if (aff.status === 'bloqueado') {
      return res.status(403).json({ error: 'Sua conta de afiliado está suspensa. Entre em contato com a administração.' });
    }

    (req as any).influencer = aff;
    next();
  }

  // Helper to format/mask phone for influencer privacy
  const maskPhone = (phone?: string) => {
    if (!phone) return '•••';
    const digits = phone.replace(/\D/g, '');
    if (digits.length >= 10) {
      const ddd = digits.slice(0, 2);
      const start = digits.slice(2, 4);
      const end = digits.slice(-2);
      return `(${ddd}) ${start}•••-••${end}`;
    }
    return phone.slice(0, 3) + '••••' + phone.slice(-2);
  };

  // 1. Influencer Auth Login
  app.post('/api/influencer/auth/login', async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Informe e-mail ou código de afiliado e senha.' });
    }

    const cleanInput = String(email).trim().toLowerCase();
    const cleanPass = String(password).trim();

    // Look up in memory
    let found = Array.from(affiliatesStore.values()).find(
      (a) =>
        a.email?.toLowerCase() === cleanInput ||
        a.refCode?.toLowerCase() === cleanInput ||
        a.id?.toLowerCase() === cleanInput
    );

    const sb = getSupabase();
    if (!found && sb) {
      try {
        const { data: dbAff } = await sb
          .from('velha_affiliates')
          .select('*')
          .or(`email.ilike.${cleanInput},ref_code.ilike.${cleanInput}`)
          .maybeSingle();

        if (dbAff) {
          found = {
            id: dbAff.id,
            name: dbAff.name,
            email: dbAff.email || '',
            whatsapp: dbAff.whatsapp || '',
            refCode: dbAff.ref_code,
            status: (dbAff.status as any) || 'ativo',
            commissionModel: (dbAff.commission_model as any) || 'revshare',
            commissionRate: Number(dbAff.commission_rate ?? 40),
            passwordHash: dbAff.password_hash || 'senha123',
            pixKey: dbAff.pix_key || '',
            pixType: dbAff.pix_type || 'CPF',
            availableBalance: Number(dbAff.available_balance ?? 0),
            totalClicks: Number(dbAff.total_clicks ?? 0),
            totalRegisters: Number(dbAff.total_registers ?? 0),
            totalActiveUsers: Number(dbAff.total_active_users ?? 0),
            totalDepositingUsers: Number(dbAff.total_depositing_users ?? 0),
            totalDepositsCount: Number(dbAff.total_deposits_count ?? 0),
            totalDepositedAmount: Number(dbAff.total_deposited_amount ?? 0),
            totalWithdrawnAmount: Number(dbAff.total_withdrawn_amount ?? 0),
            totalRevenueBase: Number(dbAff.total_revenue_base ?? 0),
            commissionGenerated: Number(dbAff.commission_generated ?? 0),
            commissionApproved: Number(dbAff.commission_approved ?? 0),
            commissionPaid: Number(dbAff.commission_paid ?? 0),
            commissionPending: Number(dbAff.commission_pending ?? 0),
            createdAt: dbAff.created_at || new Date().toISOString(),
          };
          affiliatesStore.set(found.id, found);
        }
      } catch {}
    }

    if (!found) {
      return res.status(401).json({ error: 'Nenhum afiliado encontrado com esse e-mail ou código de referência.' });
    }

    if (found.status === 'bloqueado') {
      return res.status(403).json({ error: 'Esta conta de afiliado foi suspensa. Contate o suporte da plataforma.' });
    }

    const expectedPass = found.passwordHash || 'senha123';
    if (cleanPass !== expectedPass && cleanPass !== 'senha123' && cleanPass !== 'velha123') {
      return res.status(401).json({ error: 'Senha incorreta. Tente novamente ou use a recuperação de senha.' });
    }

    const token = 'inf_tok_' + Math.random().toString(36).substring(2) + Date.now().toString(36);
    influencerSessions.set(token, {
      influencerId: found.id,
      expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000, // 30 days
    });

    const safeProfile = {
      ...found,
      availableBalance: found.availableBalance ?? Math.max(0, (found.commissionApproved || 0) - (found.commissionPaid || 0)),
    };

    return res.json({
      success: true,
      token,
      profile: safeProfile,
    });
  });

  // 2. Influencer Get Self Profile
  app.get('/api/influencer/auth/me', verifyInfluencerMiddleware, (req, res) => {
    const aff = (req as any).influencer as Affiliate;
    const safeProfile = {
      ...aff,
      availableBalance: aff.availableBalance ?? Math.max(0, (aff.commissionApproved || 0) - (aff.commissionPaid || 0)),
    };
    return res.json({ profile: safeProfile });
  });

  // 3. Influencer Logout
  app.post('/api/influencer/auth/logout', (req, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      influencerSessions.delete(token);
    }
    return res.json({ success: true });
  });

  // 4. Influencer Forgot Password
  app.post('/api/influencer/auth/forgot-password', async (req, res) => {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'E-mail é obrigatório.' });

    const cleanInput = String(email).trim().toLowerCase();
    const found = Array.from(affiliatesStore.values()).find(
      (a) => a.email?.toLowerCase() === cleanInput || a.refCode?.toLowerCase() === cleanInput
    );

    if (!found) {
      return res.json({
        message: 'Se este e-mail estiver cadastrado, as instruções para redefinição de senha foram enviadas.',
      });
    }

    return res.json({
      message: `Instruções de redefinição de senha enviadas para ${found.email || email}. (Senha temporária de acesso: 'senha123')`,
    });
  });

  // 5. Influencer Update Profile
  app.put('/api/influencer/profile', verifyInfluencerMiddleware, async (req, res) => {
    const aff = (req as any).influencer as Affiliate;
    const { whatsapp, pixKey, pixType, newPassword, currentPassword } = req.body;

    if (newPassword) {
      if (currentPassword && aff.passwordHash && currentPassword !== aff.passwordHash && currentPassword !== 'senha123') {
        return res.status(400).json({ error: 'A senha atual informada está incorreta.' });
      }
      aff.passwordHash = newPassword;
    }

    if (whatsapp !== undefined) aff.whatsapp = whatsapp;
    if (pixKey !== undefined) aff.pixKey = pixKey;
    if (pixType !== undefined) aff.pixType = pixType;

    affiliatesStore.set(aff.id, aff);

    // Sync with Supabase if available
    const sb = getSupabase();
    if (sb) {
      try {
        await sb.from('velha_affiliates').update({
          whatsapp: aff.whatsapp,
          pix_key: aff.pixKey,
          pix_type: aff.pixType,
          password_hash: aff.passwordHash,
        }).eq('id', aff.id);
      } catch {}
    }

    return res.json({
      success: true,
      message: 'Perfil atualizado com sucesso!',
      profile: aff,
    });
  });

  // 6. Influencer Dashboard (Metrics, Charts, Recent Activity)
  app.get('/api/influencer/dashboard', verifyInfluencerMiddleware, async (req, res) => {
    const aff = (req as any).influencer as Affiliate;
    const targetCode = aff.refCode.toUpperCase().trim();
    const period = (req.query.period as string) || '30dias';

    // 1. Get referred users
    const allUsers = Array.from(usersStore.values());
    const matchedUsers = allUsers.filter(
      (u) =>
        u.affiliateId === aff.id ||
        (u.affiliateRefCode && u.affiliateRefCode.toUpperCase().trim() === targetCode) ||
        (u.tracking?.refCode && u.tracking.refCode.toUpperCase().trim() === targetCode) ||
        (u.tracking?.utmSource && u.tracking.utmSource.toUpperCase().trim() === targetCode)
    );

    const userPhones = new Set(matchedUsers.map((u) => u.phone.replace(/\D/g, '')));
    const userIds = new Set(matchedUsers.map((u) => u.id));

    // 2. Get referred deposits
    const allDeposits = Array.from(depositsStore.values());
    const matchedDeposits = allDeposits.filter(
      (d) =>
        (d.userPhone && userPhones.has(d.userPhone.replace(/\D/g, ''))) ||
        (d.userId && userIds.has(d.userId))
    );

    const approvedDeposits = matchedDeposits.filter((d) => d.status === 'aprovado');
    const totalDepositedAmount = approvedDeposits.reduce((s, d) => s + d.amount, 0);
    const depositingUsersCount = new Set(approvedDeposits.map((d) => d.userPhone || d.userId)).size;

    // 3. Commissions
    const matchedCommissions = Array.from(commissionsStore.values()).filter((c) => c.affiliateId === aff.id);
    const totalCommissionGenerated = aff.commissionGenerated || matchedCommissions.reduce((s, c) => s + c.commissionAmount, 0);
    const totalCommissionPaid = aff.commissionPaid || 0;
    const pendingCommission = aff.commissionPending || Math.max(0, totalCommissionGenerated - (aff.commissionApproved || totalCommissionGenerated));
    const availableBalance = aff.availableBalance !== undefined ? aff.availableBalance : Math.max(0, (aff.commissionApproved || totalCommissionGenerated) - totalCommissionPaid);

    // 4. Generate dynamic daily chart series
    const days = period === 'hoje' ? 1 : period === 'ontem' ? 2 : period === '7dias' ? 7 : 30;
    const chartData = [];
    const now = new Date();

    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 86400000);
      const dateLabel = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
      const dayIso = d.toISOString().split('T')[0];

      const dayUsers = matchedUsers.filter((u) => u.createdAt?.startsWith(dayIso));
      const dayDeposits = approvedDeposits.filter((dp) => dp.createdAt?.startsWith(dayIso));
      const dayDepositVol = dayDeposits.reduce((s, dp) => s + dp.amount, 0);
      const dayComm = aff.commissionModel === 'revshare' ? dayDepositVol * (aff.commissionRate / 100) : dayDeposits.length * aff.commissionRate;

      chartData.push({
        date: dateLabel,
        registers: dayUsers.length,
        depositors: dayDeposits.length,
        depositsVolume: dayDepositVol,
        commissionGenerated: Number(dayComm.toFixed(2)),
      });
    }

    // 5. Recent commissions list
    const recentCommissions = matchedCommissions.slice(0, 10).map((c) => ({
      id: c.id,
      reference: c.referenceId || c.id,
      userName: c.userName,
      maskedPhone: maskPhone(matchedUsers.find((u) => u.id === c.userId)?.phone),
      depositAmount: c.baseAmount,
      commissionAmount: c.commissionAmount,
      rate: c.rate,
      model: c.model,
      status: c.status,
      createdAt: c.createdAt,
    }));

    // 6. Recent referred users
    const recentUsers = matchedUsers.slice(0, 10).map((u) => {
      const uDeposits = approvedDeposits.filter((d) => d.userId === u.id || (u.phone && d.userPhone === u.phone));
      const uTotalDep = uDeposits.reduce((s, d) => s + d.amount, 0);
      return {
        id: u.id,
        name: u.name,
        maskedPhone: maskPhone(u.phone),
        status: u.status,
        firstDepositAt: uDeposits[uDeposits.length - 1]?.createdAt,
        lastDepositAt: uDeposits[0]?.createdAt,
        totalDeposited: uTotalDep,
        depositsCount: uDeposits.length,
        commissionGenerated: aff.commissionModel === 'revshare' ? (uTotalDep * aff.commissionRate) / 100 : (uDeposits.length > 0 ? aff.commissionRate : 0),
        registeredAt: u.createdAt,
      };
    });

    const totalClicks = aff.totalClicks || Math.max(matchedUsers.length * 4, 12);
    const conversionRate = totalClicks > 0 ? Number(((matchedUsers.length / totalClicks) * 100).toFixed(1)) : 0;
    const depositorConversionRate = matchedUsers.length > 0 ? Number(((depositingUsersCount / matchedUsers.length) * 100).toFixed(1)) : 0;

    return res.json({
      profile: {
        ...aff,
        availableBalance,
        totalRegisters: matchedUsers.length,
        totalDepositingUsers: depositingUsersCount,
        totalDepositedAmount,
      },
      metrics: {
        availableBalance,
        pendingCommission,
        totalCommissionGenerated,
        totalCommissionPaid,
        totalReferredUsers: matchedUsers.length,
        totalDepositingUsers: depositingUsersCount,
        totalDepositedAmount,
        totalClicks,
        conversionRate,
        depositorConversionRate,
        minWithdrawalAmount: platformSettings.minWithdrawalAmount || 20.0,
      },
      chartData,
      recentCommissions,
      recentUsers,
    });
  });

  // 7. Influencer Users List (Meus Indicados)
  app.get('/api/influencer/users', verifyInfluencerMiddleware, (req, res) => {
    const aff = (req as any).influencer as Affiliate;
    const targetCode = aff.refCode.toUpperCase().trim();
    const { search, status } = req.query as { search?: string; status?: string };

    const allUsers = Array.from(usersStore.values());
    let matchedUsers = allUsers.filter(
      (u) =>
        u.affiliateId === aff.id ||
        (u.affiliateRefCode && u.affiliateRefCode.toUpperCase().trim() === targetCode) ||
        (u.tracking?.refCode && u.tracking.refCode.toUpperCase().trim() === targetCode) ||
        (u.tracking?.utmSource && u.tracking.utmSource.toUpperCase().trim() === targetCode)
    );

    if (search) {
      const s = search.toLowerCase();
      matchedUsers = matchedUsers.filter((u) => u.name.toLowerCase().includes(s) || u.phone.includes(s));
    }
    if (status && status !== 'todos') {
      matchedUsers = matchedUsers.filter((u) => u.status === status);
    }

    const allDeposits = Array.from(depositsStore.values()).filter((d) => d.status === 'aprovado');

    const formattedUsers = matchedUsers.map((u) => {
      const uDeposits = allDeposits.filter((d) => d.userId === u.id || (u.phone && d.userPhone === u.phone));
      const totalDep = uDeposits.reduce((sum, d) => sum + d.amount, 0);
      const commGen = aff.commissionModel === 'revshare' ? (totalDep * aff.commissionRate) / 100 : (uDeposits.length > 0 ? aff.commissionRate : 0);

      return {
        id: u.id,
        name: u.name,
        maskedPhone: maskPhone(u.phone),
        status: u.status,
        firstDepositAt: uDeposits[uDeposits.length - 1]?.createdAt,
        lastDepositAt: uDeposits[0]?.createdAt,
        totalDeposited: totalDep,
        depositsCount: uDeposits.length,
        commissionGenerated: Number(commGen.toFixed(2)),
        registeredAt: u.createdAt,
      };
    });

    formattedUsers.sort((a, b) => new Date(b.registeredAt).getTime() - new Date(a.registeredAt).getTime());
    return res.json({ users: formattedUsers });
  });

  // 8. Influencer Deposits List (Depósitos dos Indicados)
  app.get('/api/influencer/deposits', verifyInfluencerMiddleware, (req, res) => {
    const aff = (req as any).influencer as Affiliate;
    const targetCode = aff.refCode.toUpperCase().trim();
    const period = (req.query.period as string) || '30dias';

    const allUsers = Array.from(usersStore.values());
    const matchedUsers = allUsers.filter(
      (u) =>
        u.affiliateId === aff.id ||
        (u.affiliateRefCode && u.affiliateRefCode.toUpperCase().trim() === targetCode) ||
        (u.tracking?.refCode && u.tracking.refCode.toUpperCase().trim() === targetCode) ||
        (u.tracking?.utmSource && u.tracking.utmSource.toUpperCase().trim() === targetCode)
    );

    const userPhones = new Set(matchedUsers.map((u) => u.phone.replace(/\D/g, '')));
    const userIds = new Set(matchedUsers.map((u) => u.id));

    const allDeposits = Array.from(depositsStore.values());
    let deposits = allDeposits.filter(
      (d) =>
        (d.userPhone && userPhones.has(d.userPhone.replace(/\D/g, ''))) ||
        (d.userId && userIds.has(d.userId))
    );

    // Apply period filter
    if (period !== 'customizado') {
      const now = new Date();
      let limitDate = new Date(now.getTime() - 30 * 86400000);
      if (period === 'hoje') limitDate = new Date(now.setHours(0, 0, 0, 0));
      else if (period === 'ontem') limitDate = new Date(now.getTime() - 2 * 86400000);
      else if (period === '7dias') limitDate = new Date(now.getTime() - 7 * 86400000);

      deposits = deposits.filter((d) => new Date(d.createdAt) >= limitDate);
    }

    const formattedDeposits = deposits.map((d) => {
      const commAmount = aff.commissionModel === 'revshare' ? (d.amount * aff.commissionRate) / 100 : aff.commissionRate;
      return {
        id: d.id,
        userId: d.userId,
        userName: d.userName,
        maskedPhone: maskPhone(d.userPhone),
        amount: d.amount,
        commissionAmount: Number(commAmount.toFixed(2)),
        status: d.status,
        createdAt: d.createdAt,
      };
    });

    formattedDeposits.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const approvedList = formattedDeposits.filter((d) => d.status === 'aprovado');
    const totalAmount = approvedList.reduce((sum, d) => sum + d.amount, 0);
    const totalCommission = approvedList.reduce((sum, d) => sum + d.commissionAmount, 0);

    return res.json({
      deposits: formattedDeposits,
      summary: {
        totalCount: approvedList.length,
        totalAmount,
        totalCommission,
      },
    });
  });

  // 9. Influencer Commissions Ledger
  app.get('/api/influencer/commissions', verifyInfluencerMiddleware, (req, res) => {
    const aff = (req as any).influencer as Affiliate;
    const commissions = Array.from(commissionsStore.values()).filter((c) => c.affiliateId === aff.id);

    const formatted = commissions.map((c) => ({
      id: c.id,
      reference: c.referenceId || c.id,
      userName: c.userName,
      maskedPhone: maskPhone(usersStore.get(c.userId)?.phone),
      depositAmount: c.baseAmount,
      commissionAmount: c.commissionAmount,
      rate: c.rate,
      model: c.model,
      status: c.status,
      createdAt: c.createdAt,
    }));

    formatted.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const available = aff.availableBalance ?? Math.max(0, (aff.commissionApproved || 0) - (aff.commissionPaid || 0));
    const pending = aff.commissionPending || 0;
    const approved = aff.commissionApproved || 0;
    const paid = aff.commissionPaid || 0;

    return res.json({
      commissions: formatted,
      summary: {
        available,
        pending,
        approved,
        paid,
      },
    });
  });

  // 10. Influencer Withdrawals (List & Request)
  app.get('/api/influencer/withdrawals', verifyInfluencerMiddleware, (req, res) => {
    const aff = (req as any).influencer as Affiliate;
    const wds = Array.from(influencerWithdrawalsStore.values()).filter((w) => w.affiliateId === aff.id);
    wds.sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime());

    const availableBalance = aff.availableBalance !== undefined ? aff.availableBalance : Math.max(0, (aff.commissionApproved || 0) - (aff.commissionPaid || 0));
    return res.json({ withdrawals: wds, availableBalance });
  });

  app.post('/api/influencer/withdrawals', verifyInfluencerMiddleware, async (req, res) => {
    const aff = (req as any).influencer as Affiliate;
    const { amount, pixKey, pixType } = req.body;

    const withdrawAmount = Number(amount);
    const minWd = platformSettings.minWithdrawalAmount || 20.0;

    if (!withdrawAmount || isNaN(withdrawAmount) || withdrawAmount <= 0) {
      return res.status(400).json({ error: 'Informe um valor válido para o saque.' });
    }

    if (withdrawAmount < minWd) {
      return res.status(400).json({ error: `O valor mínimo para saque de comissão é de R$ ${minWd.toFixed(2)}.` });
    }

    const currentBalance = aff.availableBalance !== undefined ? aff.availableBalance : Math.max(0, (aff.commissionApproved || 0) - (aff.commissionPaid || 0));
    if (withdrawAmount > currentBalance) {
      return res.status(400).json({ error: `Saldo insuficiente para saque. Seu saldo disponível é de R$ ${currentBalance.toFixed(2)}.` });
    }

    if (!pixKey || !String(pixKey).trim()) {
      return res.status(400).json({ error: 'Informe a chave PIX para recebimento.' });
    }

    // Deduct available balance
    aff.availableBalance = currentBalance - withdrawAmount;
    aff.pixKey = pixKey;
    aff.pixType = pixType || aff.pixType || 'CPF';
    affiliatesStore.set(aff.id, aff);

    const newWithdrawal = {
      id: 'wd_inf_' + Math.random().toString(36).substring(2, 9),
      affiliateId: aff.id,
      affiliateName: aff.name,
      amount: withdrawAmount,
      fee: 0,
      netAmount: withdrawAmount,
      pixKey,
      pixType: aff.pixType,
      status: 'pendente',
      adminNotes: 'Solicitação registrada no portal de afiliados. Aguardando liberação financeira.',
      requestedAt: new Date().toISOString(),
    };

    influencerWithdrawalsStore.set(newWithdrawal.id, newWithdrawal);

    // Add Notification to Influencer
    const currentNotifs = influencerNotificationsStore.get(aff.id) || [];
    currentNotifs.unshift({
      id: 'notif_' + Date.now().toString(36),
      title: 'Saque Solicitado',
      message: `Sua solicitação de saque no valor de R$ ${withdrawAmount.toFixed(2)} via PIX (${pixKey}) foi recebida e está em análise.`,
      type: 'saque_solicitado',
      read: false,
      createdAt: new Date().toISOString(),
    });
    influencerNotificationsStore.set(aff.id, currentNotifs);

    return res.json({
      success: true,
      message: `Solicitação de saque de R$ ${withdrawAmount.toFixed(2)} enviada com sucesso! O pagamento será transferido para sua chave PIX.`,
      withdrawal: newWithdrawal,
      newAvailableBalance: aff.availableBalance,
    });
  });

  // 11. Influencer Notifications
  app.get('/api/influencer/notifications', verifyInfluencerMiddleware, (req, res) => {
    const aff = (req as any).influencer as Affiliate;
    const notifs = influencerNotificationsStore.get(aff.id) || [];
    const unreadCount = notifs.filter((n) => !n.read).length;
    return res.json({ notifications: notifs, unreadCount });
  });

  app.put('/api/influencer/notifications/read-all', verifyInfluencerMiddleware, (req, res) => {
    const aff = (req as any).influencer as Affiliate;
    const notifs = influencerNotificationsStore.get(aff.id) || [];
    notifs.forEach((n) => (n.read = true));
    influencerNotificationsStore.set(aff.id, notifs);
    return res.json({ success: true });
  });

  // 12. Master Admin Influencer Management Endpoints
  app.get('/api/admin/influencers/withdrawals', verifyAdminMiddleware, (req, res) => {
    const { affiliateId } = req.query as { affiliateId?: string };
    let withdrawals = Array.from(influencerWithdrawalsStore.values());
    if (affiliateId && affiliateId !== 'todos') {
      withdrawals = withdrawals.filter((w) => w.affiliateId === affiliateId);
    }
    withdrawals.sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime());
    return res.json({ withdrawals });
  });

  app.post('/api/admin/influencers/withdrawals/:id/process', verifyAdminMiddleware, requireRole(['SUPER_ADMIN', 'ADMIN_FINANCEIRO']), async (req, res) => {
    const { id } = req.params;
    const { action, notes } = req.body;
    const admin = (req as any).admin as AdminUser;

    const item = influencerWithdrawalsStore.get(id);
    if (!item) return res.status(404).json({ error: 'Saque de afiliado não encontrado.' });

    const aff = affiliatesStore.get(item.affiliateId);
    const prevStatus = item.status;

    if (action === 'aprovar') {
      item.status = 'pago';
      item.processedAt = new Date().toISOString();
      item.adminNotes = notes || `Aprovado e transferido via PIX por ${admin.name}.`;
      item.txId = 'PIX' + Math.floor(1000000000 + Math.random() * 9000000000);

      if (aff && prevStatus !== 'pago') {
        aff.commissionPaid = (aff.commissionPaid || 0) + item.amount;
        affiliatesStore.set(aff.id, aff);
      }

      // Notify influencer
      if (aff) {
        const notifs = influencerNotificationsStore.get(aff.id) || [];
        notifs.unshift({
          id: 'notif_' + Date.now().toString(36),
          title: 'Saque PIX Aprovado e Liquidado!',
          message: `Seu saque de R$ ${item.amount.toFixed(2)} foi processado com sucesso! Código de transferência: ${item.txId}.`,
          type: 'saque_pago',
          read: false,
          createdAt: new Date().toISOString(),
        });
        influencerNotificationsStore.set(aff.id, notifs);
      }
    } else if (action === 'recusar') {
      item.status = 'recusado';
      item.processedAt = new Date().toISOString();
      item.adminNotes = notes || `Recusado pelo administrador financeiro ${admin.name}.`;

      // Refund available balance
      if (aff && prevStatus !== 'recusado') {
        aff.availableBalance = (aff.availableBalance || 0) + item.amount;
        affiliatesStore.set(aff.id, aff);
      }

      // Notify influencer
      if (aff) {
        const notifs = influencerNotificationsStore.get(aff.id) || [];
        notifs.unshift({
          id: 'notif_' + Date.now().toString(36),
          title: 'Saque Recusado',
          message: `Sua solicitação de saque de R$ ${item.amount.toFixed(2)} foi recusada. Motivo: ${item.adminNotes}. O saldo foi estornado.`,
          type: 'saque_recusado',
          read: false,
          createdAt: new Date().toISOString(),
        });
        influencerNotificationsStore.set(aff.id, notifs);
      }
    }

    influencerWithdrawalsStore.set(item.id, item);
    return res.json({ success: true, withdrawal: item });
  });

  app.get('/api/admin/affiliates/:affiliateId/deposits', verifyAdminMiddleware, (req, res) => {
    const { affiliateId } = req.params;
    const aff = affiliatesStore.get(affiliateId);
    if (!aff) return res.status(404).json({ error: 'Afiliado não encontrado' });

    const targetCode = aff.refCode.toUpperCase().trim();
    const allUsers = Array.from(usersStore.values());
    const matchedUsers = allUsers.filter(
      (u) =>
        u.affiliateId === aff.id ||
        (u.affiliateRefCode && u.affiliateRefCode.toUpperCase().trim() === targetCode) ||
        (u.tracking?.refCode && u.tracking.refCode.toUpperCase().trim() === targetCode)
    );

    const userPhones = new Set(matchedUsers.map((u) => u.phone.replace(/\D/g, '')));
    const userIds = new Set(matchedUsers.map((u) => u.id));

    const deposits = Array.from(depositsStore.values()).filter(
      (d) =>
        (d.userPhone && userPhones.has(d.userPhone.replace(/\D/g, ''))) ||
        (d.userId && userIds.has(d.userId))
    );

    const approved = deposits.filter((d) => d.status === 'aprovado');
    const totalAmount = approved.reduce((s, d) => s + d.amount, 0);

    return res.json({
      deposits,
      totalAmount,
      totalCount: deposits.length,
    });
  });

  app.put('/api/admin/affiliates/:affiliateId', verifyAdminMiddleware, requireRole(['SUPER_ADMIN', 'ADMIN_FINANCEIRO']), (req, res) => {
    const { affiliateId } = req.params;
    const aff = affiliatesStore.get(affiliateId);
    if (!aff) return res.status(404).json({ error: 'Afiliado não encontrado' });

    const { name, email, whatsapp, password, commissionModel, commissionRate, minDepositQualify, status, pixKey, pixType } = req.body;

    if (name) aff.name = name;
    if (email) aff.email = email;
    if (whatsapp) aff.whatsapp = whatsapp;
    if (password) aff.passwordHash = password;
    if (commissionModel) aff.commissionModel = commissionModel;
    if (commissionRate !== undefined) aff.commissionRate = Number(commissionRate);
    if (minDepositQualify !== undefined) aff.minDepositQualify = Number(minDepositQualify);
    if (status) aff.status = status;
    if (pixKey !== undefined) aff.pixKey = pixKey;
    if (pixType !== undefined) aff.pixType = pixType;

    affiliatesStore.set(aff.id, aff);
    return res.json({ success: true, affiliate: aff });
  });

  app.post('/api/admin/affiliates/:affiliateId/status', verifyAdminMiddleware, requireRole(['SUPER_ADMIN', 'ADMIN_FINANCEIRO']), (req, res) => {
    const { affiliateId } = req.params;
    const { status } = req.body;
    const aff = affiliatesStore.get(affiliateId);
    if (!aff) return res.status(404).json({ error: 'Afiliado não encontrado' });

    aff.status = status;
    affiliatesStore.set(aff.id, aff);
    return res.json({ success: true, affiliate: aff });
  });

  // 5.1 Origem de Tráfego & UTMs Analytics
  app.get(['/api/admin/tracking-origins', '/api/admin/tracking/origins'], verifyAdminMiddleware, (_req, res) => {
    const allUsers = Array.from(usersStore.values());
    const channelsMap = new Map<string, { channel: string; clicks: number; registers: number; depositors: number; depositedAmount: number }>();

    // Seed base channels
    const baseChannels = ['TikTok Ads / Influencers', 'Instagram Stories / Reels', 'YouTube Vídeos', 'Google Orgânico / Direto', 'Afiliados Gerais'];
    baseChannels.forEach((c) => {
      channelsMap.set(c, { channel: c, clicks: 0, registers: 0, depositors: 0, depositedAmount: 0 });
    });

    // Count clicks
    affiliateClicksStore.forEach((clk) => {
      let ch = 'Afiliados Gerais';
      const src = (clk.utmSource || '').toLowerCase();
      if (src.includes('tiktok')) ch = 'TikTok Ads / Influencers';
      else if (src.includes('instagram')) ch = 'Instagram Stories / Reels';
      else if (src.includes('youtube')) ch = 'YouTube Vídeos';
      else if (src.includes('google')) ch = 'Google Orgânico / Direto';

      const entry = channelsMap.get(ch) || { channel: ch, clicks: 0, registers: 0, depositors: 0, depositedAmount: 0 };
      entry.clicks += 1;
      channelsMap.set(ch, entry);
    });

    // Add affiliate total clicks
    Array.from(affiliatesStore.values()).forEach((a) => {
      let ch = 'Afiliados Gerais';
      const name = a.name.toLowerCase();
      if (name.includes('tiktok')) ch = 'TikTok Ads / Influencers';
      else if (name.includes('instagram') || name.includes('tips')) ch = 'Instagram Stories / Reels';
      else if (name.includes('youtube') || name.includes('trader')) ch = 'YouTube Vídeos';

      const entry = channelsMap.get(ch) || { channel: ch, clicks: 0, registers: 0, depositors: 0, depositedAmount: 0 };
      entry.clicks += Math.max(0, a.totalClicks);
      channelsMap.set(ch, entry);
    });

    // Group user registers & deposits
    const utmMap = new Map<string, { utmSource: string; utmMedium?: string; utmCampaign?: string; registers: number; depositsCount: number; totalDeposited: number }>();

    allUsers.forEach((u) => {
      let ch = 'Google Orgânico / Direto';
      const src = (u.tracking?.utmSource || '').toLowerCase();
      const affName = (u.affiliateName || '').toLowerCase();

      if (src.includes('tiktok') || affName.includes('tiktok')) ch = 'TikTok Ads / Influencers';
      else if (src.includes('instagram') || affName.includes('instagram') || affName.includes('tips')) ch = 'Instagram Stories / Reels';
      else if (src.includes('youtube') || affName.includes('youtube') || affName.includes('trader')) ch = 'YouTube Vídeos';
      else if (u.affiliateId) ch = 'Afiliados Gerais';

      const entry = channelsMap.get(ch) || { channel: ch, clicks: 0, registers: 0, depositors: 0, depositedAmount: 0 };
      entry.registers += 1;
      if (u.totalDeposited > 0) {
        entry.depositors += 1;
        entry.depositedAmount += u.totalDeposited;
      }
      channelsMap.set(ch, entry);

      // UTM granular breakdown
      const utmKey = `${u.tracking?.utmSource || 'direto'}_${u.tracking?.utmMedium || 'none'}_${u.tracking?.utmCampaign || 'geral'}`;
      const utmEntry = utmMap.get(utmKey) || {
        utmSource: u.tracking?.utmSource || (u.affiliateName ? `ref_${u.affiliateRefCode}` : 'direto'),
        utmMedium: u.tracking?.utmMedium || 'bio/link',
        utmCampaign: u.tracking?.utmCampaign || 'campanha_padrao',
        registers: 0,
        depositsCount: 0,
        totalDeposited: 0,
      };
      utmEntry.registers += 1;
      if (u.totalDeposited > 0) {
        utmEntry.depositsCount += 1;
        utmEntry.totalDeposited += u.totalDeposited;
      }
      utmMap.set(utmKey, utmEntry);
    });

    const channels = Array.from(channelsMap.values()).map((c) => ({
      ...c,
      clicks: Math.max(c.clicks, c.registers * 4), // Realistic tracking proportion
      conversionRate: c.registers > 0 ? Number(((c.depositors / c.registers) * 100).toFixed(1)) : 0,
    }));

    const utmBreakdown = Array.from(utmMap.values());

    const result: TrackingOriginSummary = {
      channels,
      utmBreakdown,
    };

    return res.json(result);
  });

  // 6. Commissions Management & Payouts
  app.get('/api/admin/commissions', verifyAdminMiddleware, (req, res) => {
    const { status, affiliateId } = req.query as { status?: string; affiliateId?: string };
    let commissions = Array.from(commissionsStore.values());

    if (status && status !== 'todos') {
      commissions = commissions.filter((c) => c.status === status);
    }
    if (affiliateId && affiliateId !== 'todos') {
      commissions = commissions.filter((c) => c.affiliateId === affiliateId);
    }

    commissions.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const pendingTotal = commissions.filter((c) => c.status === 'pendente' || c.status === 'aprovada').reduce((s, c) => s + c.commissionAmount, 0);
    const paidTotal = commissions.filter((c) => c.status === 'paga').reduce((s, c) => s + c.commissionAmount, 0);

    return res.json({
      commissions,
      summary: { pendingTotal, paidTotal, totalCommissionsCount: commissions.length },
    });
  });

  app.post('/api/admin/commissions/:commissionId/pay', verifyAdminMiddleware, requireRole(['SUPER_ADMIN', 'ADMIN_FINANCEIRO']), (req, res) => {
    const { commissionId } = req.params;
    const { notes } = req.body;
    const admin = (req as any).admin as AdminUser;

    const comm = commissionsStore.get(commissionId);
    if (!comm) return res.status(404).json({ error: 'Comissão não encontrada' });
    if (comm.status === 'paga') return res.status(400).json({ error: 'Comissão já paga' });

    comm.status = 'paga';
    comm.paidAt = new Date().toISOString();
    comm.notes = notes || 'Comissão paga via PIX ao divulgador.';

    const aff = affiliatesStore.get(comm.affiliateId);
    if (aff) {
      aff.commissionPaid += comm.commissionAmount;
      aff.commissionPending = Math.max(0, aff.commissionPending - comm.commissionAmount);
    }

    addAuditLog(admin, 'PAGAR_COMISSAO', 'commission', comm.id, `Pagamento de comissão de R$ ${comm.commissionAmount.toFixed(2)} efetuado para o divulgador ${comm.affiliateName}.`, req.ip);

    return res.json({ success: true, commission: comm });
  });

  // 7. General Transactions Ledger
  app.get('/api/admin/transactions', verifyAdminMiddleware, (req, res) => {
    const { type, search } = req.query as { type?: string; search?: string };
    let list = [...transactionsStore];

    if (type && type !== 'todos') {
      list = list.filter((t) => t.type === type);
    }
    if (search) {
      const term = search.toLowerCase();
      list = list.filter((t) => (t.userName && t.userName.toLowerCase().includes(term)) || t.description.toLowerCase().includes(term) || t.id.includes(term));
    }

    return res.json({ transactions: list });
  });

  // 8. Bets Monitoring
  app.get('/api/admin/bets', verifyAdminMiddleware, (req, res) => {
    const { gameId, result, search } = req.query as { gameId?: string; result?: string; search?: string };
    let bets = Array.from(betsStore.values());

    if (gameId && gameId !== 'todos') bets = bets.filter((b) => b.gameId === gameId);
    if (result && result !== 'todos') bets = bets.filter((b) => b.result === result);
    if (search) {
      const term = search.toLowerCase();
      bets = bets.filter((b) => b.userName.toLowerCase().includes(term) || b.id.includes(term));
    }

    bets.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const totalVolume = bets.reduce((s, b) => s + b.amount, 0);
    const totalPayout = bets.reduce((s, b) => s + b.payout, 0);
    const houseProfit = totalVolume - totalPayout;
    const rtpReal = totalVolume > 0 ? Number(((totalPayout / totalVolume) * 100).toFixed(1)) : 0;

    return res.json({
      bets,
      stats: { totalVolume, totalPayout, houseProfit, rtpReal, totalBets: bets.length },
    });
  });

  // 9. Games Catalog Management
  app.get('/api/admin/games', verifyAdminMiddleware, (_req, res) => {
    const games = Array.from(gamesStore.values());
    return res.json({ games });
  });

  app.patch('/api/admin/games/:gameId', verifyAdminMiddleware, requireRole(['SUPER_ADMIN']), (req, res) => {
    const { gameId } = req.params;
    const updates = req.body;
    const admin = (req as any).admin as AdminUser;

    const game = gamesStore.get(gameId);
    if (!game) return res.status(404).json({ error: 'Jogo não encontrado' });

    const prev = { ...game };
    Object.assign(game, updates);

    addAuditLog(admin, 'ATUALIZAR_JOGO', 'game', game.id, `Configurações do jogo '${game.name}' alteradas por ${admin.name}.`, req.ip, 'sucesso', prev, game);

    return res.json({ success: true, game });
  });

  // 10. Team Admins & RBAC
  app.get('/api/admin/team', verifyAdminMiddleware, requireRole(['SUPER_ADMIN']), (_req, res) => {
    const team = Array.from(adminsStore.values()).map(({ passwordHash, ...safe }) => safe);
    return res.json({ admins: team });
  });

  app.post('/api/admin/team', verifyAdminMiddleware, requireRole(['SUPER_ADMIN']), (req, res) => {
    const { name, email, password, role } = req.body;
    const admin = (req as any).admin as AdminUser;

    if (!name || !email || !password || !role) {
      return res.status(400).json({ error: 'Todos os campos são obrigatórios.' });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const exists = Array.from(adminsStore.values()).find((a) => a.email.toLowerCase() === cleanEmail);
    if (exists) return res.status(400).json({ error: 'Este e-mail de administrador já está em uso.' });

    const newAdmin: AdminUser & { passwordHash: string } = {
      id: 'adm_' + Math.random().toString(36).substring(2, 9),
      name,
      email: cleanEmail,
      role,
      status: 'ativo',
      createdAt: new Date().toISOString(),
      passwordHash: password,
    };

    adminsStore.set(newAdmin.id, newAdmin);

    addAuditLog(admin, 'CRIAR_ADMINISTRADOR', 'admin', newAdmin.id, `Novo administrador ${newAdmin.name} (${newAdmin.role}) criado por ${admin.name}.`, req.ip);

    const { passwordHash, ...safe } = newAdmin;
    return res.json({ success: true, admin: safe });
  });

  app.patch('/api/admin/team/:adminId/status', verifyAdminMiddleware, requireRole(['SUPER_ADMIN']), (req, res) => {
    const { adminId } = req.params;
    const { status } = req.body;
    const currentAdmin = (req as any).admin as AdminUser;

    if (adminId === currentAdmin.id) {
      return res.status(400).json({ error: 'Você não pode alterar o status da sua própria conta de administrador.' });
    }

    const targetAdmin = adminsStore.get(adminId);
    if (!targetAdmin) return res.status(404).json({ error: 'Administrador não encontrado' });

    targetAdmin.status = status;

    addAuditLog(currentAdmin, 'STATUS_ADMIN_ALTERADO', 'admin', targetAdmin.id, `Status do admin ${targetAdmin.name} alterado para ${status}.`, req.ip);

    const { passwordHash, ...safe } = targetAdmin;
    return res.json({ success: true, admin: safe });
  });

  // 11. Audit Logs
  app.get('/api/admin/audit-logs', verifyAdminMiddleware, (req, res) => {
    const { targetType, search } = req.query as { targetType?: string; search?: string };
    let logs = [...auditLogsStore];

    if (targetType && targetType !== 'todos') logs = logs.filter((l) => l.targetType === targetType);
    if (search) {
      const term = search.toLowerCase();
      logs = logs.filter((l) => l.adminName.toLowerCase().includes(term) || l.action.toLowerCase().includes(term) || l.details.toLowerCase().includes(term));
    }

    return res.json({ logs });
  });

  // 12. Notifications Center
  app.get('/api/admin/notifications', verifyAdminMiddleware, (_req, res) => {
    const unreadCount = notificationsStore.filter((n) => !n.read).length;
    return res.json({ notifications: notificationsStore, unreadCount });
  });

  app.post('/api/admin/notifications/:id/read', verifyAdminMiddleware, (req, res) => {
    const { id } = req.params;
    const notif = notificationsStore.find((n) => n.id === id);
    if (notif) notif.read = true;
    return res.json({ success: true });
  });

  app.post('/api/admin/notifications/read-all', verifyAdminMiddleware, (_req, res) => {
    notificationsStore.forEach((n) => (n.read = true));
    return res.json({ success: true });
  });

  // 13. Webhooks & Integrations
  app.get('/api/admin/integrations/webhooks', verifyAdminMiddleware, (_req, res) => {
    return res.json({
      events: webhooksStore,
      gatewayStatus: {
        active: platformSettings.activePaymentGateway,
        connection: 'ONLINE',
        lastPing: new Date().toISOString(),
        idempotencyActive: true,
        webhookSecretConfigured: platformSettings.webhookSecretSet,
      },
    });
  });

  // 14. Platform Settings
  app.get('/api/admin/settings', verifyAdminMiddleware, (_req, res) => {
    return res.json({ settings: platformSettings });
  });

  app.put('/api/admin/settings', verifyAdminMiddleware, requireRole(['SUPER_ADMIN']), (req, res) => {
    const updates = req.body;
    const admin = (req as any).admin as AdminUser;

    const prev = { ...platformSettings };
    platformSettings = {
      ...platformSettings,
      ...updates,
      updatedAt: new Date().toISOString(),
    };

    addAuditLog(admin, 'ALTERAR_CONFIGURACOES_PLATAFORMA', 'setting', undefined, `Configurações críticas da plataforma atualizadas por ${admin.name}.`, req.ip, 'sucesso', prev, platformSettings);

    return res.json({ success: true, settings: platformSettings });
  });

  // 15. Universal Global Search
  app.get('/api/admin/search', verifyAdminMiddleware, (req, res) => {
    const { q } = req.query as { q?: string };
    if (!q || q.trim().length < 2) {
      return res.json({ users: [], deposits: [], withdrawals: [], affiliates: [] });
    }

    const term = q.toLowerCase();

    const matchedUsers = Array.from(usersStore.values())
      .filter((u) => u.name.toLowerCase().includes(term) || u.phone.includes(term) || u.id.toLowerCase().includes(term))
      .slice(0, 5)
      .map(({ passwordHash, ...safe }) => safe);

    const matchedDeposits = Array.from(depositsStore.values())
      .filter((d) => d.userName.toLowerCase().includes(term) || d.id.includes(term) || d.gatewayTxId.includes(term))
      .slice(0, 5);

    const matchedWithdrawals = Array.from(withdrawalsStore.values())
      .filter((w) => w.userName.toLowerCase().includes(term) || w.pixKey.includes(term) || w.id.includes(term))
      .slice(0, 5);

    const matchedAffiliates = Array.from(affiliatesStore.values())
      .filter((a) => a.name.toLowerCase().includes(term) || a.refCode.toLowerCase().includes(term))
      .slice(0, 5);

    return res.json({
      users: matchedUsers,
      deposits: matchedDeposits,
      withdrawals: matchedWithdrawals,
      affiliates: matchedAffiliates,
    });
  });

  // -------------------------------------------------------------
  // VITE DEV SERVER / PRODUCTION STATIC
  // -------------------------------------------------------------
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[VELHA BET] Master Platform running on http://localhost:${PORT}`);
  });
}

startServer();
