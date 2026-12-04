/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { db, logAudit, runAtomicTransaction } from './db.ts';
import { validateServerEuropeanIban } from './iban.ts';

export class BankingError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 400, code = 'BANKING_ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export interface ProviderStatusInfo {
  paymentProvider: 'internal_ledger';
  demoMode: boolean;
}

export function getProviderStatus(): ProviderStatusInfo {
  return {
    paymentProvider: 'internal_ledger',
    demoMode: true
  };
}

export interface AccountRow {
  id: string;
  account_number: string;
  holder_name: string;
  iban: string;
  bic: string;
  currency: string;
  available_balance_cents: number;
  reserved_balance_cents: number;
  updated_at: string;
}

export function getAccountRow(accountId = 'acc-main'): AccountRow {
  const row = db
    .prepare('SELECT * FROM accounts WHERE id = ?')
    .get(accountId) as unknown as AccountRow | undefined;
  if (!row) {
    throw new BankingError('Compte bancaire introuvable.', 404, 'ACCOUNT_NOT_FOUND');
  }
  return row;
}

export interface TransactionRow {
  id: string;
  account_id: string;
  reference: string;
  idempotency_key: string | null;
  direction: string;
  type: string;
  sender_name: string;
  beneficiary_name: string;
  recipient_email: string | null;
  recipient_iban: string | null;
  bank_name: string | null;
  country_code: string | null;
  country_name: string | null;
  amount_cents: number;
  signed_amount_cents: number;
  fee_cents: number;
  currency: string;
  category: string;
  payment_method: string;
  status: string;
  suspension_reason: string | null;
  review_outcome: string;
  review_deadline: string | null;
  provider: string;
  provider_transfer_id: string | null;
  provider_status: string | null;
  notes: string | null;
  location: string | null;
  date: string;
  time: string;
  created_at: string;
  updated_at: string;
}

export interface BeneficiaryPhoneInput {
  id: string;
  countryCode: string;
  dialCode: string;
  number: string;
  fullNumber: string;
}

export interface CreateBeneficiaryInput {
  name: string;
  countryCode?: string;
  countryName?: string;
  countryFlag?: string;
  ibanCountryCode?: string;
  iban: string;
  bank: string;
  email?: string;
  phone?: string;
  phones?: BeneficiaryPhoneInput[];
}

export function validateEmailAddress(email?: string | null): string | null {
  const cleaned = (email || '').trim();
  if (!cleaned) return null;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(cleaned)) {
    throw new BankingError(
      'L\'adresse e-mail du destinataire est invalide.',
      400,
      'INVALID_EMAIL'
    );
  }
  return cleaned;
}

