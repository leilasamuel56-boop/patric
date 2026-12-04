/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import nodemailer from 'nodemailer';
import { Resend } from 'resend';
import { db } from './db.ts';

export const ADMIN_CONTACT_EMAIL =
  (process.env.ADMIN_CONTACT_EMAIL || 'ingbelgium0@gmail.com').trim();

export interface EmailProviderStatus {
  configured: boolean;
  provider: 'resend' | 'smtp' | 'none';
  fromAddress: string;
  adminContactEmail: string;
}

export function getEmailProviderStatus(): EmailProviderStatus {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();

  if (resendKey) {
    return {
      configured: true,
      provider: 'resend',
      fromAddress: process.env.EMAIL_FROM?.trim() || 'Ekobanque <notifications@ekobanque.eu>',
      adminContactEmail: ADMIN_CONTACT_EMAIL
    };
  }

  if (smtpHost) {
    return {
      configured: true,
      provider: 'smtp',
      fromAddress: process.env.EMAIL_FROM?.trim() || smtpUser || 'notifications@ekobanque.eu',
      adminContactEmail: ADMIN_CONTACT_EMAIL
    };
  }

  return {
    configured: false,
    provider: 'none',
    fromAddress: process.env.EMAIL_FROM?.trim() || 'notifications@ekobanque.eu',
    adminContactEmail: ADMIN_CONTACT_EMAIL
  };
}

function formatAmountEur(cents: number, currency = 'EUR'): string {
  return (cents / 100).toLocaleString('fr-FR', {
    style: 'currency',
    currency: currency || 'EUR'
  });
}

