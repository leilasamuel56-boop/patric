/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
  AccountSummary,
  AdminOverviewData,
  AppNotification,
  Beneficiary,
  Card,
  EmailLogRecord,
  ProviderStatus,
  Transaction,
  Transfer
} from '../types';

export interface BootstrapPayload {
  account: AccountSummary;
  transactions: Transaction[];
  transfers: Transfer[];
  beneficiaries: Beneficiary[];
  cards: Card[];
  notifications: AppNotification[];
  providerStatus: ProviderStatus;
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {})
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(path, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      typeof data?.error === 'string'
        ? data.error
        : `Erreur serveur (${response.status})`;
    throw new Error(message);
  }
  return data as T;
}

// Client Authentication
export function loginClient(pin: string) {
  return apiRequest<{ token: string; bootstrap: BootstrapPayload }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ pin })
  });
}

export function loginBiometric() {
  return apiRequest<{ token: string; bootstrap: BootstrapPayload }>('/api/auth/biometric', {
    method: 'POST',
    body: JSON.stringify({})
  });
}

export function changeClientPassword(
  token: string,
  oldPassword: string,
  newPassword: string
) {
  return apiRequest<{ ok: boolean }>(
    '/api/auth/change-password',
    {
      method: 'POST',
      body: JSON.stringify({ oldPassword, newPassword })
    },
    token
  );
}

// Client Banking Endpoints
export function fetchBootstrap(token: string) {
  return apiRequest<BootstrapPayload>('/api/bootstrap', { method: 'GET' }, token);
}

export function createBeneficiaryApi(token: string, ben: Omit<Beneficiary, 'id'>) {
  return apiRequest<{ beneficiary: Beneficiary }>(
    '/api/beneficiaries',
    {
      method: 'POST',
      body: JSON.stringify(ben)
    },
    token
  );
}

export function updateBeneficiaryApi(token: string, ben: Beneficiary) {
  return apiRequest<{ beneficiary: Beneficiary }>(
    `/api/beneficiaries/${encodeURIComponent(ben.id)}`,
    {
      method: 'PUT',
      body: JSON.stringify(ben)
    },
    token
  );
}

export interface ExecuteTransferRequest {
  beneficiaryId?: string;
  beneficiaryName: string;
  iban: string;
  countryCode?: string;
  bankName?: string;
  recipientEmail?: string;
  amount: number;
  reason: string;
  executionDate: string;
  idempotencyKey: string;
  holdForComplianceReview?: boolean;
  suspensionReason?: string;
}

export function executeTransferApi(token: string, payload: ExecuteTransferRequest) {
  return apiRequest<{
    transaction: Transaction;
    transfer: Transfer;
    account: { availableBalance: number; reservedBalance: number };
    deduplicated: boolean;
    emailLogs: EmailLogRecord[];
  }>(
    '/api/transfers',
    {
      method: 'POST',
      body: JSON.stringify(payload)
    },
    token
  );
}

export function updateCardApi(token: string, cardId: string, patch: Partial<Card>) {
  return apiRequest<{ card: Card }>(
    `/api/cards/${encodeURIComponent(cardId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(patch)
    },
    token
  );
}

export function createCardApi(token: string, card: Card) {
  return apiRequest<{ card: Card }>(
    '/api/cards',
    {
      method: 'POST',
      body: JSON.stringify(card)
    },
    token
  );
}

export function markNotificationReadApi(token: string, notifId: string) {
  return apiRequest<{ ok: boolean }>(
    `/api/notifications/${encodeURIComponent(notifId)}/read`,
    { method: 'PATCH' },
    token
  );
}

export function markAllNotificationsReadApi(token: string) {
  return apiRequest<{ ok: boolean }>(
    '/api/notifications/read-all',
    { method: 'POST' },
    token
  );
}

// Admin Authentication & Operations
export function getAdminAuthStatus() {
  return apiRequest<{ initialized: boolean; envConfigured: boolean }>(
    '/api/admin/auth-status',
    { method: 'GET' }
  );
}

export function claimAdminAccount(password: string) {
  return apiRequest<{ token: string }>('/api/admin/claim', {
    method: 'POST',
    body: JSON.stringify({ password })
  });
}

export function loginAdmin(password: string) {
  return apiRequest<{ token: string }>('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ password })
  });
}

export function fetchAdminOverview(adminToken: string) {
  return apiRequest<AdminOverviewData>('/api/admin/overview', { method: 'GET' }, adminToken);
}

export function suspendTransferAdminApi(
  adminToken: string,
  txId: string,
  reason: string
) {
  return apiRequest<{
    transaction: Transaction;
    account: { availableBalance: number; reservedBalance: number };
    emailLogs: EmailLogRecord[];
  }>(
    `/api/admin/transfers/${encodeURIComponent(txId)}/suspend`,
    {
      method: 'POST',
      body: JSON.stringify({ reason })
    },
    adminToken
  );
}

export function resolveTransferReviewAdminApi(
  adminToken: string,
  txId: string,
  outcome: 'verified_released' | 'extended' | 'blocked_confirmed',
  reason: string,
  extendedHours = 48
) {
  return apiRequest<{
    transaction: Transaction;
    account: { availableBalance: number; reservedBalance: number };
    emailLogs: EmailLogRecord[];
  }>(
    `/api/admin/transfers/${encodeURIComponent(txId)}/review`,
    {
      method: 'POST',
      body: JSON.stringify({ outcome, reason, extendedHours })
    },
    adminToken
  );
}

export function reconcileCreditAdminApi(
  adminToken: string,
  payload: { senderName: string; amount: number; notes: string; idempotencyKey: string }
) {
  return apiRequest<{
    transaction: Transaction;
    account: { availableBalance: number; reservedBalance: number };
  }>(
    '/api/admin/reconcile-credit',
    {
      method: 'POST',
      body: JSON.stringify(payload)
    },
    adminToken
  );
}

export function sendAdminTestEmailApi(adminToken: string, recipientEmail: string) {
  return apiRequest<{ emailLog: EmailLogRecord }>(
    '/api/admin/test-email',
    {
      method: 'POST',
      body: JSON.stringify({ recipientEmail })
    },
    adminToken
  );
}
