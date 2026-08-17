export type AdminRole = 'SUPER_ADMIN' | 'ADMIN_FINANCEIRO' | 'ADMIN_SUPORTE' | 'ANALISTA';

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  status: 'ativo' | 'bloqueado' | 'inativo';
  avatar?: string;
  lastLoginAt?: string;
  lastLoginIp?: string;
  createdAt: string;
}

export type UserAccountStatus = 'ativo' | 'bloqueado' | 'suspenso' | 'em_analise';

export interface UserOriginTracking {
  sourceUrl?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
  refCode?: string;
  affiliateId?: string;
  firstAccessAt: string;
  registeredAt: string;
}

export interface PlatformUser {
  id: string;
  name: string;
  email?: string;
  phone: string;
  document?: string; // CPF
  status: UserAccountStatus;
  balance: number;
  bonus: number;
  totalDeposited: number;
  totalWithdrawn: number;
  totalBet: number;
  totalWon: number;
  netResult: number; // Lucro ou prejuízo do usuário
  affiliateId?: string;
  affiliateName?: string;
  affiliateRefCode?: string;
  tracking?: UserOriginTracking;
  lastLoginAt?: string;
  lastLoginIp?: string;
  createdAt: string;
}

export type DepositStatus = 'pendente' | 'processando' | 'aprovado' | 'recusado' | 'cancelado' | 'estornado';

export interface DepositRecord {
  id: string;
  userId: string;
  userName: string;
  userPhone: string;
  amount: number;
  fee: number;
  netAmount: number;
  paymentMethod: 'PIX' | 'CARTAO' | 'BOLETO' | 'CRYPTO';
  status: DepositStatus;
  gatewayTxId: string;
  gatewayName: string;
  affiliateId?: string;
  affiliateName?: string;
  createdAt: string;
  confirmedAt?: string;
}

export type WithdrawalStatus = 'pendente' | 'em_analise' | 'processando' | 'pago' | 'recusado' | 'cancelado';

export interface WithdrawalRecord {
  id: string;
  userId: string;
  userName: string;
  userPhone: string;
  amount: number;
  fee: number;
  netAmount: number;
  paymentMethod: 'PIX' | 'TED';
  pixKey: string;
  pixType: 'CPF' | 'EMAIL' | 'TELEFONE' | 'EVP';
  status: WithdrawalStatus;
  gatewayTxId?: string;
  affiliateId?: string;
  affiliateName?: string;
  adminNotes?: string;
  processedByAdminId?: string;
  processedByAdminName?: string;
  createdAt: string;
  updatedAt: string;
}

export type BetResult = 'vitoria_jogador' | 'vitoria_casa' | 'empate' | 'em_andamento' | 'cancelada';

export interface BetRecord {
  id: string;
  userId: string;
  userName: string;
  userPhone: string;
  gameId: string;
  gameName: string;
  amount: number;
  multiplier: number;
  potentialPayout: number;
  payout: number;
  result: BetResult;
  status: 'finalizada' | 'em_aberto' | 'cancelada';
  createdAt: string;
}

export interface GameCatalogItem {
  id: string;
  slug: string;
  name: string;
  category: 'Tabuleiro' | 'Cassino' | 'Crash' | 'Cartas' | 'Slots';
  status: 'ativo' | 'inativo' | 'manutencao';
  rtpPercentage: number;
  rtpTarget?: number;
  minBet: number;
  maxBet: number;
  totalBetsCount: number;
  totalVolume: number;
  houseProfit: number;
  createdAt: string;
}

export type GameConfig = GameCatalogItem;

export type CommissionModel = 'revshare' | 'cpa_deposit' | 'cpa_register';

export interface Affiliate {
  id: string;
  name: string;
  email: string;
  whatsapp: string;
  refCode: string;
  status: 'ativo' | 'pausado' | 'bloqueado';
  commissionModel: CommissionModel;
  commissionRate: number; // % para revshare ou valor fixo R$ para CPA
  minDepositQualify?: number; // Para CPA
  totalClicks: number;
  totalRegisters: number;
  totalActiveUsers: number;
  totalDepositingUsers: number;
  totalDepositsCount: number;
  totalDepositedAmount: number;
  totalWithdrawnAmount: number;
  totalRevenueBase: number;
  commissionGenerated: number;
  commissionApproved: number;
  commissionPaid: number;
  commissionPending: number;
  passwordHash?: string;
  pixKey?: string;
  pixType?: 'CPF' | 'CNPJ' | 'EMAIL' | 'TELEFONE' | 'EVP';
  availableBalance?: number;
  createdAt: string;
}

export interface AffiliateClickRecord {
  id: string;
  affiliateId: string;
  refCode: string;
  ip: string;
  userAgent?: string;
  sourceUrl?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
  createdAt: string;
}

