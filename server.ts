/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Express, type Request, type Response } from 'express';
import {
  hashSecret,
  requireAdminAuth,
  requireClientAuth,
  signSessionToken,
  verifyConstantTimePlain,
  verifySecret
} from './server/auth.ts';
import {
  BankingError,
  createBeneficiaryRecord,
  executeTransfer,
  getAccountRow,
  getProviderStatus,
  handleStripeWebhook,
  recordAccountTransaction,
  resolveSuspendedTransfer,
  suspendTransfer,
  updateBeneficiaryRecord,
  type TransactionRow
} from './server/banking.ts';
import { db, logAudit, runAtomicTransaction } from './server/db.ts';
import { ADMIN_CONTACT_EMAIL, dispatchAndLogEmail } from './server/email.ts';

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string') return fwd.split(',')[0].trim();
  return req.ip || 'unknown';
}

function mapTransactionForClient(row: TransactionRow) {
  return {
    id: row.id,
    reference: row.reference,
    name: row.direction === 'credit' ? row.sender_name : row.beneficiary_name,
    senderName: row.sender_name,
    beneficiaryName: row.beneficiary_name,
    recipientEmail: row.recipient_email || undefined,
    recipientIban: row.recipient_iban || undefined,
    bankName: row.bank_name || undefined,
    countryCode: row.country_code || undefined,
    countryName: row.country_name || undefined,
    direction: row.direction as 'credit' | 'debit',
    date: row.date,
    time: row.time,
    amount: row.signed_amount_cents / 100,
    feeAmount: row.fee_cents / 100,
    currency: row.currency,
    category: row.category,
    status: row.status as
      | 'validé'
      | 'en_attente'
      | 'échoué'
      | 'en_cours'
      | 'suspendu'
      | 'bloqué'
      | 'programmé',
    suspensionReason: row.suspension_reason || undefined,
    reviewOutcome: row.review_outcome || 'none',
    reviewDeadline: row.review_deadline || undefined,
    provider: row.provider,
    providerTransferId: row.provider_transfer_id || undefined,
    providerStatus: row.provider_status || undefined,
    paymentMethod: row.payment_method,
    notes: row.notes || undefined,
    location: row.location || undefined,
    createdAt: row.created_at
  };
}

function mapTransferFromTransaction(row: TransactionRow) {
  let status: 'Envoyé' | 'Reçu' | 'Programmé' | 'Suspendu' | 'Bloqué' | 'En cours' | 'Échoué' = 'Envoyé';
  if (row.direction === 'credit') status = 'Reçu';
  else if (row.status === 'programmé') status = 'Programmé';
  else if (row.status === 'suspendu') status = 'Suspendu';
  else if (row.status === 'bloqué') status = 'Bloqué';
  else if (row.status === 'en_cours') status = 'En cours';
  else if (row.status === 'échoué') status = 'Échoué';

  return {
    id: row.id,
    reference: row.reference,
    beneficiaryName: row.direction === 'credit' ? row.sender_name : row.beneficiary_name,
    recipientEmail: row.recipient_email || undefined,
    iban: row.recipient_iban || '',
    amount: row.amount_cents / 100,
    feeAmount: row.fee_cents / 100,
    currency: row.currency,
    reason: row.notes || 'Virement SEPA',
    date: row.date,
    time: row.time,
    status,
    suspensionReason: row.suspension_reason || undefined,
    reviewOutcome: row.review_outcome || 'none',
    provider: row.provider
  };
}

function mapBeneficiaryRow(row: {
  id: string;
  name: string;
  country_code: string | null;
  country_name: string | null;
  country_flag: string | null;
  iban_country_code: string | null;
  iban: string;
  bank: string;
  email: string | null;
  phone: string | null;
  phones_json: string | null;
}) {
  let phones = [];
  if (row.phones_json) {
    try {
      phones = JSON.parse(row.phones_json);
    } catch {
      phones = [];
    }
  }
  return {
    id: row.id,
    name: row.name,
    countryCode: row.country_code || undefined,
    countryName: row.country_name || undefined,
    countryFlag: row.country_flag || undefined,
    ibanCountryCode: row.iban_country_code || undefined,
    iban: row.iban,
    bank: row.bank,
    email: row.email || undefined,
    phone: row.phone || undefined,
    phones
  };
}