export interface DispatchEmailInput {
  transactionId: string | null;
  notificationKind: string;
  recipientEmail: string;
  recipientRole: 'recipient' | 'admin' | 'test';
  subject: string;
  body: string;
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

export async function dispatchAndLogEmail(input: DispatchEmailInput): Promise<EmailLogRecord> {
  const status = getEmailProviderStatus();
  const nowIso = new Date().toISOString();
  const id = `eml-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  let deliveryStatus = 'not_configured';
  let providerMessageId: string | null = null;
  let errorMessage: string | null = null;
  const provider = status.provider;

  if (!input.recipientEmail || !input.recipientEmail.includes('@')) {
    deliveryStatus = 'skipped_invalid_email';
    errorMessage = 'Adresse e-mail destinataire absente ou invalide.';
  } else if (provider === 'resend' && process.env.RESEND_API_KEY) {
    try {
      const resend = new Resend(process.env.RESEND_API_KEY.trim());
      const result = await resend.emails.send({
        from: status.fromAddress,
        to: [input.recipientEmail],
        subject: input.subject,
        text: input.body
      });
      if (result.error) {
        deliveryStatus = 'failed';
        errorMessage = result.error.message;
      } else {
        deliveryStatus = 'sent';
        providerMessageId = result.data?.id || null;
      }
    } catch (err) {
      deliveryStatus = 'failed';
      errorMessage = err instanceof Error ? err.message : 'Erreur inconnue Resend';
    }
  } else if (provider === 'smtp' && process.env.SMTP_HOST) {
    try {
      const port = Number(process.env.SMTP_PORT || 587);
      const secure =
        process.env.SMTP_SECURE === 'true' || port === 465;
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST.trim(),
        port,
        secure,
        auth:
          process.env.SMTP_USER && process.env.SMTP_PASS
            ? {
                user: process.env.SMTP_USER.trim(),
                pass: process.env.SMTP_PASS
              }
            : undefined
      });
      const info = await transporter.sendMail({
        from: status.fromAddress,
        to: input.recipientEmail,
        subject: input.subject,
        text: input.body
      });
      deliveryStatus = 'sent';
      providerMessageId = info.messageId || null;
    } catch (err) {
      deliveryStatus = 'failed';
      errorMessage = err instanceof Error ? err.message : 'Erreur SMTP inconnue';
    }
  } else {
    deliveryStatus = 'not_configured';
    errorMessage =
      'Service e-mail externe non configuré (définissez RESEND_API_KEY ou SMTP_HOST).';
  }

  db.prepare(
    `INSERT INTO email_logs (
      id, transaction_id, notification_kind, recipient_email, recipient_role,
      subject, body, provider, provider_message_id, delivery_status, error_message, sent_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.transactionId,
    input.notificationKind,
    input.recipientEmail,
    input.recipientRole,
    input.subject,
    input.body,
    provider,
    providerMessageId,
    deliveryStatus,
    errorMessage,
    nowIso
  );

  return {
    id,
    transaction_id: input.transactionId,
    notification_kind: input.notificationKind,
    recipient_email: input.recipientEmail,
    recipient_role: input.recipientRole,
    subject: input.subject,
    body: input.body,
    provider,
    provider_message_id: providerMessageId,
    delivery_status: deliveryStatus,
    error_message: errorMessage,
    sent_at: nowIso
  };
}

export interface SuspensionNotificationParams {
  transactionId: string;
  reference: string;
  senderName: string;
  beneficiaryName: string;
  recipientEmail: string | null;
  iban: string | null;
  amountCents: number;
  feeCents: number;
  currency: string;
  date: string;
  time: string;
  suspensionReason: string;
  reviewDeadline: string;
}

export async function sendSuspensionNotifications(
  params: SuspensionNotificationParams
): Promise<EmailLogRecord[]> {
  const logs: EmailLogRecord[] = [];
  const formattedAmount = formatAmountEur(params.amountCents, params.currency);
  const formattedFee =
    params.feeCents > 0
      ? formatAmountEur(params.feeCents, params.currency)
      : 'Aucun frais facturé';

  // Exact subject required by specification
  const recipientSubject = 'Notification de suspension temporaire de votre transfert';
  const recipientBody = [
    `Bonjour ${params.beneficiaryName},`,
    '',
    `Nous vous informons que votre transfert référencé ${params.reference} d'un montant de ${formattedAmount} en provenance de ${params.senderName}, enregistré le ${params.date} à ${params.time}, fait actuellement l'objet d'une suspension temporaire dans le cadre de nos procédures de sécurité et de contrôle réglementaire.`,
    '',
    `Référence de l'opération : ${params.reference}`,
    `Montant : ${formattedAmount}`,
    `IBAN destinataire : ${params.iban || 'Non spécifié'}`,
    `Statut actuel : Suspendu (en attente de vérification)`,
    `Motif de suspension : ${params.suspensionReason}`,
    `Frais éventuels constatés : ${formattedFee}`,
    `Délai d'examen estimé : 24 à 72 heures ouvrées (échéance indicative : ${params.reviewDeadline}).`,
    '',
    'Aucun frais supplémentaire n\'est prélevé durant cette analyse. Une seconde notification automatique vous sera transmise dès la finalisation du contrôle.',
    '',
    'Cordialement,',
    'Service Conformité & Virements — Ekobanque'
  ].join('\n');

  if (params.recipientEmail) {
    logs.push(
      await dispatchAndLogEmail({
        transactionId: params.transactionId,
        notificationKind: 'transfer_suspension_1',
        recipientEmail: params.recipientEmail,
        recipientRole: 'recipient',
        subject: recipientSubject,
        body: recipientBody
      })
    );
  }

  // Automatic administrative alert to ingbelgium0@gmail.com
  const adminSubject = `[Ekobanque Admin] Suspension transfert ${params.reference} (${formattedAmount})`;
  const adminBody = [
    'Alerte conformité Ekobanque — Transfert suspendu',
    '--------------------------------------------------',
    `Référence : ${params.reference}`,
    `Expéditeur : ${params.senderName}`,
    `Bénéficiaire : ${params.beneficiaryName}`,
    `E-mail destinataire : ${params.recipientEmail || 'Non renseigné'}`,
    `IBAN : ${params.iban || 'Non renseigné'}`,
    `Montant : ${formattedAmount} (${params.currency})`,
    `Frais réels enregistrés : ${formattedFee}`,
    `Date & Heure : ${params.date} ${params.time}`,
    `Statut : suspendu`,
    `Motif réel : ${params.suspensionReason}`,
    `Échéance analyse (24-72h) : ${params.reviewDeadline}`,
    '',
    'Action requise depuis le Tableau de bord Administrateur : valider, prolonger ou confirmer le blocage après vérification.'
  ].join('\n');

  logs.push(
    await dispatchAndLogEmail({
      transactionId: params.transactionId,
      notificationKind: 'transfer_suspension_1_admin',
      recipientEmail: ADMIN_CONTACT_EMAIL,
      recipientRole: 'admin',
      subject: adminSubject,
      body: adminBody
    })
  );

  return logs;
}

export interface ReviewOutcomeNotificationParams {
  transactionId: string;
  reference: string;
  senderName: string;
  beneficiaryName: string;
  recipientEmail: string | null;
  iban: string | null;
  amountCents: number;
  feeCents: number;
  currency: string;
  outcome: 'verified_released' | 'extended' | 'blocked_confirmed';
  realReason: string;
  reviewDeadline?: string | null;
}

export async function sendReviewOutcomeNotifications(
  params: ReviewOutcomeNotificationParams
): Promise<EmailLogRecord[]> {
  const logs: EmailLogRecord[] = [];
  const formattedAmount = formatAmountEur(params.amountCents, params.currency);
  const feeLine =
    params.feeCents > 0
      ? formatAmountEur(params.feeCents, params.currency)
      : 'Aucun frais facturé';

  let recipientSubject = '';
  let recipientBodyLines: string[] = [];
  let kind = '';

  if (params.outcome === 'verified_released') {
    kind = 'transfer_review_2_verified';
    recipientSubject = `Vérification réussie — Votre transfert ${params.reference} est validé`;
    recipientBodyLines = [
      `Bonjour ${params.beneficiaryName},`,
      '',
      `Suite à l'examen de votre dossier, nous vous confirmons que la vérification du transfert référencé ${params.reference} (${formattedAmount}) a abouti favorablement.`,
      '',
      `Statut réel : Validé / Exécuté`,
      `Montant transféré : ${formattedAmount}`,
      `Frais réels enregistrés : ${feeLine}`,
      `Motif / Décision réelle : ${params.realReason}`,
      '',
      'Le transfert est désormais validé dans nos livres comptables.',
      '',
      'Cordialement,',
      'Service Conformité & Virements — Ekobanque'
    ];
  } else if (params.outcome === 'extended') {
    kind = 'transfer_review_2_extended';
    recipientSubject = `Vérification prolongée — Transfert ${params.reference}`;
    recipientBodyLines = [
      `Bonjour ${params.beneficiaryName},`,
      '',
      `Le contrôle de sécurité concernant le transfert référencé ${params.reference} (${formattedAmount}) nécessite un délai complémentaire.`,
      '',
      `Statut réel : En cours de vérification prolongée`,
      `Motif réel enregistré : ${params.realReason}`,
      `Nouvelle échéance indicative : ${params.reviewDeadline || 'Sous 48 heures ouvrées'}`,
      `Frais réels enregistrés : ${feeLine}`,
      '',
      'Vous serez automatiquement informé(e) par e-mail dès la décision finale.',
      '',
      'Cordialement,',
      'Service Conformité & Virements — Ekobanque'
    ];
  } else {
    kind = 'transfer_review_2_blocked';
    recipientSubject = `Blocage confirmé — Transfert ${params.reference}`;
    recipientBodyLines = [
      `Bonjour ${params.beneficiaryName},`,
      '',
      `Après vérification approfondie, le transfert référencé ${params.reference} d'un montant de ${formattedAmount} n'a pas pu être autorisé et fait l'objet d'un blocage confirmé.`,
      '',
      `Statut réel : Bloqué / Rejeté`,
      `Motif réel enregistré : ${params.realReason}`,
      `Frais réels enregistrés : ${feeLine}`,
      `Sort des fonds : Les fonds réservés ont été restitués sur le solde disponible du compte émetteur.`,
      '',
      `Pour toute question complémentaire, notre support reste joignable à l'adresse ${ADMIN_CONTACT_EMAIL}.`,
      '',
      'Cordialement,',
      'Service Conformité & Virements — Ekobanque'
    ];
  }

  const recipientBody = recipientBodyLines.join('\n');

  if (params.recipientEmail) {
    logs.push(
      await dispatchAndLogEmail({
        transactionId: params.transactionId,
        notificationKind: kind,
        recipientEmail: params.recipientEmail,
        recipientRole: 'recipient',
        subject: recipientSubject,
        body: recipientBody
      })
    );
  }

  const adminSubject = `[Ekobanque Admin] Décision dossier ${params.reference} : ${params.outcome}`;
  const adminBody = [
    'Compte rendu de réexamen Ekobanque',
    '--------------------------------------------------',
    `Référence : ${params.reference}`,
    `Décision : ${params.outcome}`,
    `Expéditeur : ${params.senderName}`,
    `Bénéficiaire : ${params.beneficiaryName} (${params.recipientEmail || 'Aucun e-mail'})`,
    `Montant : ${formattedAmount} (${params.currency})`,
    `Frais réels : ${feeLine}`,
    `Motif enregistré : ${params.realReason}`,
    params.reviewDeadline ? `Nouvelle échéance : ${params.reviewDeadline}` : ''
  ]
    .filter(Boolean)
    .join('\n');

  logs.push(
    await dispatchAndLogEmail({
      transactionId: params.transactionId,
      notificationKind: `${kind}_admin`,
      recipientEmail: ADMIN_CONTACT_EMAIL,
      recipientRole: 'admin',
      subject: adminSubject,
      body: adminBody
    })
  );

  return logs;
}