export function createBeneficiaryRecord(
  input: CreateBeneficiaryInput,
  actor = 'client',
  ipAddress?: string
) {
  const name = (input.name || '').trim();
  const bank = (input.bank || '').trim();
  if (!name || !bank || !input.iban?.trim()) {
    throw new BankingError(
      'Le nom, l\'IBAN et l\'établissement bancaire sont obligatoires.',
      400,
      'MISSING_FIELDS'
    );
  }

  const expectedCode = (input.ibanCountryCode || input.countryCode || '').trim() || undefined;
  const ibanCheck = validateServerEuropeanIban(input.iban, expectedCode);
  if (!ibanCheck.isValid || !ibanCheck.country) {
    throw new BankingError(
      ibanCheck.error || 'IBAN européen invalide.',
      400,
      'INVALID_IBAN'
    );
  }

  const email = validateEmailAddress(input.email);
  const phones = Array.isArray(input.phones) ? input.phones : [];
  const primaryPhone = input.phone?.trim() || phones[0]?.fullNumber || null;

  const nowIso = new Date().toISOString();
  const id = `ben-added-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  runAtomicTransaction(() => {
    db.prepare(
      `INSERT INTO beneficiaries (
        id, account_id, name, country_code, country_name, country_flag,
        iban_country_code, iban, bank, email, phone, phones_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      'acc-main',
      name,
      ibanCheck.country!.ibanCode,
      input.countryName || ibanCheck.country!.name,
      input.countryFlag || ibanCheck.country!.flag,
      ibanCheck.country!.ibanCode,
      ibanCheck.formattedIban,
      bank,
      email,
      primaryPhone,
      JSON.stringify(phones),
      nowIso,
      nowIso
    );

    const today = nowIso.slice(0, 10);
    const time = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    db.prepare(
      `INSERT INTO notifications (id, account_id, title, message, date, time, read, type, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, 'beneficiary', ?)`
    ).run(
      `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      'acc-main',
      'Bénéficiaire enregistré',
      `${name} (${ibanCheck.country!.flag} ${ibanCheck.country!.name} · ${bank}) a été enregistré dans la base.`,
      today,
      time,
      nowIso
    );

    logAudit(
      actor,
      'BENEFICIARY_CREATED',
      'beneficiary',
      id,
      { name, iban: ibanCheck.formattedIban, bank, email },
      ipAddress
    );
  });

  return db.prepare('SELECT * FROM beneficiaries WHERE id = ?').get(id);
}

export function updateBeneficiaryRecord(
  id: string,
  input: CreateBeneficiaryInput,
  actor = 'client',
  ipAddress?: string
) {
  const existing = db.prepare('SELECT * FROM beneficiaries WHERE id = ?').get(id) as
    | { id: string; iban: string; iban_country_code: string | null; country_code: string | null }
    | undefined;
  if (!existing) {
    throw new BankingError('Bénéficiaire introuvable.', 404, 'BENEFICIARY_NOT_FOUND');
  }

  const name = (input.name || '').trim();
  const bank = (input.bank || '').trim();
  if (!name || !bank || !input.iban?.trim()) {
    throw new BankingError(
      'Le nom, l\'IBAN et l\'établissement bancaire sont obligatoires.',
      400,
      'MISSING_FIELDS'
    );
  }

  const expectedCode = (input.ibanCountryCode || input.countryCode || '').trim() || undefined;
  const cleanCurrent = input.iban.replace(/\s+/g, '').toUpperCase();
  const cleanOriginal = existing.iban.replace(/\s+/g, '').toUpperCase();
  const originalCountry = existing.iban_country_code || existing.country_code || 'FR';
  const isUneditedLegacySeed =
    id.startsWith('ben-') &&
    !id.startsWith('ben-added-') &&
    cleanCurrent === cleanOriginal &&
    (expectedCode || originalCountry) === originalCountry;

  const ibanCheck = validateServerEuropeanIban(input.iban, expectedCode);
  if (!isUneditedLegacySeed && (!ibanCheck.isValid || !ibanCheck.country)) {
    throw new BankingError(
      ibanCheck.error || 'IBAN européen invalide.',
      400,
      'INVALID_IBAN'
    );
  }

  const email = validateEmailAddress(input.email);
  const phones = Array.isArray(input.phones) ? input.phones : [];
  const primaryPhone = input.phone?.trim() || phones[0]?.fullNumber || null;
  const nowIso = new Date().toISOString();

  runAtomicTransaction(() => {
    db.prepare(
      `UPDATE beneficiaries
       SET name = ?, country_code = ?, country_name = ?, country_flag = ?,
           iban_country_code = ?, iban = ?, bank = ?, email = ?, phone = ?,
           phones_json = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      name,
      ibanCheck.country?.ibanCode || expectedCode || originalCountry,
      input.countryName || ibanCheck.country?.name || 'France',
      input.countryFlag || ibanCheck.country?.flag || '🇫🇷',
      ibanCheck.country?.ibanCode || expectedCode || originalCountry,
      ibanCheck.isValid ? ibanCheck.formattedIban : ibanCheck.formattedIban,
      bank,
      email,
      primaryPhone,
      JSON.stringify(phones),
      nowIso,
      id
    );

    logAudit(
      actor,
      'BENEFICIARY_UPDATED',
      'beneficiary',
      id,
      { name, bank, email },
      ipAddress
    );
  });

  return db.prepare('SELECT * FROM beneficiaries WHERE id = ?').get(id);
}