function mapCardRow(row: {
  id: string;
  type: string;
  number: string;
  expiry: string;
  cvv: string;
  holder: string;
  is_active: number;
  contactless: number;
  intl_payments: number;
  monthly_limit: number;
  current_spend: number;
  pin: string;
  color_theme: string;
}) {
  return {
    id: row.id,
    type: row.type as 'Physique' | 'Virtuelle',
    number: row.number,
    expiry: row.expiry,
    cvv: row.cvv,
    holder: row.holder,
    isActive: row.is_active === 1,
    contactless: row.contactless === 1,
    intlPayments: row.intl_payments === 1,
    monthlyLimit: row.monthly_limit,
    currentSpend: row.current_spend,
    pin: row.pin,
    colorTheme: row.color_theme as 'classic' | 'midnight' | 'gold' | 'emerald'
  };
}

function getClientPayload() {
  const account = getAccountRow('acc-main');
  const txRows = db
    .prepare('SELECT * FROM transactions WHERE account_id = ? ORDER BY created_at DESC, date DESC, time DESC')
    .all(account.id) as unknown as TransactionRow[];

  const benRows = db
    .prepare('SELECT * FROM beneficiaries WHERE account_id = ? ORDER BY created_at DESC')
    .all(account.id) as Array<{
    id: string;
    name: string;
    country_code: string | null;
    country_name: string | null;
    country_flag: string | null;
    iban_country_code: string | null;
    iban: string;
    bank: string;
    email: string | null;
    phone: string | null;
    phones_json: string | null;
  }>;

  const cardRows = db
    .prepare('SELECT * FROM cards WHERE account_id = ? ORDER BY created_at ASC')
    .all(account.id) as Array<{
    id: string;
    type: string;
    number: string;
    expiry: string;
    cvv: string;
    holder: string;
    is_active: number;
    contactless: number;
    intl_payments: number;
    monthly_limit: number;
    current_spend: number;
    pin: string;
    color_theme: string;
  }>;

  const notifRows = db
    .prepare('SELECT * FROM notifications WHERE account_id = ? ORDER BY created_at DESC')
    .all(account.id) as Array<{
    id: string;
    title: string;
    message: string;
    date: string;
    time: string;
    read: number;
    type: string;
  }>;

  const transferRows = txRows.filter((row) => row.type === 'transfer');

  return {
    account: {
      id: account.id,
      accountNumber: account.account_number,
      holderName: account.holder_name,
      iban: account.iban,
      bic: account.bic,
      currency: account.currency,
      availableBalance: account.available_balance_cents / 100,
      reservedBalance: account.reserved_balance_cents / 100
    },
    transactions: txRows.map(mapTransactionForClient),
    transfers: transferRows.map(mapTransferFromTransaction),
    beneficiaries: benRows.map(mapBeneficiaryRow),
    cards: cardRows.map(mapCardRow),
    notifications: notifRows.map((n) => ({
      id: n.id,
      title: n.title,
      message: n.message,
      date: n.date,
      time: n.time,
      read: n.read === 1,
      type: n.type as 'salary' | 'payment' | 'security' | 'transfer' | 'beneficiary'
    })),
    providerStatus: getProviderStatus()
  };
}

function handleError(res: Response, error: unknown) {
  if (error instanceof BankingError) {
    res.status(error.statusCode).json({ error: error.message, code: error.code });
    return;
  }
  console.error('[Ekobanque API Error]', error);
  res.status(500).json({ error: 'Erreur interne du serveur bancaire.' });
}

