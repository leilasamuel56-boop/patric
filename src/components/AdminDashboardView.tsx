/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  BookOpen,
  CheckCircle2,
  Clock,
  CreditCard,
  FileCheck2,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  PauseCircle,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Users,
  X
} from 'lucide-react';
import {
  claimAdminAccount,
  fetchAdminOverview,
  getAdminAuthStatus,
  loginAdmin,
  reconcileCreditAdminApi,
  resolveTransferReviewAdminApi,
  sendAdminTestEmailApi,
  suspendTransferAdminApi
} from '../services/api';
import type { AdminOverviewData, EmailLogRecord, Transaction } from '../types';

interface AdminDashboardViewProps {
  adminToken: string | null;
  onAdminAuthenticated: (token: string) => void;
  onAdminLogout: () => void;
  onDataMutated: () => Promise<void> | void;
  onClose: () => void;
  formatCurrency: (value: number) => string;
}

type AdminSection =
  | 'transactions'
  | 'reconciliation'
  | 'ledger'
  | 'beneficiaries'
  | 'fees'
  | 'emails'
  | 'audit';

export default function AdminDashboardView({
  adminToken,
  onAdminAuthenticated,
  onAdminLogout,
  onDataMutated,
  onClose,
  formatCurrency
}: AdminDashboardViewProps) {
  const [authInitialized, setAuthInitialized] = useState<boolean | null>(null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [overviewError, setOverviewError] = useState('');
  const [activeSection, setActiveSection] = useState<AdminSection>('transactions');
  const [txFilter, setTxFilter] = useState<'all' | 'review' | 'validated' | 'blocked'>('all');

  // Action feedback
  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Suspend modal state
  const [suspendTarget, setSuspendTarget] = useState<Transaction | null>(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [suspendSubmitting, setSuspendSubmitting] = useState(false);

  // Review modal state (24-72h decision)
  const [reviewTarget, setReviewTarget] = useState<Transaction | null>(null);
  const [reviewOutcome, setReviewOutcome] = useState<'verified_released' | 'extended' | 'blocked_confirmed'>('verified_released');
  const [reviewReason, setReviewReason] = useState('');
  const [reviewExtendedHours, setReviewExtendedHours] = useState('48');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  // Reconcile incoming credit form
  const [creditSender, setCreditSender] = useState('');
  const [creditAmount, setCreditAmount] = useState('');
  const [creditNotes, setCreditNotes] = useState('');
  const [creditSubmitting, setCreditSubmitting] = useState(false);

  // Email preview & test
  const [selectedEmailLog, setSelectedEmailLog] = useState<EmailLogRecord | null>(null);
  const [testEmailTarget, setTestEmailTarget] = useState('ingbelgium0@gmail.com');
  const [sendingTestEmail, setSendingTestEmail] = useState(false);

  useEffect(() => {
    if (!adminToken) {
      getAdminAuthStatus()
        .then((status) => setAuthInitialized(status.initialized))
        .catch(() => setAuthInitialized(true));
    }
  }, [adminToken]);

  const loadOverview = async (token: string) => {
    setLoadingOverview(true);
    setOverviewError('');
    try {
      const data = await fetchAdminOverview(token);
      setOverview(data);
      if (data.providerStatus?.adminContactEmail) {
        setTestEmailTarget(data.providerStatus.adminContactEmail);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Impossible de charger les données administrateur.';
      setOverviewError(msg);
      if (msg.toLowerCase().includes('administrateur') || msg.toLowerCase().includes('expir')) {
        onAdminLogout();
      }
    } finally {
      setLoadingOverview(false);
    }
  };

  useEffect(() => {
    if (adminToken) {
      loadOverview(adminToken);
    }
  }, [adminToken]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      if (authInitialized === false) {
        if (password.length < 8) {
          setAuthError('Le mot de passe administrateur doit contenir au moins 8 caractères.');
          setAuthLoading(false);
          return;
        }
        if (password !== confirmPassword) {
          setAuthError('La confirmation du mot de passe ne correspond pas.');
          setAuthLoading(false);
          return;
        }
        const res = await claimAdminAccount(password);
        setPassword('');
        setConfirmPassword('');
        onAdminAuthenticated(res.token);
      } else {
        const res = await loginAdmin(password);
        setPassword('');
        onAdminAuthenticated(res.token);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Erreur d\'authentification.');
    } finally {
      setAuthLoading(false);
    }
  };

  const filteredTransactions = useMemo(() => {
    if (!overview) return [];
    return overview.transactions.filter((tx) => {
      if (txFilter === 'review') return tx.status === 'suspendu' || tx.status === 'en_cours';
      if (txFilter === 'validated') return tx.status === 'validé';
      if (txFilter === 'blocked') return tx.status === 'bloqué' || tx.status === 'échoué';
      return true;
    });
  }, [overview, txFilter]);

  const suspendedCount = useMemo(() => {
    if (!overview) return 0;
    return overview.transactions.filter(
      (t) => t.status === 'suspendu' || t.status === 'en_cours'
    ).length;
  }, [overview]);

  const handleSuspendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !suspendTarget) return;
    setSuspendSubmitting(true);
    setActionMessage(null);
    try {
      const res = await suspendTransferAdminApi(adminToken, suspendTarget.id, suspendReason);
      const emailSummary = res.emailLogs
        .map((l) => `${l.recipient_email}: ${l.delivery_status}`)
        .join(' | ');
      setActionMessage({
        type: 'success',
        text: `Transfert ${suspendTarget.reference} suspendu. Notifications enregistrées (${emailSummary || 'aucune adresse'}).`
      });
      setSuspendTarget(null);
      setSuspendReason('');
      await loadOverview(adminToken);
      await onDataMutated();
    } catch (err) {
      setActionMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Impossible de suspendre ce transfert.'
      });
    } finally {
      setSuspendSubmitting(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !reviewTarget) return;
    setReviewSubmitting(true);
    setActionMessage(null);
    try {
      const res = await resolveTransferReviewAdminApi(
        adminToken,
        reviewTarget.id,
        reviewOutcome,
        reviewReason,
        Number(reviewExtendedHours || 48)
      );
      const emailSummary = res.emailLogs
        .map((l) => `${l.recipient_email}: ${l.delivery_status}`)
        .join(' | ');
      setActionMessage({
        type: 'success',
        text: `Décision "${reviewOutcome}" appliquée sur ${reviewTarget.reference}. Seconde notification enregistrée (${emailSummary}).`
      });
      setReviewTarget(null);
      setReviewReason('');
      await loadOverview(adminToken);
      await onDataMutated();
    } catch (err) {
      setActionMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erreur lors de la décision de réexamen.'
      });
    } finally {
      setReviewSubmitting(false);
    }
  };

  const handleReconcileCredit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    const amt = parseFloat(creditAmount);
    if (!creditSender.trim() || isNaN(amt) || amt <= 0) {
      setActionMessage({ type: 'error', text: 'Veuillez indiquer un émetteur et un montant positif.' });
      return;
    }
    setCreditSubmitting(true);
    setActionMessage(null);
    try {
      const idempotencyKey = `reconcile-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const res = await reconcileCreditAdminApi(adminToken, {
        senderName: creditSender.trim(),
        amount: amt,
        notes: creditNotes.trim() || 'Crédit bancaire entrant réconcilié',
        idempotencyKey
      });
      setActionMessage({
        type: 'success',
        text: `Crédit entrant ${res.transaction.reference} (+${formatCurrency(amt)}) réconcilié. Nouveau solde disponible : ${formatCurrency(res.account.availableBalance)}.`
      });
      setCreditSender('');
      setCreditAmount('');
      setCreditNotes('');
      await loadOverview(adminToken);
      await onDataMutated();
    } catch (err) {
      setActionMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erreur lors de la réconciliation entrante.'
      });
    } finally {
      setCreditSubmitting(false);
    }
  };

  const handleSendTestEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setSendingTestEmail(true);
    setActionMessage(null);
    try {
      const res = await sendAdminTestEmailApi(adminToken, testEmailTarget);
      setActionMessage({
        type: res.emailLog.delivery_status === 'sent' ? 'success' : 'error',
        text:
          res.emailLog.delivery_status === 'sent'
            ? `E-mail de test envoyé à ${res.emailLog.recipient_email} via ${res.emailLog.provider}.`
            : `Statut envoi : ${res.emailLog.delivery_status} — ${res.emailLog.error_message || 'Configuration requise.'}`
      });
      await loadOverview(adminToken);
    } catch (err) {
      setActionMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Échec du test e-mail.'
      });
    } finally {
      setSendingTestEmail(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'validé':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/50';
      case 'suspendu':
        return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/50';
      case 'en_cours':
      case 'programmé':
        return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/50';
      case 'bloqué':
      case 'échoué':
        return 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800/50';
      default:
        return 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
    }
  };

  // Unauthenticated / First-run setup gate
  if (!adminToken) {
    return (
      <div id="admin-auth-gate" className="min-h-[70vh] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 md:p-8 border border-slate-200 dark:border-slate-800 shadow-xl space-y-5">
          <div className="flex justify-between items-start">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[10px] font-mono uppercase tracking-widest text-blue-600 dark:text-blue-400 font-bold">
                  Ekobanque Supervision
                </span>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {authInitialized === false
                    ? 'Initialiser l\'accès Administrateur'
                    : 'Tableau de bord Administrateur'}
                </h2>
              </div>
            </div>
            <button
              id="close-admin-auth-btn"
              onClick={onClose}
              className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {authInitialized === false
              ? 'Aucun mot de passe administrateur n\'est encore défini. Définissez votre mot de passe maître (min. 8 caractères) pour sécuriser l\'accès au contrôle des transactions et notifications.'
              : 'Authentification requise pour consulter le registre comptable, gérer les transferts suspendus, vérifier les frais et superviser les e-mails.'}
          </p>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {authError && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-xs font-semibold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {authInitialized === false ? 'Nouveau mot de passe administrateur *' : 'Mot de passe administrateur *'}
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  id="admin-password-input"
                  type="password"
                  required
                  minLength={authInitialized === false ? 8 : 1}
                  placeholder={authInitialized === false ? 'Minimum 8 caractères' : 'Saisissez votre mot de passe'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            {authInitialized === false && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Confirmer le mot de passe *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    id="admin-confirm-password-input"
                    type="password"
                    required
                    minLength={8}
                    placeholder="Confirmez le mot de passe"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            )}

            <button
              id="admin-auth-submit-btn"
              type="submit"
              disabled={authLoading || authInitialized === null}
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold rounded-2xl text-sm transition shadow-md shadow-blue-500/20"
            >
              {authLoading
                ? 'Vérification...'
                : authInitialized === false
                  ? 'Activer l\'espace Administrateur'
                  : 'Accéder au Tableau de bord'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div id="admin-dashboard-view" className="space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm">
        <div>
          <span className="text-[11px] uppercase tracking-widest text-blue-600 dark:text-blue-400 font-mono font-bold">
            Supervision Bancaire & Conformité
          </span>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
            Tableau de bord Administrateur
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Contrôle des écritures comptables, virements suspendus, frais réels et e-mails automatiques.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            id="admin-refresh-btn"
            onClick={() => loadOverview(adminToken)}
            disabled={loadingOverview}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingOverview ? 'animate-spin' : ''}`} />
            Actualiser
          </button>
          <button
            id="admin-logout-btn"
            onClick={onAdminLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 border border-red-100 dark:border-red-900/40 hover:bg-red-100 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            Verrouiller
          </button>
          <button
            id="admin-close-btn"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 transition"
          >
            Retour client
          </button>
        </div>
      </div>

      {actionMessage && (
        <div
          className={`p-4 rounded-2xl border text-xs font-semibold flex items-start justify-between gap-3 ${
            actionMessage.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300'
              : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900 text-red-700 dark:text-red-300'
          }`}
        >
          <span>{actionMessage.text}</span>
          <button onClick={() => setActionMessage(null)} className="shrink-0 opacity-70 hover:opacity-100">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {overviewError && (
        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-xs font-semibold">
          {overviewError}
        </div>
      )}

      {overview && (
        <>
          {/* KPI Summary Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-sm">
              <span className="text-[10px] font-mono uppercase text-slate-400">Solde Disponible</span>
              <p className="text-2xl font-bold font-mono text-slate-900 dark:text-white mt-1">
                {formatCurrency(overview.account.availableBalance)}
              </p>
              <p className="text-[11px] text-slate-400 font-mono mt-1 truncate">{overview.account.iban}</p>
            </div>

            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-sm">
              <span className="text-[10px] font-mono uppercase text-slate-400">Fonds Réservés / En attente</span>
              <p className="text-2xl font-bold font-mono text-amber-600 dark:text-amber-400 mt-1">
                {formatCurrency(overview.account.reservedBalance)}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">Sous contrôle ou programmés</p>
            </div>

            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-sm">
              <span className="text-[10px] font-mono uppercase text-slate-400">Transferts à examiner</span>
              <p className="text-2xl font-bold font-mono text-blue-600 dark:text-blue-400 mt-1">
                {suspendedCount}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">Dossiers suspendus / en cours</p>
            </div>

            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-sm">
              <span className="text-[10px] font-mono uppercase text-slate-400">Prestataires & Alertes</span>
              <div className="mt-1.5 space-y-1 text-xs">
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  Paiement :{' '}
                  <span className="font-mono text-blue-600 dark:text-blue-400">
                    {overview.providerStatus.stripeConfigured ? 'Stripe Connecté' : 'Registre interne (Stripe non configuré)'}
                  </span>
                </p>
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  E-mails :{' '}
                  <span className="font-mono text-blue-600 dark:text-blue-400">
                    {overview.providerStatus.emailConfigured
                      ? overview.providerStatus.emailProvider.toUpperCase()
                      : 'Clé SMTP/Resend requise'}
                  </span>
                </p>
                <p className="text-[10px] text-slate-400 truncate">
                  Admin : {overview.providerStatus.adminContactEmail}
                </p>
              </div>
            </div>
          </div>

          {/* Section Navigation */}
          <div className="flex flex-wrap gap-2 bg-white dark:bg-slate-900 p-2 rounded-2xl border border-slate-100 dark:border-slate-800">
            {[
              { id: 'transactions', label: `Transactions (${overview.transactions.length})`, icon: <CreditCard className="w-3.5 h-3.5" /> },
              { id: 'reconciliation', label: 'Réconciliation entrante', icon: <ArrowDownLeft className="w-3.5 h-3.5" /> },
              { id: 'ledger', label: `Grand Livre (${overview.ledgerEntries.length})`, icon: <BookOpen className="w-3.5 h-3.5" /> },
              { id: 'beneficiaries', label: `Bénéficiaires (${overview.beneficiaries.length})`, icon: <Users className="w-3.5 h-3.5" /> },
              { id: 'fees', label: `Frais réels (${overview.fees.length})`, icon: <FileCheck2 className="w-3.5 h-3.5" /> },
              { id: 'emails', label: `E-mails (${overview.emailLogs.length})`, icon: <Mail className="w-3.5 h-3.5" /> },
              { id: 'audit', label: `Audit (${overview.auditLogs.length})`, icon: <ShieldAlert className="w-3.5 h-3.5" /> }
            ].map((tab) => (
              <button
                key={tab.id}
                id={`admin-tab-${tab.id}`}
                onClick={() => setActiveSection(tab.id as AdminSection)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                  activeSection === tab.id
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>

          {/* 1. Transactions & Suspensions */}
          {activeSection === 'transactions' && (
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-100 dark:border-slate-800 space-y-4">
              <div className="flex flex-wrap justify-between items-center gap-3">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Toutes les transactions & Transferts suspendus
                </h3>
                <div className="flex gap-1.5">
                  {[
                    { id: 'all', label: 'Toutes' },
                    { id: 'review', label: `À vérifier (${suspendedCount})` },
                    { id: 'validated', label: 'Validées' },
                    { id: 'blocked', label: 'Bloquées / Échouées' }
                  ].map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setTxFilter(f.id as typeof txFilter)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                        txFilter === f.id
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-50 dark:bg-slate-950 text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                {filteredTransactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 space-y-3"
                  >
                    <div className="flex flex-wrap justify-between items-start gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-bold text-blue-600 dark:text-blue-400">
                            {tx.reference}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getStatusBadge(tx.status)}`}>
                            {tx.status}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">
                            {tx.provider || 'internal_ledger'}
                          </span>
                        </div>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                          {tx.senderName || 'Gérard Lopez'} → {tx.beneficiaryName || tx.name}
                        </p>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                          <span>Date : {tx.date} à {tx.time}</span>
                          {tx.recipientIban && <span className="font-mono">IBAN : {tx.recipientIban}</span>}
                          {tx.recipientEmail && <span>E-mail : {tx.recipientEmail}</span>}
                          <span>Frais réels : {tx.feeAmount ? formatCurrency(tx.feeAmount) : '0,00 €'}</span>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p className={`text-base font-bold font-mono ${tx.amount > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-white'}`}>
                          {tx.amount > 0 ? '+' : ''}{formatCurrency(tx.amount)}
                        </p>
                        <p className="text-[10px] font-mono text-slate-400">{tx.currency || 'EUR'}</p>
                      </div>
                    </div>

                    {tx.suspensionReason && (
                      <div className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900/40 text-xs text-amber-800 dark:text-amber-300">
                        <span className="font-bold">Motif enregistré :</span> {tx.suspensionReason}
                        {tx.reviewDeadline && (
                          <span className="ml-2 font-mono text-[10px]">(Échéance : {tx.reviewDeadline})</span>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-200/60 dark:border-slate-800">
                      {tx.direction === 'debit' &&
                        (tx.status === 'validé' || tx.status === 'programmé') && (
                          <button
                            id={`admin-suspend-${tx.id}-btn`}
                            onClick={() => {
                              setSuspendTarget(tx);
                              setSuspendReason('Vérification réglementaire SEPA requise avant libération');
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50 hover:bg-amber-100 transition"
                          >
                            <PauseCircle className="w-3.5 h-3.5" />
                            Suspendre & Notifier
                          </button>
                        )}

                      {(tx.status === 'suspendu' || tx.status === 'en_cours') && (
                        <button
                          id={`admin-review-${tx.id}-btn`}
                          onClick={() => {
                            setReviewTarget(tx);
                            setReviewOutcome('verified_released');
                            setReviewReason('Contrôles d\'identité et de conformité validés avec succès.');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 transition"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Décision de réexamen (24–72h)
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 2. Incoming Reconciliation */}
          {activeSection === 'reconciliation' && (
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-100 dark:border-slate-800 max-w-xl space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Réconciliation de virement entrant
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Enregistre un crédit reçu vérifié de manière atomique dans le grand livre et met à jour le solde disponible.
                </p>
              </div>
              <form onSubmit={handleReconcileCredit} className="space-y-3.5">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500">Émetteur / Origine *</label>
                  <input
                    id="admin-credit-sender-input"
                    type="text"
                    required
                    placeholder="Ex: Société Client Européen SAS"
                    value={creditSender}
                    onChange={(e) => setCreditSender(e.target.value)}
                    className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500">Montant crédité (€) *</label>
                  <input
                    id="admin-credit-amount-input"
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    placeholder="0.00"
                    value={creditAmount}
                    onChange={(e) => setCreditAmount(e.target.value)}
                    className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm font-mono font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500">Référence / Motif de réconciliation</label>
                  <input
                    id="admin-credit-notes-input"
                    type="text"
                    placeholder="Ex: Compensation SEPA SCT #84210"
                    value={creditNotes}
                    onChange={(e) => setCreditNotes(e.target.value)}
                    className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm"
                  />
                </div>
                <button
                  id="admin-credit-submit-btn"
                  type="submit"
                  disabled={creditSubmitting}
                  className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-2xl font-semibold text-sm transition"
                >
                  {creditSubmitting ? 'Enregistrement...' : 'Créditer et réconcilier le compte'}
                </button>
              </form>
            </div>
          )}

          {/* 3. Accounting Ledger */}
          {activeSection === 'ledger' && (
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-100 dark:border-slate-800 space-y-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Grand Livre Comptable (Ledger atomique)
              </h3>
              <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
                {overview.ledgerEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 flex flex-wrap justify-between items-center gap-3 text-xs"
                  >
                    <div>
                      <span className="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 font-mono font-bold text-[10px]">
                        {entry.entry_type}
                      </span>
                      <p className="font-semibold text-slate-800 dark:text-slate-200 mt-1">
                        {entry.description}
                      </p>
                      <p className="text-[10px] font-mono text-slate-400 mt-0.5">
                        {entry.created_at} · TX: {entry.transaction_id}
                      </p>
                    </div>
                    <div className="text-right font-mono">
                      <p className={`font-bold ${entry.amount_cents >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-white'}`}>
                        {entry.amount_cents >= 0 ? '+' : ''}
                        {formatCurrency(entry.amount_cents / 100)}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        Solde après : {formatCurrency(entry.balance_after_cents / 100)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. Beneficiaries */}
          {activeSection === 'beneficiaries' && (
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-100 dark:border-slate-800 space-y-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Répertoire des bénéficiaires enregistrés
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {overview.beneficiaries.map((ben) => (
                  <div
                    key={ben.id}
                    className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 space-y-1.5 text-xs"
                  >
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-sm text-slate-900 dark:text-white">
                        {ben.countryFlag} {ben.name}
                      </span>
                      <span className="font-mono text-[10px] px-2 py-0.5 bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 rounded font-bold">
                        {ben.bank}
                      </span>
                    </div>
                    <p className="font-mono text-slate-500 break-all">{ben.iban}</p>
                    <p className="text-slate-600 dark:text-slate-300">
                      E-mail : {ben.email || 'Non renseigné'}
                    </p>
                    {ben.phone && (
                      <p className="font-mono text-slate-500">Téléphone : {ben.phone}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. Real Fees */}
          {activeSection === 'fees' && (
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-100 dark:border-slate-800 space-y-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Frais bancaires et prestataire réels
              </h3>
              {overview.fees.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                  Aucun frais réel facturé sur les opérations enregistrées. Seuls les frais effectivement appliqués par un prestataire connecté apparaissent ici.
                </p>
              ) : (
                <div className="space-y-2">
                  {overview.fees.map((fee) => (
                    <div
                      key={fee.id}
                      className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 flex justify-between items-center text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white">{fee.nature}</p>
                        <p className="text-slate-500 mt-0.5">{fee.justification}</p>
                        <p className="text-[10px] font-mono text-slate-400 mt-1">
                          {fee.provider} · {fee.reference} · {fee.created_at}
                        </p>
                      </div>
                      <span className="font-bold font-mono text-slate-900 dark:text-white">
                        {formatCurrency(fee.amount_cents / 100)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 6. Email Logs & Test */}
          {activeSection === 'emails' && (
            <div className="space-y-4">
              <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-100 dark:border-slate-800 space-y-3">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Tester l'envoi d'e-mails automatiques
                </h3>
                <form onSubmit={handleSendTestEmail} className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    id="admin-test-email-input"
                    type="email"
                    required
                    value={testEmailTarget}
                    onChange={(e) => setTestEmailTarget(e.target.value)}
                    className="flex-1 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
                  />
                  <button
                    id="admin-test-email-submit-btn"
                    type="submit"
                    disabled={sendingTestEmail}
                    className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {sendingTestEmail ? 'Envoi...' : 'Envoyer e-mail test'}
                  </button>
                </form>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-100 dark:border-slate-800 space-y-3">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Journal des e-mails de notification ({overview.emailLogs.length})
                </h3>
                {overview.emailLogs.length === 0 ? (
                  <p className="text-xs text-slate-400">Aucun e-mail généré pour le moment.</p>
                ) : (
                  <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1">
                    {overview.emailLogs.map((log) => (
                      <div
                        key={log.id}
                        onClick={() => setSelectedEmailLog(log)}
                        className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 hover:border-blue-300 cursor-pointer transition space-y-1 text-xs"
                      >
                        <div className="flex flex-wrap justify-between items-center gap-2">
                          <span className="font-bold text-slate-900 dark:text-white">{log.subject}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              log.delivery_status === 'sent'
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                : log.delivery_status === 'not_configured'
                                  ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                                  : 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                            }`}
                          >
                            {log.delivery_status} ({log.provider})
                          </span>
                        </div>
                        <p className="text-slate-500">
                          À : <span className="font-mono">{log.recipient_email}</span> ({log.recipient_role}) · {log.sent_at}
                        </p>
                        {log.error_message && (
                          <p className="text-[11px] text-amber-600 dark:text-amber-400">{log.error_message}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 7. Audit Logs */}
          {activeSection === 'audit' && (
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-100 dark:border-slate-800 space-y-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Journal d'audit système & Événements prestataire
              </h3>
              <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
                {overview.auditLogs.map((aud) => (
                  <div
                    key={aud.id}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 text-xs space-y-1"
                  >
                    <div className="flex justify-between items-center gap-2">
                      <span className="font-mono font-bold text-blue-600 dark:text-blue-400">{aud.action}</span>
                      <span className="text-[10px] font-mono text-slate-400">{aud.created_at}</span>
                    </div>
                    <p className="text-slate-500">
                      Acteur : {aud.actor} · Entité : {aud.entity_type} {aud.entity_id || ''}
                    </p>
                    {aud.details_json && (
                      <p className="font-mono text-[10px] text-slate-400 break-all">{aud.details_json}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* Suspend Transfer Modal */}
      {suspendTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Suspendre le transfert {suspendTarget.reference}
              </h3>
              <button onClick={() => setSuspendTarget(null)} className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Cette action place les fonds en réserve sécurisée et déclenche automatiquement la 1ère notification e-mail (« Notification de suspension temporaire de votre transfert ») vers le destinataire et {overview?.providerStatus.adminContactEmail}.
            </p>
            <form onSubmit={handleSuspendSubmit} className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Motif réel de suspension *
                </label>
                <textarea
                  id="admin-suspend-reason-input"
                  required
                  rows={3}
                  value={suspendReason}
                  onChange={(e) => setSuspendReason(e.target.value)}
                  className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
                />
              </div>
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setSuspendTarget(null)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
                >
                  Annuler
                </button>
                <button
                  id="admin-confirm-suspend-btn"
                  type="submit"
                  disabled={suspendSubmitting}
                  className="flex-1 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
                >
                  {suspendSubmitting ? 'Traitement...' : 'Confirmer la suspension'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Review Decision Modal (24-72h) */}
      {reviewTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Résultat d'analyse (24–72h) · {reviewTarget.reference}
              </h3>
              <button onClick={() => setReviewTarget(null)} className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleReviewSubmit} className="space-y-4">
              <div className="grid grid-cols-1 gap-2">
                {[
                  {
                    id: 'verified_released',
                    label: 'A. Vérification réussie — Valider le transfert',
                    desc: 'Libère la réserve et confirme l\'exécution comptable avec e-mail de confirmation.'
                  },
                  {
                    id: 'extended',
                    label: 'B. Vérification prolongée — Délai supplémentaire',
                    desc: 'Maintient les fonds en sécurité et informe du nouveau délai réel.'
                  },
                  {
                    id: 'blocked_confirmed',
                    label: 'C. Blocage confirmé — Rejeter et rembourser',
                    desc: 'Annule le transfert et restitue intégralement le montant sur le solde disponible.'
                  }
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setReviewOutcome(opt.id as typeof reviewOutcome)}
                    className={`p-3 rounded-2xl border text-left transition ${
                      reviewOutcome === opt.id
                        ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/40'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950'
                    }`}
                  >
                    <p className="text-xs font-bold text-slate-900 dark:text-white">{opt.label}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{opt.desc}</p>
                  </button>
                ))}
              </div>

              {reviewOutcome === 'extended' && (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Délai supplémentaire réel (heures)
                  </label>
                  <input
                    type="number"
                    min="12"
                    max="168"
                    value={reviewExtendedHours}
                    onChange={(e) => setReviewExtendedHours(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Motif réel et décision documentée *
                </label>
                <textarea
                  id="admin-review-reason-input"
                  required
                  rows={3}
                  value={reviewReason}
                  onChange={(e) => setReviewReason(e.target.value)}
                  className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
                />
              </div>

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setReviewTarget(null)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
                >
                  Annuler
                </button>
                <button
                  id="admin-confirm-review-btn"
                  type="submit"
                  disabled={reviewSubmitting}
                  className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                >
                  {reviewSubmitting ? 'Validation...' : 'Enregistrer & Notifier'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Email Body Preview Modal */}
      {selectedEmailLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <div className="flex justify-between items-start gap-2">
              <div>
                <span className="text-[10px] font-mono uppercase text-blue-600 font-bold">
                  {selectedEmailLog.notification_kind} · {selectedEmailLog.delivery_status}
                </span>
                <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                  {selectedEmailLog.subject}
                </h3>
                <p className="text-xs text-slate-400 font-mono mt-0.5">
                  À : {selectedEmailLog.recipient_email}
                </p>
              </div>
              <button onClick={() => setSelectedEmailLog(null)} className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>
            <pre className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 text-xs whitespace-pre-wrap font-sans text-slate-700 dark:text-slate-200 max-h-80 overflow-y-auto">
              {selectedEmailLog.body}
            </pre>
            <button
              onClick={() => setSelectedEmailLog(null)}
              className="w-full py-2.5 bg-blue-600 text-white rounded-xl text-xs font-semibold"
            >
              Fermer
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
