/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { hashSecret, verifySecret } from './auth.ts';

const dbPath = process.env.EKOBANQUE_DB_PATH
  ? path.resolve(process.env.EKOBANQUE_DB_PATH)
  : path.resolve(process.cwd(), 'data', 'ekobanque.db');

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    account_number TEXT UNIQUE NOT NULL,
    holder_name TEXT NOT NULL,
    iban TEXT NOT NULL,
    bic TEXT NOT NULL,
    currency TEXT NOT NULL DEFAULT 'EUR',
    available_balance_cents INTEGER NOT NULL,
    reserved_balance_cents INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS beneficiaries (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL,
    name TEXT NOT NULL,
    country_code TEXT,
    country_name TEXT,
    country_flag TEXT,
    iban_country_code TEXT,
    iban TEXT NOT NULL,
    bank TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    phones_json TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (account_id) REFERENCES accounts(id)
  );

  CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL,
    reference TEXT UNIQUE NOT NULL,
    idempotency_key TEXT UNIQUE,
    direction TEXT NOT NULL,
    type TEXT NOT NULL,
    sender_name TEXT NOT NULL,
    beneficiary_name TEXT NOT NULL,
    recipient_email TEXT,
    recipient_iban TEXT,
    bank_name TEXT,
    country_code TEXT,
    country_name TEXT,
    amount_cents INTEGER NOT NULL,
    signed_amount_cents INTEGER NOT NULL,
    fee_cents INTEGER NOT NULL DEFAULT 0,
    currency TEXT NOT NULL DEFAULT 'EUR',
    category TEXT NOT NULL,
    payment_method TEXT NOT NULL,
    status TEXT NOT NULL,
    suspension_reason TEXT,
    review_outcome TEXT NOT NULL DEFAULT 'none',
    review_deadline TEXT,
    provider TEXT NOT NULL DEFAULT 'internal_ledger',
    provider_transfer_id TEXT,
    provider_status TEXT,
    notes TEXT,
    location TEXT,
    date TEXT NOT NULL,
    time TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (account_id) REFERENCES accounts(id)
  );

  CREATE TABLE IF NOT EXISTS ledger_entries (
    id TEXT PRIMARY KEY,
    transaction_id TEXT NOT NULL,
    account_id TEXT NOT NULL,
    entry_type TEXT NOT NULL,
    amount_cents INTEGER NOT NULL,
    reserved_delta_cents INTEGER NOT NULL DEFAULT 0,
    balance_after_cents INTEGER NOT NULL,
    description TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (transaction_id) REFERENCES transactions(id),
    FOREIGN KEY (account_id) REFERENCES accounts(id)
  );

  CREATE TABLE IF NOT EXISTS fees (
    id TEXT PRIMARY KEY,
    transaction_id TEXT NOT NULL,
    amount_cents INTEGER NOT NULL,
    currency TEXT NOT NULL,
    nature TEXT NOT NULL,
    justification TEXT NOT NULL,
    provider TEXT NOT NULL,
    reference TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (transaction_id) REFERENCES transactions(id)
  );

  CREATE TABLE IF NOT EXISTS email_logs (
    id TEXT PRIMARY KEY,
    transaction_id TEXT,
    notification_kind TEXT NOT NULL,
    recipient_email TEXT NOT NULL,
    recipient_role TEXT NOT NULL,
    subject TEXT NOT NULL,
    body TEXT NOT NULL,
    provider TEXT NOT NULL,
    provider_message_id TEXT,
    delivery_status TEXT NOT NULL,
    error_message TEXT,
    sent_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    actor TEXT NOT NULL,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT,
    details_json TEXT,
    ip_address TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS auth_credentials (
    role TEXT PRIMARY KEY,
    credential_hash TEXT NOT NULL,
    salt TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS provider_events (
    id TEXT PRIMARY KEY,
    provider TEXT NOT NULL,
    event_id TEXT UNIQUE NOT NULL,
    event_type TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    processed INTEGER NOT NULL DEFAULT 0,
    received_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS cards (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL,
    type TEXT NOT NULL,
    number TEXT NOT NULL,
    expiry TEXT NOT NULL,
    cvv TEXT NOT NULL,
    holder TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    contactless INTEGER NOT NULL DEFAULT 1,
    intl_payments INTEGER NOT NULL DEFAULT 1,
    monthly_limit INTEGER NOT NULL,
    current_spend REAL NOT NULL DEFAULT 0,
    pin TEXT NOT NULL,
    color_theme TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (account_id) REFERENCES accounts(id)
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    date TEXT NOT NULL,
    time TEXT NOT NULL,
    read INTEGER NOT NULL DEFAULT 0,
    type TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (account_id) REFERENCES accounts(id)
  );
`);

export function runAtomicTransaction<T>(fn: () => T): T {
  db.exec('BEGIN IMMEDIATE;');
  try {
    const result = fn();
    db.exec('COMMIT;');
    return result;
  } catch (error) {
    try {
      db.exec('ROLLBACK;');
    } catch {
      // Ignore rollback error if not active
    }
    throw error;
  }
}

export function logAudit(
  actor: string,
  action: string,
  entityType: string,
  entityId: string | null,
  details?: Record<string, unknown>,
  ipAddress?: string
): void {
  const now = new Date().toISOString();
  const id = `aud-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  db.prepare(
    `INSERT INTO audit_logs (id, actor, action, entity_type, entity_id, details_json, ip_address, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    actor,
    action,
    entityType,
    entityId,
    details ? JSON.stringify(details) : null,
    ipAddress || null,
    now
  );
}

function seedInitialDataIfEmpty(): void {
  const existingAccount = db.prepare('SELECT id FROM accounts WHERE id = ?').get('acc-main');
  if (existingAccount) {
    return;
  }

  const nowIso = new Date().toISOString();

  runAtomicTransaction(() => {
    // 1. Seed Main Account (58 000.00 EUR)
    db.prepare(
      `INSERT INTO accounts (id, account_number, holder_name, iban, bic, currency, available_balance_cents, reserved_balance_cents, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      'acc-main',
      'EDU-4587-9231-001',
      'Gérard Lopez',
      'FR76 3000 4000 5500 0000 1234 567',
      'BNPAFRPPXXX',
      'EUR',
      5800000,
      0,
      nowIso
    );

    // 2. Seed Client PIN ("01025" hashed with scrypt)
    const { hash, salt } = hashSecret('01025');
    db.prepare(
      `INSERT OR IGNORE INTO auth_credentials (role, credential_hash, salt, updated_at)
       VALUES (?, ?, ?, ?)`
    ).run('client', hash, salt, nowIso);

    // 3. Seed Initial Beneficiaries
    const initialBeneficiaries = [
      {
        id: 'ben-1',
        name: 'Marie Dubois',
        country_code: 'FR',
        country_name: 'France',
        country_flag: '🇫🇷',
        iban_country_code: 'FR',
        iban: 'FR64 1000 2000 3000 4000 5678 911',
        bank: 'Société Générale',
        email: 'marie.dubois@email.com',
        phone: '+33 6 12 34 56 78',
        phones: [{ id: 'phone-ben-1-1', countryCode: 'FR', dialCode: '+33', number: '6 12 34 56 78', fullNumber: '+33 6 12 34 56 78' }]
      },
      {
        id: 'ben-2',
        name: 'Thomas Bernard',
        country_code: 'FR',
        country_name: 'France',
        country_flag: '🇫🇷',
        iban_country_code: 'FR',
        iban: 'FR28 3002 4001 5002 0001 9876 543',
        bank: 'Crédit Agricole',
        email: 't.bernard@email.com',
        phone: '+33 6 87 65 43 21',
        phones: [{ id: 'phone-ben-2-1', countryCode: 'FR', dialCode: '+33', number: '6 87 65 43 21', fullNumber: '+33 6 87 65 43 21' }]
      },
      {
        id: 'ben-3',
        name: 'Paul Martin',
        country_code: 'FR',
        country_name: 'France',
        country_flag: '🇫🇷',
        iban_country_code: 'FR',
        iban: 'FR75 2002 8000 9000 1100 2233 445',
        bank: 'Banque Populaire',
        email: 'paul.martin@email.com',
        phone: null,
        phones: []
      },
      {
        id: 'ben-4',
        name: 'Julie Robert',
        country_code: 'FR',
        country_name: 'France',
        country_flag: '🇫🇷',
        iban_country_code: 'FR',
        iban: 'FR74 4000 2200 9900 8800 7766 554',
        bank: 'CIC',
        email: 'julie.robert@email.com',
        phone: '+33 7 44 55 66 77',
        phones: [{ id: 'phone-ben-4-1', countryCode: 'FR', dialCode: '+33', number: '7 44 55 66 77', fullNumber: '+33 7 44 55 66 77' }]
      },
      {
        id: 'ben-5',
        name: 'Entreprise ABC',
        country_code: 'FR',
        country_name: 'France',
        country_flag: '🇫🇷',
        iban_country_code: 'FR',
        iban: 'FR65 9999 8888 7777 6666 5555 444',
        bank: 'BNP Paribas',
        email: 'finance@abc-corp.com',
        phone: null,
        phones: []
      }
    ];

    const insertBen = db.prepare(
      `INSERT INTO beneficiaries (id, account_id, name, country_code, country_name, country_flag, iban_country_code, iban, bank, email, phone, phones_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const b of initialBeneficiaries) {
      insertBen.run(
        b.id,
        'acc-main',
        b.name,
        b.country_code,
        b.country_name,
        b.country_flag,
        b.iban_country_code,
        b.iban,
        b.bank,
        b.email,
        b.phone,
        JSON.stringify(b.phones),
        nowIso,
        nowIso
      );
    }

    // 4. Seed Initial Transactions (matching existing ledger history)
    const initialTransactions = [
      { id: 'tx-1', name: 'Carrefour Market', date: '2026-07-11', time: '14:24', amount: -84.30, category: 'Alimentation', status: 'validé', paymentMethod: 'Carte Bancaire', reference: 'CB-9482-CARREFOUR', location: 'Paris, France', notes: 'Courses hebdomadaires - Alimentation générale.', type: 'card' },
      { id: 'tx-2', name: 'Amazon Europe', date: '2026-07-11', time: '09:15', amount: -129.99, category: 'Shopping', status: 'validé', paymentMethod: 'Carte Bancaire', reference: 'CB-8831-AMZN-EU', location: 'Internet', notes: 'Achat de livres et matériel de bureau.', type: 'card' },
      { id: 'tx-3', name: 'Netflix', date: '2026-07-10', time: '23:58', amount: -15.99, category: 'Abonnements', status: 'validé', paymentMethod: 'Prélèvement', reference: 'PRLV-NETFLIX-992', location: 'Internet', notes: 'Abonnement mensuel formule Premium 4K.', type: 'direct_debit' },
      { id: 'tx-4', name: 'Salaire', date: '2026-07-01', time: '08:00', amount: 4500.00, category: 'Salaire', status: 'validé', paymentMethod: 'Virement', reference: 'VIR-SAL-PEUGEOT-2026', location: 'Lille, France', notes: 'Salaire du mois de Juin 2026.', type: 'salary' },
      { id: 'tx-5', name: 'Orange', date: '2026-06-29', time: '07:30', amount: -42.99, category: 'Abonnements', status: 'validé', paymentMethod: 'Prélèvement', reference: 'PRLV-ORANGE-FIBRE', location: 'Internet', notes: 'Facture mensuelle Internet Fibre + TV.', type: 'direct_debit' },
      { id: 'tx-6', name: 'Uber', date: '2026-06-28', time: '18:45', amount: -18.40, category: 'Transport', status: 'validé', paymentMethod: 'Carte Bancaire', reference: 'CB-1102-UBER-TRIP', location: 'Lyon, France', notes: 'Course retour séminaire professionnel.', type: 'card' },
      { id: 'tx-7', name: 'Air France', date: '2026-06-26', time: '11:20', amount: -685.00, category: 'Loisirs', status: 'validé', paymentMethod: 'Carte Bancaire', reference: 'CB-5203-AIRFRANCE', location: 'Paris CDG', notes: 'Billets d\'avion aller-retour Paris - New York.', type: 'card' },
      { id: 'tx-8', name: 'Apple', date: '2026-06-25', time: '03:12', amount: -2.99, category: 'Abonnements', status: 'validé', paymentMethod: 'Carte Bancaire', reference: 'CB-0092-APPLE-ICLOUD', location: 'Internet', notes: 'Extension de stockage iCloud+ 200 Go.', type: 'card' },
      { id: 'tx-9', name: 'Spotify', date: '2026-06-24', time: '05:00', amount: -10.99, category: 'Abonnements', status: 'validé', paymentMethod: 'Prélèvement', reference: 'PRLV-SPOTIFY-MUSIC', location: 'Internet', notes: 'Abonnement mensuel Spotify Premium.', type: 'direct_debit' },
      { id: 'tx-10', name: 'Restaurant Le Gourmet', date: '2026-06-22', time: '21:15', amount: -83.00, category: 'Alimentation', status: 'validé', paymentMethod: 'Carte Bancaire', reference: 'CB-4491-LE-GOURMET', location: 'Bordeaux, France', notes: 'Dîner d\'affaires gastronomique.', type: 'card' },
      { id: 'tx-11', name: 'Remboursement Assurance', date: '2026-06-20', time: '14:10', amount: 275.00, category: 'Loisirs', status: 'validé', paymentMethod: 'Virement', reference: 'VIR-ASSUR-SANTE', location: 'Paris, France', notes: 'Remboursement frais optiques par la mutuelle.', type: 'transfer' },
      { id: 'tx-12', name: 'TotalEnergies', date: '2026-06-18', time: '17:40', amount: -72.00, category: 'Transport', status: 'validé', paymentMethod: 'Carte Bancaire', reference: 'CB-3392-TOTAL-ENERGY', location: 'Aix-en-Provence, France', notes: 'Plein de carburant - Sans Plomb 98.', type: 'card' },
      { id: 'tx-13', name: 'Fnac', date: '2026-06-17', time: '15:30', amount: -219.00, category: 'Shopping', status: 'validé', paymentMethod: 'Carte Bancaire', reference: 'CB-7732-FNAC-RETAIL', location: 'Marseille, France', notes: 'Casque audio sans fil à réduction de bruit.', type: 'card' },
      { id: 'tx-14', name: 'Décathlon', date: '2026-06-15', time: '11:05', amount: -146.00, category: 'Loisirs', status: 'validé', paymentMethod: 'Carte Bancaire', reference: 'CB-1029-DECATHLON', location: 'Nantes, France', notes: 'Achat de vêtements de randonnée et gourde.', type: 'card' },
      { id: 'tx-15', name: 'Paiement reçu', date: '2026-06-13', time: '10:15', amount: 800.00, category: 'Virement', status: 'validé', paymentMethod: 'Virement', reference: 'VIR-MONNET-REMBOURSEMENT', location: 'Strasbourg, France', notes: 'Remboursement frais de voyage partagés.', type: 'transfer' },
      { id: 'tx-16', name: 'Loyer', date: '2026-06-10', time: '01:00', amount: -950.00, category: 'Logement', status: 'validé', paymentMethod: 'Prélèvement', reference: 'PRLV-LOYER-PARIS-12', location: 'Paris, France', notes: 'Loyer mensuel appartement.', type: 'direct_debit' },
      { id: 'tx-17', name: 'EDF', date: '2026-06-09', time: '08:45', amount: -136.00, category: 'Logement', status: 'validé', paymentMethod: 'Prélèvement', reference: 'PRLV-EDF-ELECTRICITE', location: 'Internet', notes: 'Facture d\'électricité bimestrielle.', type: 'direct_debit' },
      { id: 'tx-18', name: 'Canal+', date: '2026-06-08', time: '20:10', amount: -29.00, category: 'Abonnements', status: 'validé', paymentMethod: 'Prélèvement', reference: 'PRLV-CANALPLUS-TV', location: 'Internet', notes: 'Abonnement TV mensuel sport & ciné.', type: 'direct_debit' },
      { id: 'tx-19', name: 'Google One', date: '2026-06-06', time: '02:00', amount: -1.99, category: 'Abonnements', status: 'validé', paymentMethod: 'Prélèvement', reference: 'PRLV-GOOGLE-STORAGE', location: 'Internet', notes: 'Abonnement Google One 100 Go.', type: 'direct_debit' },
      // Seed historical transfers
      { id: 'tr-1', name: 'Marie Dubois', date: '2026-07-08', time: '10:15', amount: -350.00, category: 'Virement', status: 'validé', paymentMethod: 'Virement', reference: 'VIR-HIST-001', location: 'Paris, France', notes: 'Remboursement vacances', type: 'transfer', iban: 'FR64 1000 2000 3000 4000 5678 911', email: 'marie.dubois@email.com', bank: 'Société Générale' },
      { id: 'tr-2', name: 'Thomas Bernard', date: '2026-07-06', time: '16:20', amount: 120.00, category: 'Virement', status: 'validé', paymentMethod: 'Virement', reference: 'VIR-HIST-002', location: 'Paris, France', notes: 'Cadeau anniversaire', type: 'transfer', iban: 'FR28 3002 4001 5002 0001 9876 543', email: 't.bernard@email.com', bank: 'Crédit Agricole' },
      { id: 'tr-3', name: 'Paul Martin', date: '2026-07-04', time: '09:40', amount: -1200.00, category: 'Virement', status: 'validé', paymentMethod: 'Virement', reference: 'VIR-HIST-003', location: 'Paris, France', notes: 'Frais d\'agence et caution', type: 'transfer', iban: 'FR75 2002 8000 9000 1100 2233 445', email: 'paul.martin@email.com', bank: 'Banque Populaire' },
      { id: 'tr-4', name: 'Julie Robert', date: '2026-07-15', time: '08:00', amount: -500.00, category: 'Virement', status: 'programmé', paymentMethod: 'Virement', reference: 'VIR-HIST-004', location: 'Paris, France', notes: 'Virement récurrent épargne', type: 'transfer', iban: 'FR74 4000 2200 9900 8800 7766 554', email: 'julie.robert@email.com', bank: 'CIC' }
    ];

    const insertTx = db.prepare(
      `INSERT INTO transactions (
        id, account_id, reference, idempotency_key, direction, type, sender_name, beneficiary_name,
        recipient_email, recipient_iban, bank_name, country_code, country_name,
        amount_cents, signed_amount_cents, fee_cents, currency, category, payment_method,
        status, suspension_reason, review_outcome, review_deadline, provider,
        provider_transfer_id, provider_status, notes, location, date, time, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const tx of initialTransactions) {
      const signedCents = Math.round(tx.amount * 100);
      const absCents = Math.abs(signedCents);
      const isCredit = signedCents > 0;
      insertTx.run(
        tx.id,
        'acc-main',
        tx.reference,
        `seed-${tx.id}`,
        isCredit ? 'credit' : 'debit',
        tx.type,
        isCredit ? tx.name : 'Gérard Lopez',
        isCredit ? 'Gérard Lopez' : tx.name,
        tx.email || null,
        tx.iban || null,
        tx.bank || null,
        'FR',
        'France',
        absCents,
        signedCents,
        0,
        'EUR',
        tx.category,
        tx.paymentMethod,
        tx.status,
        null,
        'none',
        null,
        'internal_ledger',
        null,
        'settled',
        tx.notes || null,
        tx.location || null,
        tx.date,
        tx.time,
        `${tx.date}T${tx.time}:00.000Z`,
        nowIso
      );
    }

    // 5. Seed Initial Ledger Opening Snapshot
    db.prepare(
      `INSERT INTO ledger_entries (id, transaction_id, account_id, entry_type, amount_cents, reserved_delta_cents, balance_after_cents, description, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      'led-opening-1',
      'tx-4',
      'acc-main',
      'CREDIT_AVAILABLE',
      5800000,
      0,
      5800000,
      'Solde comptable initial vérifié du compte EDU-4587-9231-001',
      nowIso
    );

    // 6. Seed Cards
    const insertCard = db.prepare(
      `INSERT INTO cards (id, account_id, type, number, expiry, cvv, holder, is_active, contactless, intl_payments, monthly_limit, current_spend, pin, color_theme, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    insertCard.run('card-1', 'acc-main', 'Physique', '4532 9482 1029 0014', '12/29', '382', 'GÉRARD LOPEZ', 1, 1, 1, 5000, 1354.28, '••••', 'midnight', nowIso);
    insertCard.run('card-2', 'acc-main', 'Virtuelle', '4970 8213 4452 9012', '08/27', '109', 'GÉRARD LOPEZ', 1, 1, 1, 1500, 216.28, '••••', 'classic', nowIso);

    // 7. Seed Notifications
    const insertNotif = db.prepare(
      `INSERT INTO notifications (id, account_id, title, message, date, time, read, type, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const notifs = [
      { id: 'notif-1', title: 'Salaire reçu', message: 'Votre salaire de 4 500,00 € de la part de PEUGEOT SA a été crédité.', date: '2026-07-01', time: '08:05', read: 0, type: 'salary' },
      { id: 'notif-2', title: 'Paiement validé', message: 'Votre achat de 84,30 € chez Carrefour Market a été traité avec succès.', date: '2026-07-11', time: '14:25', read: 0, type: 'payment' },
      { id: 'notif-3', title: 'Connexion réussie', message: 'Une connexion à votre espace client a été enregistrée depuis Paris, France.', date: '2026-07-11', time: '08:42', read: 1, type: 'security' }
    ];
    for (const n of notifs) {
      insertNotif.run(n.id, 'acc-main', n.title, n.message, n.date, n.time, n.read, n.type, nowIso);
    }
  });
}

function ensureUpdatedDefaultClientPin(): void {
  const cred = db
    .prepare('SELECT credential_hash, salt FROM auth_credentials WHERE role = ?')
    .get('client') as unknown as { credential_hash: string; salt: string } | undefined;

  if (
    cred &&
    (verifySecret('1234', cred.credential_hash, cred.salt) ||
      verifySecret('12345', cred.credential_hash, cred.salt) ||
      verifySecret('01419', cred.credential_hash, cred.salt) ||
      verifySecret('01418', cred.credential_hash, cred.salt))
  ) {
    const { hash, salt } = hashSecret('01025');
    db.prepare('UPDATE auth_credentials SET credential_hash = ?, salt = ?, updated_at = ? WHERE role = ?')
      .run(hash, salt, new Date().toISOString(), 'client');
  }
}

function ensureValidSeededBeneficiaryIbans(): void {
  const legacyToValid: Array<{ id: string; legacyIban: string; validIban: string }> = [
    { id: 'ben-1', legacyIban: 'FR76 1000 2000 3000 4000 5678 911', validIban: 'FR64 1000 2000 3000 4000 5678 911' },
    { id: 'ben-2', legacyIban: 'FR76 3002 4001 5002 0001 9876 543', validIban: 'FR28 3002 4001 5002 0001 9876 543' },
    { id: 'ben-3', legacyIban: 'FR76 2002 8000 9000 1100 2233 445', validIban: 'FR75 2002 8000 9000 1100 2233 445' },
    { id: 'ben-4', legacyIban: 'FR76 4000 2200 9900 8800 7766 554', validIban: 'FR74 4000 2200 9900 8800 7766 554' },
    { id: 'ben-5', legacyIban: 'FR76 9999 8888 7777 6666 5555 444', validIban: 'FR65 9999 8888 7777 6666 5555 444' }
  ];

  const nowIso = new Date().toISOString();
  const updateBen = db.prepare('UPDATE beneficiaries SET iban = ?, updated_at = ? WHERE id = ? AND iban = ?');
  const updateTx = db.prepare('UPDATE transactions SET recipient_iban = ? WHERE recipient_iban = ?');

  runAtomicTransaction(() => {
    for (const item of legacyToValid) {
      updateBen.run(item.validIban, nowIso, item.id, item.legacyIban);
      updateTx.run(item.validIban, item.legacyIban);
    }
  });
}

function ensureDemoBalance58000(): void {
  const account = db
    .prepare('SELECT id, available_balance_cents, reserved_balance_cents FROM accounts WHERE id = ?')
    .get('acc-main') as unknown as
    | { id: string; available_balance_cents: number; reserved_balance_cents: number }
    | undefined;
  const openingLedger = db
    .prepare('SELECT id, amount_cents, balance_after_cents FROM ledger_entries WHERE id = ?')
    .get('led-opening-1') as unknown as
    | { id: string; amount_cents: number; balance_after_cents: number }
    | undefined;
  const ledgerCountRow = db
    .prepare('SELECT COUNT(*) as cnt FROM ledger_entries')
    .get() as unknown as { cnt: number };

  if (
    account &&
    account.available_balance_cents === 3800000 &&
    account.reserved_balance_cents === 0 &&
    openingLedger &&
    openingLedger.balance_after_cents === 3800000 &&
    ledgerCountRow.cnt === 1
  ) {
    const nowIso = new Date().toISOString();
    runAtomicTransaction(() => {
      db.prepare('UPDATE accounts SET available_balance_cents = ?, updated_at = ? WHERE id = ?').run(
        5800000,
        nowIso,
        'acc-main'
      );
      db.prepare('UPDATE ledger_entries SET amount_cents = ?, balance_after_cents = ? WHERE id = ?').run(
        5800000,
        5800000,
        'led-opening-1'
      );
    });
  }
}

seedInitialDataIfEmpty();
ensureUpdatedDefaultClientPin();
ensureValidSeededBeneficiaryIbans();
ensureDemoBalance58000();
