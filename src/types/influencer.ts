export type InfluencerStatus = 'ativo' | 'pausado' | 'bloqueado';
export type CommissionModel = 'revshare' | 'cpa_deposit' | 'cpa_register';
export type InfluencerPixType = 'CPF' | 'CNPJ' | 'EMAIL' | 'TELEFONE' | 'EVP';
export type InfluencerWithdrawalStatus =
  | 'pendente'
  | 'em_analise'
  | 'processando'
  | 'pago'
  | 'recusado'
  | 'cancelado';

export interface InfluencerProfile {
  id: string;
  name: string;
  email: string;
  whatsapp: string;
  refCode: string;
  status: InfluencerStatus;
  commissionModel: CommissionModel;
  commissionRate: number;
  minDepositQualify?: number;
  pixKey?: string;
  pixType?: InfluencerPixType;
  availableBalance: number; // Saldo disponível para saque
  pendingBalance: number; // Saldo em análise / retenção
  totalPaid: number; // Total já pago em saques
  totalClicks: number;
  totalRegisters: number;
  totalActiveUsers: number;
  totalDepositingUsers: number;
  totalDepositsCount: number;
  totalDepositedAmount: number;
  commissionGenerated: number;
  createdAt: string;
}

export interface InfluencerReferredUser {
  id: string;
  name: string;
  maskedPhone: string; // Ex: (11) 987••-••21 para privacidade
  status: string;
  firstDepositAt?: string;
  lastDepositAt?: string;
  totalDeposited: number;
  depositsCount: number;
  commissionGenerated: number;
  registeredAt: string;
}

export interface InfluencerDepositItem {
  id: string;
  userId: string;
  userName: string;
  maskedPhone: string;
  amount: number;
  commissionAmount: number;
  status: 'aprovado' | 'pendente' | 'recusado';
  createdAt: string;
}

export interface InfluencerCommissionItem {
  id: string;
  reference: string;
  userName: string;
  maskedPhone: string;
  depositAmount: number;
  commissionAmount: number;
  rate: number;
  model: CommissionModel;
  status: 'aprovado' | 'pendente' | 'pago' | 'ajustado';
  createdAt: string;
}

export interface InfluencerWithdrawalItem {
  id: string;
  affiliateId: string;
  affiliateName: string;
  amount: number;
  fee: number;
  netAmount: number;
  pixKey: string;
  pixType: InfluencerPixType;
  status: InfluencerWithdrawalStatus;
  adminNotes?: string;
  txId?: string;
  requestedAt: string;
  processedAt?: string;
}

export interface InfluencerNotificationItem {
  id: string;
  title: string;
  message: string;
  type: 'comissao' | 'saque_solicitado' | 'saque_pago' | 'saque_recusado' | 'meta_atingida' | 'sistema';
  read: boolean;
  createdAt: string;
}

export type InfluencerNotification = InfluencerNotificationItem;
export type InfluencerReferredDeposit = InfluencerDepositItem;

export type InfluencerPeriodFilter = 'hoje' | 'ontem' | '7dias' | '30dias' | 'este_mes' | 'customizado';

export interface InfluencerDashboardData {
  profile: InfluencerProfile;
  metrics: {
    availableBalance: number;
    pendingCommission: number;
    totalCommissionGenerated: number;
    totalCommissionPaid: number;
    totalReferredUsers: number;
    totalDepositingUsers: number;
    totalDepositedAmount: number;
    totalClicks: number;
    conversionRate: number; // Cliques -> Cadastros (%)
    depositorConversionRate: number; // Cadastros -> Depositantes (%)
    minWithdrawalAmount: number;
  };
  chartData: {
    date: string;
    registers: number;
    depositors: number;
    depositsVolume: number;
    commissionGenerated: number;
  }[];
  recentCommissions: InfluencerCommissionItem[];
  recentUsers: InfluencerReferredUser[];
}
