/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type TransactionStatus =
  | 'validé'
  | 'en_attente'
  | 'échoué'
  | 'en_cours'
  | 'suspendu'
  | 'bloqué'
  | 'programmé';

export interface Transaction {
  id: string;
  name: string;
  senderName?: string;
  beneficiaryName?: string;
  recipientEmail?: string;
  recipientIban?: string;
  bankName?: string;
  countryCode?: string;
  countryName?: string;
  direction?: 'credit' | 'debit';
  date: string;
  time: string;
  amount: number; // positive for credit, negative for debit
  feeAmount?: number;
  currency?: string;
  category: string;
  status: TransactionStatus;
  suspensionReason?: string;
  reviewOutcome?: string;
  reviewDeadline?: string;
  provider?: string;
  providerTransferId?: string;
  providerStatus?: string;
  paymentMethod: string;
  reference: string;
  notes?: string;
  location?: string;
  createdAt?: string;
}

export interface BeneficiaryPhone {
  id: string;
  countryCode: string;
  dialCode: string;
  number: string;
  fullNumber: string;
}

export interface Beneficiary {
  id: string;
  name: string;
  countryCode?: string;
  countryName?: string;
  countryFlag?: string;
  ibanCountryCode?: string;
  iban: string;
  bank: string;
  email?: string;
  phone?: string;
  phones?: BeneficiaryPhone[];
}

export interface Transfer {
  id: string;
  reference?: string;
  beneficiaryName: string;
  recipientEmail?: string;
  iban: string;
  amount: number;
  feeAmount?: number;
  currency?: string;
  reason: string;
  date: string;
  time?: string;
  status: 'Envoyé' | 'Reçu' | 'Programmé' | 'Suspendu' | 'Bloqué' | 'En cours' | 'Échoué';
  suspensionReason?: string;
  reviewOutcome?: string;
  provider?: string;
}

export interface Card {
  id: string;
  type: 'Physique' | 'Virtuelle';
  number: string;
  expiry: string;
  cvv: string;
  holder: string;
  isActive: boolean;
  contactless: boolean;
  intlPayments: boolean;
  monthlyLimit: number;
  currentSpend: number;
  pin: string;
  colorTheme: 'classic' | 'midnight' | 'gold' | 'emerald';
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  date: string;
  time: string;
  read: boolean;
  type: 'salary' | 'payment' | 'security' | 'transfer' | 'beneficiary';
}

export interface AccountSummary {
  id: string;
  accountNumber: string;
  holderName: string;
  iban: string;
  bic: string;
  currency: string;
  availableBalance: number;
  reservedBalance: number;
  updatedAt?: string;
}

export interface ProviderStatus {
  paymentProvider: 'stripe' | 'internal_ledger';
  stripeConfigured: boolean;
  webhookConfigured: boolean;
  emailConfigured: boolean;
  emailProvider: 'resend' | 'smtp' | 'none';
  adminContactEmail: string;
}

export interface LedgerEntryRecord {
  id: string;
  transaction_id: string;
  account_id: string;
  entry_type: string;
  amount_cents: number;
  reserved_delta_cents: number;
  balance_after_cents: number;
  description: string;
  created_at: string;
}

export interface FeeRecord {
  id: string;
  transaction_id: string;
  amount_cents: number;
  currency: string;
  nature: string;
  justification: string;
  provider: string;
  reference: string;
  created_at: string;
}

export interface EmailLogRecord {
  id: string;
  transaction_id: string | null;
  notification_kind: string;
  recipient_email: string;
  recipient_role: string;
  subject: string;
  body: string;
  provider: string;
  provider_message_id: string | null;
  delivery_status: string;
  error_message: string | null;
  sent_at: string;
}

export interface AuditLogRecord {
  id: string;
  actor: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details_json: string | null;
  ip_address: string | null;
  created_at: string;
}

export interface AdminOverviewData {
  account: AccountSummary;
  transactions: Transaction[];
  ledgerEntries: LedgerEntryRecord[];
  beneficiaries: Beneficiary[];
  fees: FeeRecord[];
  emailLogs: EmailLogRecord[];
  auditLogs: AuditLogRecord[];
  providerEvents: Array<{
    id: string;
    provider: string;
    event_id: string;
    event_type: string;
    processed: number;
    received_at: string;
  }>;
  providerStatus: ProviderStatus;
}