export interface CommissionRecord {
  id: string;
  referenceId?: string;
  rate?: number;
  affiliateId: string;
  affiliateName: string;
  userId: string;
  userName: string;
  depositId?: string;
  depositAmount?: number;
  baseAmount: number;
  commissionAmount: number;
  model: CommissionModel;
  status: 'pendente' | 'aprovada' | 'paga' | 'cancelada';
  notes?: string;
  createdAt: string;
  paidAt?: string;
}

export type TransactionType =
  | 'deposito'
  | 'saque'
  | 'aposta'
  | 'premio_aposta'
  | 'comissao_afiliado'
  | 'ajuste_manual_admin'
  | 'bonus_boas_vindas'
  | 'estorno';

export interface TransactionRecord {
  id: string;
  userId?: string;
  userName?: string;
  type: TransactionType;
  amount: number; // Positivo (crédito) ou Negativo (débito)
  balanceBefore?: number;
  balanceAfter?: number;
  referenceId?: string;
  description: string;
  adminId?: string;
  createdAt: string;
}

export interface WebhookEventRecord {
  id: string;
  gateway: 'MercadoPago' | 'Asaas' | 'EFI_Gerencianet' | 'Stripe' | 'SuitPay' | 'EzzePay' | string;
  eventId: string;
  eventType: 'payment.approved' | 'payment.refunded' | 'withdrawal.completed' | 'withdrawal.failed' | string;
  idempotencyKey: string;
  payload: Record<string, any>;
  status: 'processado' | 'duplicado' | 'erro' | 'ignorado' | 'approved' | 'rejected' | string;
  errorMessage?: string;
  receivedAt: string;
  processedAt?: string;
}

export type WebhookLog = WebhookEventRecord;

export interface AuditLogRecord {
  id: string;
  adminId: string;
  adminName: string;
  adminRole: AdminRole;
  action: string;
  targetType: 'user' | 'deposit' | 'withdrawal' | 'affiliate' | 'commission' | 'game' | 'setting' | 'admin';
  targetId?: string;
  details: string;
  payloadBefore?: any;
  payloadAfter?: any;
  ip: string;
  status: 'sucesso' | 'falha' | 'aviso';
  createdAt: string;
}

export interface AdminNotification {
  id: string;
  type: 'novo_saque' | 'novo_deposito' | 'erro_webhook' | 'novo_usuario' | 'alerta_operacional' | 'seguranca';
  title: string;
  message: string;
  read: boolean;
  linkTab?: string;
  referenceId?: string;
  createdAt: string;
}

export interface PlatformSettings {
  platformName: string;
  platformUrl: string;
  maintenanceMode: boolean;
  minDepositAmount: number;
  maxDepositAmount: number;
  minWithdrawalAmount: number;
  maxWithdrawalAmount: number;
  minDeposit?: number;
  maxDeposit?: number;
  minWithdrawal?: number;
  maxWithdrawal?: number;
  withdrawalFeePercent?: number;
  bonusFirstDepositPercent?: number;
  rolloverMultiplier?: number;
  welcomeBonusAmount: number;
  autoApproveWithdrawalLimit: number; // Saques até este valor podem ser auto processados
  defaultAffiliateRevShare: number; // % padrão
  defaultAffiliateCPA: number; // R$ padrão
  activePaymentGateway: string;
  requireDocumentForWithdrawal: boolean;
  webhookSecretSet: boolean;
  updatedAt: string;
}

export type DatePeriodFilter = 'hoje' | 'ontem' | '7dias' | '30dias' | 'este_mes' | 'mes_anterior' | 'customizado';

export interface DashboardMetrics {
  totalUsers: number;
  activeUsers: number;
  onlineUsers: number;
  newUsersToday: number;
  newUsers7Days: number;
  totalDeposited: number;
  depositsToday: number;
  totalWithdrawn: number;
  pendingWithdrawalsCount: number;
  pendingWithdrawalsAmount: number;
  approvedWithdrawalsAmount: number;
  rejectedWithdrawalsCount: number;
  totalMovedVolume: number;
  ggrRevenue: number; // Total apostado - Total pago em prêmios
  chartDepositsVsWithdrawals: { date: string; deposits: number; withdrawals: number }[];
  chartNewUsersByDay: { date: string; users: number }[];
  chartBettingVolumeByDay: { date: string; volume: number; houseProfit: number }[];
  chartUsersByOrigin: { source: string; usersCount: number; depositsAmount: number }[];
}

export interface TrackingChannelSummary {
  channel: string;
  clicks: number;
  registers: number;
  depositors: number;
  depositedAmount: number;
  conversionRate: number;
}

export interface UtmCampaignSummary {
  utmSource: string;
  utmMedium?: string;
  utmCampaign?: string;
  registers: number;
  depositsCount: number;
  totalDeposited: number;
}

export interface TrackingOriginSummary {
  channels: TrackingChannelSummary[];
  utmBreakdown: UtmCampaignSummary[];
}