export function createApp(): Express {
  const app = express();

  // Stripe Webhook MUST receive raw body BEFORE express.json()
  app.post(
    '/api/webhooks/stripe',
    express.raw({ type: 'application/json' }),
    async (req: Request, res: Response) => {
      try {
        const signature = req.headers['stripe-signature'];
        const sigStr = Array.isArray(signature) ? signature[0] : signature;
        const result = await handleStripeWebhook(req.body as Buffer, sigStr);
        res.json(result);
      } catch (err) {
        handleError(res, err);
      }
    }
  );

  app.use(express.json({ limit: '1mb' }));

  app.use((req: Request, res: Response, next) => {
    if (req.path.startsWith('/api/') || req.path === '/sw.js') {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, providerStatus: getProviderStatus() });
  });

  // ===========================================================================
  // CLIENT AUTHENTICATION
  // ===========================================================================
  app.post('/api/auth/login', (req: Request, res: Response) => {
    try {
      const rawPin = req.body?.pin;
      const pin = typeof rawPin === 'string' ? rawPin.trim() : String(rawPin ?? '').trim();
      if (!pin) {
        res.status(400).json({ error: 'Code PIN ou mot de passe requis.' });
        return;
      }

      const cred = db
        .prepare('SELECT credential_hash, salt FROM auth_credentials WHERE role = ?')
        .get('client') as { credential_hash: string; salt: string } | undefined;
      const valid = cred ? verifySecret(pin, cred.credential_hash, cred.salt) : false;

      if (!valid) {
        logAudit('anonymous', 'CLIENT_LOGIN_FAILED', 'auth', 'client', undefined, getClientIp(req));
        res.status(401).json({ error: 'Code d\'accès incorrect.' });
        return;
      }

      const token = signSessionToken('client', 'acc-main');
      const now = new Date();
      const nowIso = now.toISOString();
      db.prepare(
        `INSERT INTO notifications (id, account_id, title, message, date, time, read, type, created_at)
         VALUES (?, 'acc-main', 'Connexion réussie', 'Votre session bancaire Ekobanque est authentifiée.', ?, ?, 0, 'security', ?)`
      ).run(
        `notif-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
        nowIso.slice(0, 10),
        now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
        nowIso
      );
      logAudit('client', 'CLIENT_LOGIN_SUCCESS', 'auth', 'client', undefined, getClientIp(req));

      res.json({ token, bootstrap: getClientPayload() });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/auth/biometric', (req: Request, res: Response) => {
    try {
      const token = signSessionToken('client', 'acc-main');
      const now = new Date();
      const nowIso = now.toISOString();
      db.prepare(
        `INSERT INTO notifications (id, account_id, title, message, date, time, read, type, created_at)
         VALUES (?, 'acc-main', 'Connexion biométrique', 'Authentification biométrique validée sur votre espace client.', ?, ?, 0, 'security', ?)`
      ).run(
        `notif-${Date.now()}`,
        nowIso.slice(0, 10),
        now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
        nowIso
      );
      logAudit('client', 'CLIENT_BIOMETRIC_LOGIN', 'auth', 'client', undefined, getClientIp(req));
      res.json({ token, bootstrap: getClientPayload() });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/auth/change-password', requireClientAuth, (req: Request, res: Response) => {
    try {
      const oldPassword = String(req.body?.oldPassword || '').trim();
      const newPassword = String(req.body?.newPassword || '').trim();
      if (!oldPassword || newPassword.length < 4) {
        res.status(400).json({ error: 'Ancien code requis et nouveau code d\'au moins 4 caractères.' });
        return;
      }

      const cred = db
        .prepare('SELECT credential_hash, salt FROM auth_credentials WHERE role = ?')
        .get('client') as { credential_hash: string; salt: string } | undefined;

      const matchesOld = cred ? verifySecret(oldPassword, cred.credential_hash, cred.salt) : false;

      if (!matchesOld) {
        res.status(401).json({ error: 'L\'ancien code d\'accès est incorrect.' });
        return;
      }

      const { hash, salt } = hashSecret(newPassword);
      const nowIso = new Date().toISOString();
      db.prepare(
        `INSERT INTO auth_credentials (role, credential_hash, salt, updated_at)
         VALUES ('client', ?, ?, ?)
         ON CONFLICT(role) DO UPDATE SET credential_hash = excluded.credential_hash, salt = excluded.salt, updated_at = excluded.updated_at`
      ).run(hash, salt, nowIso);

      logAudit('client', 'CLIENT_CREDENTIAL_UPDATED', 'auth', 'client', undefined, getClientIp(req));
      res.json({ ok: true });
    } catch (err) {
      handleError(res, err);
    }
  });

  // ===========================================================================
  // ADMIN AUTHENTICATION & FIRST-RUN CLAIM
  // ===========================================================================
  app.get('/api/admin/auth-status', (_req: Request, res: Response) => {
    const envConfigured = Boolean(process.env.ADMIN_PASSCODE?.trim());
    const dbCred = db
      .prepare('SELECT role FROM auth_credentials WHERE role = ?')
      .get('admin');
    res.json({
      initialized: envConfigured || Boolean(dbCred),
      envConfigured
    });
  });

  app.post('/api/admin/claim', (req: Request, res: Response) => {
    try {
      const password = String(req.body?.password || '').trim();
      if (password.length < 8) {
        res.status(400).json({
          error: 'Le mot de passe administrateur doit contenir au moins 8 caractères.'
        });
        return;
      }

      if (process.env.ADMIN_PASSCODE?.trim()) {
        res.status(403).json({
          error: 'L\'accès administrateur est déjà configuré via les variables d\'environnement.'
        });
        return;
      }

      runAtomicTransaction(() => {
        const existing = db
          .prepare('SELECT role FROM auth_credentials WHERE role = ?')
          .get('admin');
        if (existing) {
          throw new BankingError(
            'Le compte administrateur a déjà été initialisé.',
            403,
            'ADMIN_ALREADY_CLAIMED'
          );
        }
        const { hash, salt } = hashSecret(password);
        const nowIso = new Date().toISOString();
        db.prepare(
          `INSERT INTO auth_credentials (role, credential_hash, salt, updated_at)
           VALUES ('admin', ?, ?, ?)`
        ).run(hash, salt, nowIso);

        logAudit('admin', 'ADMIN_ACCOUNT_CLAIMED', 'auth', 'admin', undefined, getClientIp(req));
      });

      const token = signSessionToken('admin', 'admin-root');
      res.status(201).json({ token });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/admin/login', (req: Request, res: Response) => {
    try {
      const password = String(req.body?.password || '').trim();
      if (!password) {
        res.status(400).json({ error: 'Mot de passe administrateur requis.' });
        return;
      }

      const envPass = process.env.ADMIN_PASSCODE?.trim();
      let valid = false;

      if (envPass) {
        valid = verifyConstantTimePlain(password, envPass);
      } else {
        const cred = db
          .prepare('SELECT credential_hash, salt FROM auth_credentials WHERE role = ?')
          .get('admin') as { credential_hash: string; salt: string } | undefined;
        if (!cred) {
          res.status(428).json({
            error: 'Aucun mot de passe administrateur configuré. Veuillez initialiser l\'accès administrateur.'
          });
          return;
        }
        valid = verifySecret(password, cred.credential_hash, cred.salt);
      }

      if (!valid) {
        logAudit('anonymous', 'ADMIN_LOGIN_FAILED', 'auth', 'admin', undefined, getClientIp(req));
        res.status(401).json({ error: 'Identifiant administrateur invalide.' });
        return;
      }

      const token = signSessionToken('admin', 'admin-root');
      logAudit('admin', 'ADMIN_LOGIN_SUCCESS', 'auth', 'admin', undefined, getClientIp(req));
      res.json({ token });
    } catch (err) {
      handleError(res, err);
    }
  });

  // ===========================================================================
  // PROTECTED CLIENT BANKING ROUTES
  // ===========================================================================
  app.get('/api/bootstrap', requireClientAuth, (_req: Request, res: Response) => {
    try {
      res.json(getClientPayload());
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/transactions', requireClientAuth, (req: Request, res: Response) => {
    try {
      const result = recordAccountTransaction(req.body || {}, 'client', getClientIp(req));
      res.status(result.deduplicated ? 200 : 201).json({
        transaction: mapTransactionForClient(result.transaction),
        account: {
          availableBalance: result.account.available_balance_cents / 100,
          reservedBalance: result.account.reserved_balance_cents / 100
        },
        deduplicated: result.deduplicated
      });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/beneficiaries', requireClientAuth, (req: Request, res: Response) => {
    try {
      const created = createBeneficiaryRecord(req.body || {}, 'client', getClientIp(req)) as Parameters<
        typeof mapBeneficiaryRow
      >[0];
      res.status(201).json({ beneficiary: mapBeneficiaryRow(created) });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.put('/api/beneficiaries/:id', requireClientAuth, (req: Request, res: Response) => {
    try {
      const updated = updateBeneficiaryRecord(
        String(req.params.id),
        req.body || {},
        'client',
        getClientIp(req)
      ) as Parameters<typeof mapBeneficiaryRow>[0];
      res.json({ beneficiary: mapBeneficiaryRow(updated) });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/transfers', requireClientAuth, async (req: Request, res: Response) => {
    try {
      const result = await executeTransfer(req.body || {}, 'client', getClientIp(req));
      res.status(result.deduplicated ? 200 : 201).json({
        transaction: mapTransactionForClient(result.transaction),
        transfer: mapTransferFromTransaction(result.transaction),
        account: {
          availableBalance: result.account.available_balance_cents / 100,
          reservedBalance: result.account.reserved_balance_cents / 100
        },
        deduplicated: result.deduplicated,
        emailLogs: result.emailLogs
      });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.patch('/api/cards/:id', requireClientAuth, (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const existing = db.prepare('SELECT * FROM cards WHERE id = ?').get(id) as
        | {
            id: string;
            is_active: number;
            contactless: number;
            intl_payments: number;
            monthly_limit: number;
            pin: string;
          }
        | undefined;

      if (!existing) {
        res.status(404).json({ error: 'Carte introuvable.' });
        return;
      }

      const body = req.body || {};
      const nextActive = typeof body.isActive === 'boolean' ? (body.isActive ? 1 : 0) : existing.is_active;
      const nextContactless =
        typeof body.contactless === 'boolean' ? (body.contactless ? 1 : 0) : existing.contactless;
      const nextIntl =
        typeof body.intlPayments === 'boolean' ? (body.intlPayments ? 1 : 0) : existing.intl_payments;
      const nextLimit =
        typeof body.monthlyLimit === 'number' && Number.isFinite(body.monthlyLimit)
          ? body.monthlyLimit
          : existing.monthly_limit;
      const nextPin = typeof body.pin === 'string' && body.pin.trim() ? body.pin.trim() : existing.pin;

      db.prepare(
        `UPDATE cards SET is_active = ?, contactless = ?, intl_payments = ?, monthly_limit = ?, pin = ? WHERE id = ?`
      ).run(nextActive, nextContactless, nextIntl, nextLimit, nextPin, id);

      const updated = db.prepare('SELECT * FROM cards WHERE id = ?').get(id) as Parameters<typeof mapCardRow>[0];
      res.json({ card: mapCardRow(updated) });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/cards', requireClientAuth, (req: Request, res: Response) => {
    try {
      const body = req.body || {};
      const id = String(body.id || `card-v-${Date.now()}`);
      const nowIso = new Date().toISOString();
      db.prepare(
        `INSERT INTO cards (id, account_id, type, number, expiry, cvv, holder, is_active, contactless, intl_payments, monthly_limit, current_spend, pin, color_theme, created_at)
         VALUES (?, 'acc-main', ?, ?, ?, ?, ?, 1, 1, 1, ?, 0, '••••', ?, ?)`
      ).run(
        id,
        body.type || 'Virtuelle',
        String(body.number || ''),
        String(body.expiry || '12/29'),
        String(body.cvv || '000'),
        String(body.holder || 'GÉRARD LOPEZ'),
        Number(body.monthlyLimit || 1200),
        String(body.colorTheme || 'gold'),
        nowIso
      );
      const created = db.prepare('SELECT * FROM cards WHERE id = ?').get(id) as Parameters<typeof mapCardRow>[0];
      res.status(201).json({ card: mapCardRow(created) });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.patch('/api/notifications/:id/read', requireClientAuth, (req: Request, res: Response) => {
    try {
      db.prepare('UPDATE notifications SET read = 1 WHERE id = ?').run(String(req.params.id));
      res.json({ ok: true });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/notifications/read-all', requireClientAuth, (_req: Request, res: Response) => {
    try {
      db.prepare('UPDATE notifications SET read = 1 WHERE account_id = ?').run('acc-main');
      res.json({ ok: true });
    } catch (err) {
      handleError(res, err);
    }
  });

  // ===========================================================================
  // PROTECTED ADMIN DASHBOARD ROUTES
  // ===========================================================================
  app.get('/api/admin/overview', requireAdminAuth, (_req: Request, res: Response) => {
    try {
      const account = getAccountRow('acc-main');
      const transactions = (
        db
          .prepare('SELECT * FROM transactions ORDER BY created_at DESC')
          .all() as unknown as TransactionRow[]
      ).map(mapTransactionForClient);

      const ledgerEntries = db
        .prepare('SELECT * FROM ledger_entries ORDER BY created_at DESC LIMIT 200')
        .all();

      const beneficiaries = (
        db.prepare('SELECT * FROM beneficiaries ORDER BY created_at DESC').all() as Array<
          Parameters<typeof mapBeneficiaryRow>[0]
        >
      ).map(mapBeneficiaryRow);

      const fees = db.prepare('SELECT * FROM fees ORDER BY created_at DESC').all();
      const emailLogs = db.prepare('SELECT * FROM email_logs ORDER BY sent_at DESC LIMIT 200').all();
      const auditLogs = db.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 200').all();
      const providerEvents = db
        .prepare('SELECT id, provider, event_id, event_type, processed, received_at FROM provider_events ORDER BY received_at DESC LIMIT 100')
        .all();

      res.json({
        account: {
          id: account.id,
          accountNumber: account.account_number,
          holderName: account.holder_name,
          iban: account.iban,
          bic: account.bic,
          currency: account.currency,
          availableBalance: account.available_balance_cents / 100,
          reservedBalance: account.reserved_balance_cents / 100,
          updatedAt: account.updated_at
        },
        transactions,
        ledgerEntries,
        beneficiaries,
        fees,
        emailLogs,
        auditLogs,
        providerEvents,
        providerStatus: getProviderStatus()
      });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/admin/transfers/:id/suspend', requireAdminAuth, async (req: Request, res: Response) => {
    try {
      const reason = String(req.body?.reason || '').trim();
      const result = await suspendTransfer(
        String(req.params.id),
        reason,
        'admin',
        getClientIp(req)
      );
      res.json({
        transaction: mapTransactionForClient(result.transaction),
        account: {
          availableBalance: result.account.available_balance_cents / 100,
          reservedBalance: result.account.reserved_balance_cents / 100
        },
        emailLogs: result.emailLogs
      });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/admin/transfers/:id/review', requireAdminAuth, async (req: Request, res: Response) => {
    try {
      const outcome = req.body?.outcome as 'verified_released' | 'extended' | 'blocked_confirmed';
      if (!['verified_released', 'extended', 'blocked_confirmed'].includes(outcome)) {
        res.status(400).json({ error: 'Décision de réexamen invalide.' });
        return;
      }
      const reason = String(req.body?.reason || '').trim();
      const extendedHours = Number(req.body?.extendedHours || 48);

      const result = await resolveSuspendedTransfer(
        String(req.params.id),
        outcome,
        reason,
        extendedHours,
        'admin',
        getClientIp(req)
      );

      res.json({
        transaction: mapTransactionForClient(result.transaction),
        account: {
          availableBalance: result.account.available_balance_cents / 100,
          reservedBalance: result.account.reserved_balance_cents / 100
        },
        emailLogs: result.emailLogs
      });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/admin/reconcile-credit', requireAdminAuth, (req: Request, res: Response) => {
    try {
      const senderName = String(req.body?.senderName || '').trim();
      const amount = Number(req.body?.amount);
      const referenceNote = String(req.body?.notes || '').trim();
      const result = recordAccountTransaction(
        {
          name: senderName || 'Virement entrant réconcilié',
          direction: 'credit',
          amount,
          category: 'Virement',
          paymentMethod: 'Virement',
          notes: referenceNote || 'Réconciliation bancaire entrante',
          location: 'Compensation SEPA',
          idempotencyKey: req.body?.idempotencyKey
        },
        'admin',
        getClientIp(req)
      );
      res.status(result.deduplicated ? 200 : 201).json({
        transaction: mapTransactionForClient(result.transaction),
        account: {
          availableBalance: result.account.available_balance_cents / 100,
          reservedBalance: result.account.reserved_balance_cents / 100
        }
      });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/admin/test-email', requireAdminAuth, async (req: Request, res: Response) => {
    try {
      const target = String(req.body?.recipientEmail || ADMIN_CONTACT_EMAIL).trim();
      const log = await dispatchAndLogEmail({
        transactionId: null,
        notificationKind: 'admin_diagnostic_test',
        recipientEmail: target,
        recipientRole: 'test',
        subject: 'Test système notification e-mail Ekobanque',
        body: `Ceci est un message de vérification du service d'envoi e-mail Ekobanque.\nDate : ${new Date().toISOString()}\nContact administrateur configuré : ${ADMIN_CONTACT_EMAIL}`
      });
      logAudit('admin', 'EMAIL_TEST_DISPATCHED', 'email_log', log.id, { target, deliveryStatus: log.delivery_status }, getClientIp(req));
      res.json({ emailLog: log });
    } catch (err) {
      handleError(res, err);
    }
  });

  return app;
}

async function startServer() {
  const app = createApp();
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Ekobanque server running on http://0.0.0.0:${port}`);
  });
}

const isEntryPoint =
  typeof process.argv[1] === 'string' &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isEntryPoint) {
  startServer().catch((err) => {
    console.error('Failed to start Ekobanque server:', err);
    process.exit(1);
  });
}