export interface ExecuteTransferInput {
  beneficiaryId?: string;
  beneficiaryName: string;
  iban: string;
  countryCode?: string;
  bankName?: string;
  recipientEmail?: string;
  amount: number;
  reason: string;
  executionDate?: string;
  idempotencyKey?: string;
  holdForComplianceReview?: boolean;
  suspensionReason?: string;
  executeViaProvider?: boolean;
  providerConnectedAccountId?: string;
}

export interface TransferResult {
  transaction: TransactionRow;
  account: AccountRow;
  deduplicated: boolean;
}

function generateReference(prefix = 'VIR'): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rnd = Math.floor(100000 + Math.random() * 900000);
  return `${prefix}-${ts}-${rnd}`;
}

export async function executeTransfer(
  input: ExecuteTransferInput,
  actor = 'client',
  ipAddress?: string
): Promise<TransferResult> {
  const idempotencyKey = input.idempotencyKey?.trim() || null;
  if (idempotencyKey) {
    const existing = db
      .prepare('SELECT * FROM transactions WHERE idempotency_key = ?')
      .get(idempotencyKey) as unknown as TransactionRow | undefined;
    if (existing) {
      return {
        transaction: existing,
        account: getAccountRow(existing.account_id),
        deduplicated: true
      };
    }
  }

  const beneficiaryName = (input.beneficiaryName || '').trim();
  const reason = (input.reason || '').trim();
  const amountNum = Number(input.amount);

  if (!beneficiaryName || !reason) {
    throw new BankingError(
      'Le nom du bénéficiaire et le motif du virement sont obligatoires.',
      400,
      'MISSING_FIELDS'
    );
  }

  if (!Number.isFinite(amountNum) || amountNum <= 0) {
    throw new BankingError(
      'Le montant du virement doit être strictement supérieur à 0 €.',
      400,
      'INVALID_AMOUNT'
    );
  }

  const amountCents = Math.round(amountNum * 100);
  if (amountCents <= 0) {
    throw new BankingError('Montant invalide en centimes.', 400, 'INVALID_AMOUNT');
  }

  const ibanCheck = validateServerEuropeanIban(
    input.iban || '',
    input.countryCode?.trim() || undefined
  );
  if (!ibanCheck.isValid || !ibanCheck.country) {
    throw new BankingError(
      ibanCheck.error || 'IBAN européen invalide.',
      400,
      'INVALID_IBAN'
    );
  }

  let recipientEmail = validateEmailAddress(input.recipientEmail);
  if (!recipientEmail && input.beneficiaryId) {
    const benRow = db
      .prepare('SELECT email FROM beneficiaries WHERE id = ?')
      .get(input.beneficiaryId) as { email: string | null } | undefined;
    if (benRow?.email) {
      recipientEmail = benRow.email;
    }
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const executionDate = input.executionDate?.trim() || todayIso;
  const now = new Date();
  const nowIso = now.toISOString();
  const timeStr = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const txId = `tx-vir-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const reference = generateReference('VIR');

  const isScheduledFuture = executionDate > todayIso;
  const holdForReview = Boolean(input.holdForComplianceReview);
  const suspensionReason = holdForReview
    ? input.suspensionReason?.trim() ||
      'Contrôle de conformité réglementaire requis avant libération des fonds (examen 24 à 72 heures).'
    : null;
  const reviewDeadline = holdForReview
    ? new Date(now.getTime() + 72 * 60 * 60 * 1000).toISOString().slice(0, 10)
    : null;

  const initialStatus = holdForReview
    ? 'suspendu'
    : isScheduledFuture
      ? 'programmé'
      : 'validé';

  const shouldReserve = holdForReview || isScheduledFuture;

  // Step 1: Atomic Debit & Ledger Recording inside SQLite IMMEDIATE transaction
  const createdState = runAtomicTransaction(() => {
    const account = getAccountRow('acc-main');
    if (account.available_balance_cents < amountCents) {
      throw new BankingError(
        `Solde disponible insuffisant (${(account.available_balance_cents / 100).toLocaleString('fr-FR', { style: 'currency', currency: account.currency })}).`,
        409,
        'INSUFFICIENT_FUNDS'
      );
    }

    const newAvailable = account.available_balance_cents - amountCents;
    const newReserved = shouldReserve
      ? account.reserved_balance_cents + amountCents
      : account.reserved_balance_cents;

    db.prepare(
      `UPDATE accounts
       SET available_balance_cents = ?, reserved_balance_cents = ?, updated_at = ?
       WHERE id = ?`
    ).run(newAvailable, newReserved, nowIso, account.id);

    db.prepare(
      `INSERT INTO transactions (
        id, account_id, reference, idempotency_key, direction, type, sender_name,
        beneficiary_name, recipient_email, recipient_iban, bank_name, country_code,
        country_name, amount_cents, signed_amount_cents, fee_cents, currency, category,
        payment_method, status, suspension_reason, review_outcome, review_deadline,
        provider, provider_transfer_id, provider_status, notes, location, date, time,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, 'debit', 'transfer', ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 'Virement', 'Virement', ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      txId,
      account.id,
      reference,
      idempotencyKey,
      account.holder_name,
      beneficiaryName,
      recipientEmail,
      ibanCheck.formattedIban,
      input.bankName?.trim() || 'Établissement européen',
      ibanCheck.country!.ibanCode,
      ibanCheck.country!.name,
      amountCents,
      -amountCents,
      account.currency,
      initialStatus,
      suspensionReason,
      holdForReview ? 'pending' : 'none',
      reviewDeadline,
      'internal_ledger',
      holdForReview
        ? 'compliance_hold'
        : isScheduledFuture
          ? 'scheduled_reserve'
          : 'ledger_settled',
      reason,
      `${ibanCheck.country!.name} (${ibanCheck.country!.ibanCode})`,
      executionDate,
      timeStr,
      nowIso,
      nowIso
    );

    const ledgerType = shouldReserve ? 'RESERVE_DEBIT' : 'DEBIT_TRANSFER';
    const ledgerDesc = holdForReview
      ? `Réserve de fonds suite à suspension temporaire (${reference}) vers ${beneficiaryName}`
      : isScheduledFuture
        ? `Réserve pour virement programmé (${reference}) le ${executionDate} vers ${beneficiaryName}`
        : `Débit virement ${reference} vers ${beneficiaryName} (${ibanCheck.formattedIban})`;

    db.prepare(
      `INSERT INTO ledger_entries (id, transaction_id, account_id, entry_type, amount_cents, reserved_delta_cents, balance_after_cents, description, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      `led-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      txId,
      account.id,
      ledgerType,
      -amountCents,
      shouldReserve ? amountCents : 0,
      newAvailable,
      ledgerDesc,
      nowIso
    );

    const notifTitle = holdForReview
      ? 'Virement suspendu pour contrôle'
      : isScheduledFuture
        ? 'Virement programmé (démonstration)'
        : 'Virement enregistré (démonstration)';
    const notifMessage = holdForReview
      ? `Votre virement ${reference} de ${(amountCents / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })} vers ${beneficiaryName} est temporairement suspendu pour vérification (24-72h).`
      : `Votre virement ${reference} de ${(amountCents / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })} vers ${beneficiaryName} a bien été débité.`;

    db.prepare(
      `INSERT INTO notifications (id, account_id, title, message, date, time, read, type, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, 'transfer', ?)`
    ).run(
      `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      account.id,
      notifTitle,
      notifMessage,
      todayIso,
      timeStr,
      nowIso
    );

    logAudit(
      actor,
      holdForReview ? 'TRANSFER_SUSPENDED_ON_INIT' : 'TRANSFER_CREATED',
      'transaction',
      txId,
      {
        reference,
        amountCents,
        beneficiaryName,
        recipientEmail,
        iban: ibanCheck.formattedIban,
        status: initialStatus,
        provider: 'internal_ledger'
      },
      ipAddress
    );

    return {
      tx: db.prepare('SELECT * FROM transactions WHERE id = ?').get(txId) as unknown as TransactionRow,
      account: getAccountRow(account.id)
    };
  });

  return {
    transaction: createdState.tx,
    account: createdState.account,
    deduplicated: false
  };
}

export interface RecordTransactionInput {
  name: string;
  direction: 'credit' | 'debit';
  amount: number;
  category: string;
  paymentMethod?: string;
  notes?: string;
  location?: string;
  recipientEmail?: string;
  recipientIban?: string;
  idempotencyKey?: string;
}

export function recordAccountTransaction(
  input: RecordTransactionInput,
  actor = 'client',
  ipAddress?: string
) {
  const idempotencyKey = input.idempotencyKey?.trim() || null;
  if (idempotencyKey) {
    const existing = db
      .prepare('SELECT * FROM transactions WHERE idempotency_key = ?')
      .get(idempotencyKey) as unknown as TransactionRow | undefined;
    if (existing) {
      return {
        transaction: existing,
        account: getAccountRow(existing.account_id),
        deduplicated: true
      };
    }
  }

  const name = (input.name || '').trim();
  const amountNum = Number(input.amount);
  if (!name || !Number.isFinite(amountNum) || amountNum <= 0) {
    throw new BankingError('Nom et montant positif requis.', 400, 'INVALID_TRANSACTION');
  }

  const amountCents = Math.round(amountNum * 100);
  const isCredit = input.direction === 'credit';
  const signedCents = isCredit ? amountCents : -amountCents;
  const now = new Date();
  const nowIso = now.toISOString();
  const dateStr = nowIso.slice(0, 10);
  const timeStr = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const txId = `tx-op-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const reference = generateReference(isCredit ? 'CR' : 'DB');

  const result = runAtomicTransaction(() => {
    const acc = getAccountRow('acc-main');
    if (!isCredit && acc.available_balance_cents < amountCents) {
      throw new BankingError('Solde disponible insuffisant.', 409, 'INSUFFICIENT_FUNDS');
    }

    const newAvailable = acc.available_balance_cents + signedCents;
    db.prepare(
      `UPDATE accounts SET available_balance_cents = ?, updated_at = ? WHERE id = ?`
    ).run(newAvailable, nowIso, acc.id);

    db.prepare(
      `INSERT INTO transactions (
        id, account_id, reference, idempotency_key, direction, type, sender_name,
        beneficiary_name, recipient_email, recipient_iban, bank_name, country_code,
        country_name, amount_cents, signed_amount_cents, fee_cents, currency, category,
        payment_method, status, suspension_reason, review_outcome, review_deadline,
        provider, provider_transfer_id, provider_status, notes, location, date, time,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 'FR', 'France', ?, ?, 0, ?, ?, ?, 'validé', NULL, 'none', NULL, 'internal_ledger', NULL, 'ledger_settled', ?, ?, ?, ?, ?, ?)`
    ).run(
      txId,
      acc.id,
      reference,
      idempotencyKey,
      input.direction,
      isCredit ? 'credit' : 'debit',
      isCredit ? name : acc.holder_name,
      isCredit ? acc.holder_name : name,
      validateEmailAddress(input.recipientEmail),
      input.recipientIban?.trim() || null,
      amountCents,
      signedCents,
      acc.currency,
      input.category?.trim() || (isCredit ? 'Virement' : 'Paiement'),
      input.paymentMethod?.trim() || (isCredit ? 'Virement' : 'Carte Bancaire'),
      input.notes?.trim() || null,
      input.location?.trim() || 'Paris, France',
      dateStr,
      timeStr,
      nowIso,
      nowIso
    );

    db.prepare(
      `INSERT INTO ledger_entries (id, transaction_id, account_id, entry_type, amount_cents, reserved_delta_cents, balance_after_cents, description, created_at)
       VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)`
    ).run(
      `led-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      txId,
      acc.id,
      isCredit ? 'CREDIT_AVAILABLE' : 'DEBIT_TRANSACTION',
      signedCents,
      newAvailable,
      `${isCredit ? 'Crédit' : 'Débit'} ${reference} — ${name}`,
      nowIso
    );

    logAudit(
      actor,
      isCredit ? 'ACCOUNT_CREDITED' : 'TRANSACTION_RECORDED',
      'transaction',
      txId,
      { reference, amountCents, direction: input.direction, name },
      ipAddress
    );

    return {
      transaction: db.prepare('SELECT * FROM transactions WHERE id = ?').get(txId) as unknown as TransactionRow,
      account: getAccountRow(acc.id),
      deduplicated: false
    };
  });

  return result;
}

export async function suspendTransfer(
  transactionId: string,
  reason: string,
  actor = 'admin',
  ipAddress?: string
) {
  const cleanReason = (reason || '').trim();
  if (!cleanReason) {
    throw new BankingError(
      'Un motif réel de suspension est obligatoire.',
      400,
      'MISSING_REASON'
    );
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const reviewDeadline = new Date(now.getTime() + 72 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const updated = runAtomicTransaction(() => {
    const tx = db
      .prepare('SELECT * FROM transactions WHERE id = ?')
      .get(transactionId) as unknown as TransactionRow | undefined;
    if (!tx) {
      throw new BankingError('Transaction introuvable.', 404, 'TX_NOT_FOUND');
    }
    if (tx.direction !== 'debit') {
      throw new BankingError('Seuls les transferts sortants peuvent être suspendus.', 400, 'INVALID_TX_TYPE');
    }
    if (tx.status === 'suspendu') {
      throw new BankingError('Ce transfert est déjà suspendu.', 409, 'ALREADY_SUSPENDED');
    }
    if (tx.status === 'bloqué' || tx.status === 'échoué') {
      throw new BankingError('Impossible de suspendre un transfert clôturé.', 409, 'INVALID_STATE');
    }

    const acc = getAccountRow(tx.account_id);
    // Ensure amount is represented in reserved_balance_cents while under review
    const alreadyReserved =
      tx.status === 'en_cours' || tx.status === 'programmé';
    const nextReserved = alreadyReserved
      ? acc.reserved_balance_cents
      : acc.reserved_balance_cents + tx.amount_cents;

    if (!alreadyReserved) {
      db.prepare(
        `UPDATE accounts SET reserved_balance_cents = ?, updated_at = ? WHERE id = ?`
      ).run(nextReserved, nowIso, acc.id);
    }

    db.prepare(
      `UPDATE transactions
       SET status = 'suspendu', suspension_reason = ?, review_outcome = 'pending',
           review_deadline = ?, provider_status = 'compliance_hold', updated_at = ?
       WHERE id = ?`
    ).run(cleanReason, reviewDeadline, nowIso, tx.id);

    db.prepare(
      `INSERT INTO notifications (id, account_id, title, message, date, time, read, type, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, 'security', ?)`
    ).run(
      `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      acc.id,
      'Transfert temporairement suspendu',
      `Le transfert ${tx.reference} vers ${tx.beneficiary_name} a été placé en vérification (${cleanReason}).`,
      nowIso.slice(0, 10),
      now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
      nowIso
    );

    logAudit(
      actor,
      'TRANSFER_SUSPENDED',
      'transaction',
      tx.id,
      { reference: tx.reference, reason: cleanReason, reviewDeadline },
      ipAddress
    );

    return db.prepare('SELECT * FROM transactions WHERE id = ?').get(tx.id) as unknown as TransactionRow;
  });

  return {
    transaction: updated,
    account: getAccountRow(updated.account_id)
  };
}

export async function resolveSuspendedTransfer(
  transactionId: string,
  outcome: 'verified_released' | 'extended' | 'blocked_confirmed',
  realReason: string,
  extendedHours = 48,
  actor = 'admin',
  ipAddress?: string
) {
  const cleanReason = (realReason || '').trim();
  if (!cleanReason) {
    throw new BankingError(
      'Un motif réel documenté est obligatoire pour enregistrer la décision.',
      400,
      'MISSING_REASON'
    );
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const nextDeadline =
    outcome === 'extended'
      ? new Date(now.getTime() + Math.max(12, extendedHours) * 60 * 60 * 1000)
          .toISOString()
          .slice(0, 10)
      : null;

  const updated = runAtomicTransaction(() => {
    const tx = db
      .prepare('SELECT * FROM transactions WHERE id = ?')
      .get(transactionId) as unknown as TransactionRow | undefined;
    if (!tx) {
      throw new BankingError('Transaction introuvable.', 404, 'TX_NOT_FOUND');
    }
    if (tx.status !== 'suspendu' && tx.status !== 'en_cours') {
      throw new BankingError(
        'Cette transaction n\'est pas en attente de vérification.',
        409,
        'INVALID_REVIEW_STATE'
      );
    }

    const acc = getAccountRow(tx.account_id);

    if (outcome === 'verified_released') {
      const nextReserved = Math.max(0, acc.reserved_balance_cents - tx.amount_cents);
      db.prepare(
        `UPDATE accounts SET reserved_balance_cents = ?, updated_at = ? WHERE id = ?`
      ).run(nextReserved, nowIso, acc.id);

      db.prepare(
        `UPDATE transactions
         SET status = 'validé', review_outcome = 'verified_released',
             suspension_reason = ?, provider_status = 'ledger_settled', updated_at = ?
         WHERE id = ?`
      ).run(cleanReason, nowIso, tx.id);

      db.prepare(
        `INSERT INTO ledger_entries (id, transaction_id, account_id, entry_type, amount_cents, reserved_delta_cents, balance_after_cents, description, created_at)
         VALUES (?, ?, ?, 'SETTLE_RESERVED', 0, ?, ?, ?, ?)`
      ).run(
        `led-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        tx.id,
        acc.id,
        -tx.amount_cents,
        acc.available_balance_cents,
        `Validation après contrôle (${tx.reference}) : ${cleanReason}`,
        nowIso
      );
    } else if (outcome === 'extended') {
      db.prepare(
        `UPDATE transactions
         SET status = 'en_cours', review_outcome = 'extended',
             suspension_reason = ?, review_deadline = ?, provider_status = 'compliance_extended', updated_at = ?
         WHERE id = ?`
      ).run(cleanReason, nextDeadline, nowIso, tx.id);
    } else {
      // blocked_confirmed -> refund reserved amount to available_balance_cents atomically
      const restoredAvailable = acc.available_balance_cents + tx.amount_cents;
      const nextReserved = Math.max(0, acc.reserved_balance_cents - tx.amount_cents);

      db.prepare(
        `UPDATE accounts SET available_balance_cents = ?, reserved_balance_cents = ?, updated_at = ? WHERE id = ?`
      ).run(restoredAvailable, nextReserved, nowIso, acc.id);

      db.prepare(
        `UPDATE transactions
         SET status = 'bloqué', review_outcome = 'blocked_confirmed',
             suspension_reason = ?, provider_status = 'compliance_blocked_refunded', updated_at = ?
         WHERE id = ?`
      ).run(cleanReason, nowIso, tx.id);

      db.prepare(
        `INSERT INTO ledger_entries (id, transaction_id, account_id, entry_type, amount_cents, reserved_delta_cents, balance_after_cents, description, created_at)
         VALUES (?, ?, ?, 'REFUND_CREDIT', ?, ?, ?, ?, ?)`
      ).run(
        `led-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        tx.id,
        acc.id,
        tx.amount_cents,
        -tx.amount_cents,
        restoredAvailable,
        `Restitution des fonds suite à blocage confirmé (${tx.reference}) : ${cleanReason}`,
        nowIso
      );
    }

    const notifTitle =
      outcome === 'verified_released'
        ? 'Transfert validé après contrôle'
        : outcome === 'extended'
          ? 'Vérification prolongée'
          : 'Transfert bloqué et remboursé';

    db.prepare(
      `INSERT INTO notifications (id, account_id, title, message, date, time, read, type, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, 'transfer', ?)`
    ).run(
      `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      acc.id,
      notifTitle,
      `Dossier ${tx.reference} : ${cleanReason}`,
      nowIso.slice(0, 10),
      now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
      nowIso
    );

    logAudit(
      actor,
      `TRANSFER_REVIEW_${outcome.toUpperCase()}`,
      'transaction',
      tx.id,
      { reference: tx.reference, outcome, reason: cleanReason, nextDeadline },
      ipAddress
    );

    return db.prepare('SELECT * FROM transactions WHERE id = ?').get(tx.id) as unknown as TransactionRow;
  });

  return {
    transaction: updated,
    account: getAccountRow(updated.account_id)
  };
}
