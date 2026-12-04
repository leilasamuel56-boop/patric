/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Home, Send, ReceiptText, CreditCard, User, Bell,
  Lock, Fingerprint, ShieldCheck, X
} from 'lucide-react';

import { Transaction, Beneficiary, Transfer, Card, AppNotification } from './types';
import {
  changeClientPassword,
  createBeneficiaryApi,
  createCardApi,
  executeTransferApi,
  fetchBootstrap,
  loginBiometric,
  loginClient,
  markAllNotificationsReadApi,
  markNotificationReadApi,
  updateBeneficiaryApi,
  updateCardApi,
  type BootstrapPayload
} from './services/api';
import { validateEuropeanIban } from './data/europeanIbanCountries';
import {
  INITIAL_BENEFICIARIES,
  INITIAL_CARDS,
  INITIAL_NOTIFICATIONS,
  INITIAL_TRANSACTIONS,
  INITIAL_TRANSFERS
} from './data/mockData';

import HomeView from './components/HomeView';
import TransactionsView from './components/TransactionsView';
import VirementsView, { type ExecuteTransferSubmission } from './components/VirementsView';
import CartesView from './components/CartesView';
import ProfilView from './components/ProfilView';
import AdminDashboardView from './components/AdminDashboardView';

export default function App() {
  // Authentication states (tokens kept strictly in React memory)
  const [clientToken, setClientToken] = useState<string | null>(null);
  const [directAccess, setDirectAccess] = useState<boolean>(false);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [showAdminPanel, setShowAdminPanel] = useState<boolean>(false);

  const [pinCode, setPinCode] = useState('');
  const [authError, setAuthError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isBiometricsScanning, setIsBiometricsScanning] = useState(false);
  const pinRef = useRef('');
  const isLoggingInRef = useRef(false);

  // Active Tab State
  const [activeTab, setActiveTab] = useState<string>('accueil');

  // Server-backed Core Banking States
  const [balance, setBalance] = useState<number>(58000);
  const [reservedBalance, setReservedBalance] = useState<number>(0);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [cards, setCards] = useState<Card[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  // Preference Settings States
  const [darkMode, setDarkMode] = useState<boolean>(true);
  const [language, setLanguage] = useState<'FR' | 'EN'>('FR');
  const [currency, setCurrency] = useState<'EUR' | 'USD' | 'GBP'>('EUR');

  // Global details sheet state
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);

  const applyBootstrap = useCallback((data: BootstrapPayload) => {
    setBalance(data.account.availableBalance);
    setReservedBalance(data.account.reservedBalance);
    setTransactions(data.transactions);
    setTransfers(data.transfers);
    setBeneficiaries(data.beneficiaries);
    setCards(data.cards);
    setNotifications(data.notifications);
  }, []);

  const ensureFallbackDisplayData = useCallback(() => {
    setTransactions((prev) => (prev.length > 0 ? prev : INITIAL_TRANSACTIONS));
    setTransfers((prev) => (prev.length > 0 ? prev : INITIAL_TRANSFERS));
    setBeneficiaries((prev) => (prev.length > 0 ? prev : INITIAL_BENEFICIARIES));
    setCards((prev) => (prev.length > 0 ? prev : INITIAL_CARDS));
    setNotifications((prev) => (prev.length > 0 ? prev : INITIAL_NOTIFICATIONS));
  }, []);

  const refreshClientState = useCallback(async (tokenOverride?: string | null) => {
    const token = tokenOverride ?? clientToken;
    if (!token) return;
    try {
      const data = await fetchBootstrap(token);
      applyBootstrap(data);
    } catch {
      // If token expired, session will require re-auth on action
    }
  }, [clientToken, applyBootstrap]);

  const ensureBackendClientToken = useCallback(async (): Promise<string | null> => {
    if (clientToken) return clientToken;
    if (typeof window !== 'undefined' && window.location.hostname.includes('netlify')) {
      return null;
    }
    try {
      const res = await loginBiometric();
      setClientToken(res.token);
      return res.token;
    } catch {
      return null;
    }
  }, [clientToken]);

  // Synchronize Dark Mode Class on Document
  useEffect(() => {
    const root = window.document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  // Handle Passcode Input against real SQLite backend (string-safe, preserves leading zero)
  const handlePinInput = useCallback(async (num: string) => {
    const digit = String(num);
    if (!/^\d$/.test(digit)) return;
    if (pinRef.current.length >= 5 || isLoggingInRef.current) return;

    const nextPin = `${pinRef.current}${digit}`;
    pinRef.current = nextPin;
    setPinCode(nextPin);
    setAuthError('');

    if (nextPin.length === 5) {
      isLoggingInRef.current = true;
      setIsLoggingIn(true);
      try {
        const res = await loginClient(String(nextPin));
        applyBootstrap(res.bootstrap);
        setClientToken(res.token);
        setDirectAccess(true);
        pinRef.current = '';
        setPinCode('');
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Code d\'accès incorrect.';
        // On static hosts without API backend (e.g. Netlify 404), do not block access
        if (message.includes('404') || message.includes('Failed to fetch')) {
          ensureFallbackDisplayData();
          setDirectAccess(true);
          setAuthError('');
        } else {
          setAuthError(message);
        }
        pinRef.current = '';
        setPinCode('');
      } finally {
        isLoggingInRef.current = false;
        setIsLoggingIn(false);
      }
    }
  }, [applyBootstrap, ensureFallbackDisplayData]);

  const handleBackspace = useCallback(() => {
    if (isLoggingInRef.current) return;
    const nextPin = pinRef.current.slice(0, -1);
    pinRef.current = nextPin;
    setPinCode(nextPin);
    setAuthError('');
  }, []);

  // Support physical keyboard digits & Backspace on lockscreen
  useEffect(() => {
    if (clientToken || directAccess || showAdminPanel) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (/^\d$/.test(event.key)) {
        event.preventDefault();
        void handlePinInput(event.key);
      } else if (event.key === 'Backspace') {
        event.preventDefault();
        handleBackspace();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [clientToken, directAccess, showAdminPanel, handlePinInput, handleBackspace]);

  // Direct fingerprint button access: immediately opens the secured dashboard without 404 or blocking
  const handleBiometricLogin = () => {
    if (isLoggingInRef.current) return;
    setAuthError('');
    pinRef.current = '';
    setPinCode('');
    ensureFallbackDisplayData();
    setDirectAccess(true);

    // Silently obtain backend session token when Express API is available (skip on Netlify static hosting)
    if (!window.location.hostname.includes('netlify')) {
      void loginBiometric()
        .then((res) => {
          applyBootstrap(res.bootstrap);
          setClientToken(res.token);
        })
        .catch(() => {
          // Secured view is already open; ignore if backend endpoint is unavailable
        });
    }
  };

  // Logout Handler
  const handleLogout = () => {
    setClientToken(null);
    setDirectAccess(false);
    setShowAdminPanel(false);
    pinRef.current = '';
    setPinCode('');
    setAuthError('');
    setActiveTab('accueil');
    setSelectedTx(null);
  };

  // Real Backend-Backed State Actions
  const handleExecuteTransfer = async (payload: ExecuteTransferSubmission) => {
    const activeToken = await ensureBackendClientToken();

    if (activeToken) {
      const res = await executeTransferApi(activeToken, payload);
      setBalance(res.account.availableBalance);
      setReservedBalance(res.account.reservedBalance);
      setTransactions((prev) =>
        prev.some((t) => t.id === res.transaction.id) ? prev : [res.transaction, ...prev]
      );
      setTransfers((prev) =>
        prev.some((t) => t.id === res.transfer.id) ? prev : [res.transfer, ...prev]
      );
      await refreshClientState(activeToken);
      return {
        transaction: res.transaction,
        transfer: res.transfer
      };
    }

    // Fallback when running without Express backend (e.g. static preview host)
    const fallbackCountry = payload.countryCode || payload.iban.replace(/\s+/g, '').slice(0, 2).toUpperCase() || 'FR';
    const ibanValidation = validateEuropeanIban(payload.iban, fallbackCountry);
    if (!ibanValidation.isValid) {
      throw new Error(ibanValidation.error || 'IBAN européen invalide.');
    }

    const amountCents = Math.round(payload.amount * 100);
    const balanceCents = Math.round(balance * 100);
    if (amountCents <= 0 || amountCents > balanceCents) {
      throw new Error(`Solde insuffisant. Votre solde disponible est de ${formatCurrency(balance)}.`);
    }

    const now = new Date();
    const reference = `VIR-${Math.floor(100000 + Math.random() * 900000)}`;
    const txId = `tx-local-${Date.now()}`;
    const newTx: Transaction = {
      id: txId,
      name: `Virement vers ${payload.beneficiaryName}`,
      senderName: 'Gérard Lopez',
      beneficiaryName: payload.beneficiaryName,
      category: 'Virement',
      amount: -payload.amount,
      currency: 'EUR',
      feeAmount: 0,
      date: payload.executionDate || now.toISOString().slice(0, 10),
      time: now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
      status: 'validé',
      reference,
      paymentMethod: 'Virement bancaire SEPA',
      notes: payload.reason,
      recipientIban: payload.iban,
      recipientEmail: payload.recipientEmail,
      direction: 'debit',
      provider: 'internal_ledger'
    };
    const newTransfer: Transfer = {
      id: txId,
      beneficiaryName: payload.beneficiaryName,
      iban: payload.iban,
      bankName: payload.bankName || 'Banque européenne',
      amount: payload.amount,
      currency: 'EUR',
      reason: payload.reason,
      date: newTx.date,
      time: newTx.time,
      status: 'Validé',
      reference,
      recipientEmail: payload.recipientEmail,
      feeAmount: 0
    };

    setBalance((balanceCents - amountCents) / 100);
    setTransactions((prev) => [newTx, ...prev]);
    setTransfers((prev) => [newTransfer, ...prev]);

    return {
      transaction: newTx,
      transfer: newTransfer
    };
  };

  const handleAddBeneficiary = async (newBen: Omit<Beneficiary, 'id'>) => {
    const activeToken = await ensureBackendClientToken();
    if (!activeToken) {
      const localBen: Beneficiary = {
        ...newBen,
        id: `ben-added-${Date.now()}`
      };
      setBeneficiaries((prev) => [localBen, ...prev]);
      return;
    }
    const res = await createBeneficiaryApi(activeToken, newBen);
    setBeneficiaries((prev) => [res.beneficiary, ...prev]);
    await refreshClientState(activeToken);
  };

  const handleUpdateBeneficiary = async (updatedBen: Beneficiary) => {
    const activeToken = await ensureBackendClientToken();
    if (!activeToken) {
      setBeneficiaries((prev) => prev.map((b) => (b.id === updatedBen.id ? updatedBen : b)));
      return;
    }
    const res = await updateBeneficiaryApi(activeToken, updatedBen);
    setBeneficiaries((prev) => prev.map((b) => (b.id === res.beneficiary.id ? res.beneficiary : b)));
  };

  const handleAddNewCard = async (newCard: Card) => {
    const activeToken = await ensureBackendClientToken();
    if (!activeToken) {
      setCards((prev) => [...prev, newCard]);
      return;
    }
    const res = await createCardApi(activeToken, newCard);
    setCards((prev) => [...prev, res.card]);
  };

  const handleUpdateCardSettings = async (cardId: string, settings: Partial<Card>) => {
    const activeToken = await ensureBackendClientToken();
    setCards((prev) => prev.map((c) => (c.id === cardId ? { ...c, ...settings } : c)));
    if (!activeToken) return;
    try {
      const res = await updateCardApi(activeToken, cardId, settings);
      setCards((prev) => prev.map((c) => (c.id === cardId ? res.card : c)));
    } catch {
      await refreshClientState(activeToken);
    }
  };

  const handleAddNotification = (
    title: string,
    message: string,
    type: 'salary' | 'payment' | 'security' | 'transfer' | 'beneficiary'
  ) => {
    const newNotif: AppNotification = {
      id: `notif-local-${Date.now()}`,
      title,
      message,
      date: new Date().toISOString().slice(0, 10),
      time: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
      read: false,
      type
    };
    setNotifications((prev) => [newNotif, ...prev]);
  };

  const handleMarkNotificationRead = async (notifId: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === notifId ? { ...n, read: true } : n)));
    if (clientToken && !notifId.startsWith('notif-local-')) {
      await markNotificationReadApi(clientToken, notifId).catch(() => undefined);
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    if (clientToken) {
      await markAllNotificationsReadApi(clientToken).catch(() => undefined);
    }
  };

  const handleChangePassword = async (oldPassword: string, newPassword: string) => {
    const activeToken = await ensureBackendClientToken();
    if (!activeToken) {
      throw new Error('Session expirée.');
    }
    await changeClientPassword(activeToken, oldPassword, newPassword);
  };

  // Currency Converter formatter
  const formatCurrency = (value: number) => {
    let rate = 1;
    let code = 'EUR';

    if (currency === 'USD') {
      rate = 1.09;
      code = 'USD';
    } else if (currency === 'GBP') {
      rate = 0.85;
      code = 'GBP';
    }

    const convertedValue = value * rate;
    return convertedValue.toLocaleString('fr-FR', {
      style: 'currency',
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case 'accueil':
        return (
          <HomeView
            onNavigate={(tab) => {
              setActiveTab(tab);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            transactions={transactions}
            onOpenTransactionDetails={(tx) => setSelectedTx(tx)}
            cards={cards}
            beneficiaries={beneficiaries}
            onAddBeneficiary={handleAddBeneficiary}
            onAddNotification={handleAddNotification}
            formatCurrency={formatCurrency}
            balance={balance}
            reservedBalance={reservedBalance}
          />
        );
      case 'virements':
        return (
          <VirementsView
            beneficiaries={beneficiaries}
            transfers={transfers}
            onExecuteTransfer={handleExecuteTransfer}
            onAddBeneficiary={handleAddBeneficiary}
            onUpdateBeneficiary={handleUpdateBeneficiary}
            onAddNotification={handleAddNotification}
            formatCurrency={formatCurrency}
            balance={balance}
          />
        );
      case 'transactions':
        return (
          <TransactionsView
            transactions={transactions}
            onOpenTransactionDetails={(tx) => setSelectedTx(tx)}
            selectedTransaction={selectedTx}
            onCloseTransactionDetails={() => setSelectedTx(null)}
            formatCurrency={formatCurrency}
          />
        );
      case 'cartes':
        return (
          <CartesView
            cards={cards}
            transactions={transactions}
            onUpdateCardSettings={handleUpdateCardSettings}
            onAddNewCard={handleAddNewCard}
            onAddNotification={handleAddNotification}
            formatCurrency={formatCurrency}
          />
        );
      case 'profil':
        return (
          <ProfilView
            notifications={notifications}
            onMarkNotificationRead={handleMarkNotificationRead}
            onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
            darkMode={darkMode}
            onToggleDarkMode={() => setDarkMode(!darkMode)}
            language={language}
            onChangeLanguage={setLanguage}
            currency={currency}
            onChangeCurrency={setCurrency}
            onLogout={handleLogout}
            onChangePassword={handleChangePassword}
            onAddNotification={handleAddNotification}
            formatCurrency={formatCurrency}
          />
        );
      default:
        return null;
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;
  const isAuthenticated = Boolean(clientToken) || directAccess;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#070b14] text-slate-900 dark:text-slate-100 transition-colors duration-500 font-sans antialiased selection:bg-blue-500/30">
      {/* Background ambient radial gradients */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute -left-1/4 -top-1/4 w-1/2 h-1/2 bg-blue-600/5 dark:bg-blue-500/5 rounded-full blur-[120px]"></div>
        <div className="absolute -right-1/4 -bottom-1/4 w-1/2 h-1/2 bg-indigo-600/5 dark:bg-indigo-500/5 rounded-full blur-[120px]"></div>
      </div>

      {showAdminPanel ? (
        <div className="relative z-20 w-full max-w-6xl mx-auto px-4 md:px-6 pt-6 min-h-screen">
          <AdminDashboardView
            adminToken={adminToken}
            onAdminAuthenticated={(token) => setAdminToken(token)}
            onAdminLogout={() => setAdminToken(null)}
            onDataMutated={refreshClientState}
            onClose={() => setShowAdminPanel(false)}
            formatCurrency={formatCurrency}
          />
        </div>
      ) : (
        <AnimatePresence mode="wait">
          {!isAuthenticated ? (
            /* Lockscreen portal */
            <motion.div
              key="lockscreen"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex flex-col justify-between bg-slate-950 text-white p-6 md:p-8 overflow-y-auto"
            >
              {/* Header / Brand */}
              <div className="flex justify-between items-center max-w-md mx-auto w-full pt-4">
                <span className="font-mono text-sm tracking-widest font-extrabold text-blue-400">EKO BANQUE — DÉMONSTRATION</span>
                <button
                  id="lockscreen-admin-btn"
                  type="button"
                  onClick={() => setShowAdminPanel(true)}
                  className="text-[10px] uppercase font-mono tracking-wider px-2.5 py-1 bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/30 rounded-full text-blue-300 inline-flex items-center gap-1 transition"
                >
                  <ShieldCheck className="w-3 h-3" />
                  Administration
                </button>
              </div>

              {/* Middle lock block */}
              <div className="max-w-xs mx-auto w-full text-center space-y-6 my-auto">
                <div className="relative inline-block">
                  <div className="absolute -inset-1 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-full blur opacity-45 animate-pulse"></div>
                  <div className="relative p-5 bg-slate-900 border border-slate-800 rounded-full text-blue-400">
                    <Lock className="w-8 h-8" />
                  </div>
                </div>

                <div>
                  <h1 className="text-2xl font-bold tracking-tight">Espace Sécurisé</h1>
                  <p className="text-xs text-slate-400 mt-1.5">
                    Saisissez votre code PIN client pour accéder à la gestion de votre compte Gérard Lopez.
                  </p>
                </div>

                {/* Enter PIN dots indicator */}
                <div className="flex justify-center gap-4 py-3">
                  {[0, 1, 2, 3, 4].map((dot) => (
                    <div
                      key={dot}
                      className={`w-3.5 h-3.5 rounded-full border-2 border-blue-500/60 transition-all ${
                        pinCode.length > dot
                          ? 'bg-blue-500 shadow-[0_0_10px_#3b82f6]'
                          : 'bg-transparent'
                      }`}
                    />
                  ))}
                </div>

                {authError && (
                  <motion.p
                    initial={{ opacity: 0, y: -5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-xs font-semibold text-red-400 font-mono"
                  >
                    {authError}
                  </motion.p>
                )}

                {/* Keypad Panel */}
                <div className="grid grid-cols-3 gap-3.5 max-w-[260px] mx-auto pt-2">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
                    <motion.button
                      key={num}
                      id={`keypad-${num}-btn`}
                      type="button"
                      whileTap={{ scale: 0.9 }}
                      disabled={isLoggingIn}
                      onClick={() => handlePinInput(num)}
                      className="w-14 h-14 rounded-full bg-slate-900/60 hover:bg-slate-900 border border-slate-800/80 hover:border-slate-700 font-bold text-lg flex items-center justify-center transition-all shadow-inner font-mono"
                    >
                      {num}
                    </motion.button>
                  ))}

                  <motion.button
                    id="keypad-backspace-btn"
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    onClick={handleBackspace}
                    className="w-14 h-14 rounded-full bg-slate-950 border border-transparent font-bold text-sm flex items-center justify-center text-slate-400 hover:text-white transition-all font-mono"
                  >
                    Retour
                  </motion.button>

                  <motion.button
                    id="keypad-0-btn"
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    disabled={isLoggingIn}
                    onClick={() => handlePinInput('0')}
                    className="w-14 h-14 rounded-full bg-slate-900/60 hover:bg-slate-900 border border-slate-800/80 hover:border-slate-700 font-bold text-lg flex items-center justify-center transition-all shadow-inner font-mono"
                  >
                    0
                  </motion.button>

                  <motion.button
                    id="keypad-biometrics-btn"
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    onClick={handleBiometricLogin}
                    className="w-14 h-14 rounded-full bg-blue-950/40 border border-blue-900/40 text-blue-400 hover:bg-blue-950 hover:text-blue-300 flex items-center justify-center transition-all shadow-md shadow-blue-500/5"
                  >
                    <Fingerprint className="w-6 h-6" />
                  </motion.button>
                </div>
              </div>

              {/* Lockscreen footer */}
              <div className="max-w-md mx-auto w-full text-center text-[10px] text-slate-500 font-mono pb-4">
                {isBiometricsScanning ? (
                  <div className="flex items-center justify-center gap-2 text-blue-400 font-semibold animate-pulse">
                    <Fingerprint className="w-4 h-4 animate-bounce" /> Scan biométrique Face ID en cours...
                  </div>
                ) : (
                  'AUTHENTIFICATION SERVEUR SÉCURISÉE'
                )}
              </div>
            </motion.div>
          ) : (
            /* Real logged in dashboard */
            <motion.div
              key="dashboard"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="relative z-10 w-full max-w-5xl mx-auto px-4 md:px-6 pt-6 min-h-screen"
            >
              {/* Top Micro-Bar */}
              <div className="flex justify-between items-center py-2.5 mb-4 border-b border-slate-100 dark:border-slate-800/60">
                <span className="font-mono text-xs font-bold tracking-widest text-slate-400">
                  EKO BANQUE — DÉMONSTRATION
                </span>

                <div className="flex items-center gap-2.5">
                  <button
                    id="nav-to-admin-btn"
                    onClick={() => setShowAdminPanel(true)}
                    className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 transition-all inline-flex items-center gap-1.5 text-xs font-semibold"
                  >
                    <ShieldCheck className="w-4 h-4 text-blue-500" />
                    <span className="hidden sm:inline">Administration</span>
                  </button>

                  <button
                    id="nav-to-notifs-btn"
                    onClick={() => setActiveTab('profil')}
                    className="relative p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-blue-500 transition-all flex items-center"
                  >
                    <Bell className="w-4 h-4" />
                    {unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 w-4.5 h-4.5 bg-red-600 text-white font-bold font-mono text-[9px] rounded-full flex items-center justify-center border border-white dark:border-slate-950">
                        {unreadCount}
                      </span>
                    )}
                  </button>
                </div>
              </div>

              {/* Multi-Screen Tab Content */}
              <motion.main
                key={activeTab}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: 'easeOut' }}
              >
                {renderTabContent()}
              </motion.main>

              {/* Bottom floating premium blur navbar */}
              <div className="fixed bottom-5 left-0 right-0 z-40 px-4 max-w-md mx-auto pointer-events-none">
                <nav className="pointer-events-auto h-16 rounded-2xl bg-white/85 dark:bg-slate-900/80 backdrop-blur-xl border border-slate-200/60 dark:border-slate-800/60 shadow-xl dark:shadow-black/50 px-3 flex items-center justify-between">
                  {[
                    { id: 'accueil', icon: <Home className="w-5 h-5" />, label: 'Accueil' },
                    { id: 'virements', icon: <Send className="w-5 h-5" />, label: 'Virements' },
                    { id: 'transactions', icon: <ReceiptText className="w-5 h-5" />, label: 'Transactions' },
                    { id: 'cartes', icon: <CreditCard className="w-5 h-5" />, label: 'Cartes' },
                    { id: 'profil', icon: <User className="w-5 h-5" />, label: 'Profil' }
                  ].map((tab) => {
                    const isActive = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        id={`nav-${tab.id}-btn`}
                        onClick={() => {
                          setActiveTab(tab.id);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="flex flex-col items-center justify-center flex-1 py-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-all relative group"
                      >
                        {isActive && (
                          <motion.div
                            layoutId="nav-pill"
                            className="absolute inset-0 bg-blue-500/10 dark:bg-blue-500/15 rounded-xl -z-10 mx-1.5"
                            transition={{ type: 'spring', stiffness: 350, damping: 28 }}
                          />
                        )}

                        <div className={`transition-transform duration-300 ${isActive ? 'text-blue-600 dark:text-blue-400 scale-110' : 'group-hover:scale-105'}`}>
                          {tab.icon}
                        </div>
                        <span className={`text-[9px] mt-1 font-semibold ${isActive ? 'text-blue-600 dark:text-blue-400 font-bold' : 'text-slate-400 dark:text-slate-500'}`}>
                          {tab.label}
                        </span>
                      </button>
                    );
                  })}
                </nav>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      )}

      {/* Detail transactions pop-up modal shared globally */}
      <AnimatePresence>
        {selectedTx && activeTab !== 'transactions' && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedTx(null)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 30 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 30 }}
              className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800 z-10"
            >
              <div className="bg-gradient-to-br from-slate-900 via-[#0d1527] to-slate-900 p-6 text-white text-center relative">
                <button
                  id="close-shared-tx-details-btn"
                  onClick={() => setSelectedTx(null)}
                  className="absolute right-4 top-4 p-2 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 text-slate-300"
                >
                  <X className="w-4 h-4" />
                </button>

                <h3 className="text-lg font-bold tracking-tight text-white">{selectedTx.name}</h3>
                <p className="text-3xl font-mono font-bold mt-2 text-white">
                  {selectedTx.amount > 0 ? '+' : '\u2212'}
                  {formatCurrency(Math.abs(selectedTx.amount))}
                </p>
                <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border mt-3 font-mono ${
                  selectedTx.status === 'suspendu' || selectedTx.status === 'en_attente' || selectedTx.status === 'programmé' || selectedTx.status === 'en_cours'
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                    : selectedTx.status === 'bloqué' || selectedTx.status === 'échoué' || selectedTx.status === 'annulé'
                      ? 'bg-red-500/20 text-red-300 border-red-500/30'
                      : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                }`}>
                  {selectedTx.status === 'validé'
                    ? 'Validé'
                    : selectedTx.status === 'en_attente' || selectedTx.status === 'programmé' || selectedTx.status === 'suspendu' || selectedTx.status === 'en_cours'
                      ? 'En attente'
                      : selectedTx.status === 'échoué'
                        ? 'Échoué'
                        : selectedTx.status === 'annulé' || selectedTx.status === 'bloqué'
                          ? 'Annulé'
                          : selectedTx.status}
                </div>
              </div>

              <div className="p-6 space-y-4 text-slate-800 dark:text-slate-100 max-h-[60vh] overflow-y-auto">
                <div className="grid grid-cols-2 gap-y-4 gap-x-2 text-xs">
                  {selectedTx.senderName && (
                    <div>
                      <span className="text-slate-400 block mb-0.5">Expéditeur</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">{selectedTx.senderName}</span>
                    </div>
                  )}

                  {selectedTx.beneficiaryName && (
                    <div>
                      <span className="text-slate-400 block mb-0.5">Bénéficiaire</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">{selectedTx.beneficiaryName}</span>
                    </div>
                  )}

                  <div>
                    <span className="text-slate-400 block mb-0.5">Catégorie</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200">{selectedTx.category}</span>
                  </div>

                  <div>
                    <span className="text-slate-400 block mb-0.5">Mode de paiement</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200">{selectedTx.paymentMethod}</span>
                  </div>

                  <div>
                    <span className="text-slate-400 block mb-0.5">Date et Heure</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200">{selectedTx.date} à {selectedTx.time}</span>
                  </div>

                  <div>
                    <span className="text-slate-400 block mb-0.5">Référence</span>
                    <span className="font-bold font-mono text-slate-800 dark:text-slate-200">{selectedTx.reference}</span>
                  </div>

                  <div>
                    <span className="text-slate-400 block mb-0.5">Devise & Frais</span>
                    <span className="font-bold font-mono text-slate-800 dark:text-slate-200">
                      {selectedTx.currency || 'EUR'} · {selectedTx.feeAmount ? formatCurrency(selectedTx.feeAmount) : '0,00 €'}
                    </span>
                  </div>

                  {selectedTx.recipientIban && (
                    <div className="col-span-2">
                      <span className="text-slate-400 block mb-0.5">IBAN</span>
                      <span className="font-bold font-mono text-slate-800 dark:text-slate-200 break-all">{selectedTx.recipientIban}</span>
                    </div>
                  )}

                  {selectedTx.recipientEmail && (
                    <div className="col-span-2">
                      <span className="text-slate-400 block mb-0.5">E-mail destinataire</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200 break-all">{selectedTx.recipientEmail}</span>
                    </div>
                  )}

                  {selectedTx.suspensionReason && (
                    <div className="col-span-2 bg-amber-50 dark:bg-amber-950/30 p-3 rounded-xl border border-amber-200 dark:border-amber-900/50 text-amber-800 dark:text-amber-300">
                      <span className="text-[10px] font-mono block mb-1 font-bold uppercase">Motif réel enregistré</span>
                      {selectedTx.suspensionReason}
                    </div>
                  )}

                  {selectedTx.notes && (
                    <div className="col-span-2 bg-slate-50 dark:bg-slate-950 p-3 rounded-xl border border-slate-100 dark:border-slate-800 text-slate-600 dark:text-slate-400 italic">
                      <span className="text-[10px] text-slate-400 font-mono block not-italic mb-1 font-bold uppercase">Note</span>
                      "{selectedTx.notes}"
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex gap-3">
                  <button
                    id="shared-tx-close-btn"
                    onClick={() => setSelectedTx(null)}
                    className="w-full py-3 bg-blue-600 text-white font-semibold rounded-2xl text-xs transition"
                  >
                    Fermer le reçu
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
