/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Send, UserPlus, History, User, CreditCard, ChevronRight, Check, X,
  AlertCircle, Calendar, DollarSign, TextQuote, Lock, CheckCircle2,
  Phone, Mail, Landmark, ArrowUpRight, ArrowDownLeft, Eye, Pencil
} from 'lucide-react';
import { Beneficiary, Transfer } from '../types';
import { getBeneficiaryPhones, getCountryByCode } from '../data/europeanCountries';
import {
  formatIbanGrouped,
  getIbanCountryByCode,
  validateEuropeanIban
} from '../data/europeanIbanCountries';
import EuropeanCountrySelect from './EuropeanCountrySelect';
import EuropeanPhoneListInput, {
  PhoneDraft,
  createEmptyPhoneDraft,
  validatePhoneEntries
} from './EuropeanPhoneListInput';

export interface ExecuteTransferSubmission {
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

interface VirementsViewProps {
  beneficiaries: Beneficiary[];
  transfers: Transfer[];
  onExecuteTransfer: (payload: ExecuteTransferSubmission) => Promise<{
    transaction: import('../types').Transaction;
    transfer: Transfer;
  }>;
  onAddBeneficiary: (ben: Omit<Beneficiary, 'id'>) => Promise<void>;
  onUpdateBeneficiary: (ben: Beneficiary) => Promise<void>;
  onAddNotification: (title: string, message: string, type: 'salary' | 'payment' | 'security' | 'transfer' | 'beneficiary') => void;
  formatCurrency: (value: number) => string;
  balance: number;
}

type VirementStep = 'select_beneficiary' | 'enter_details' | 'confirm_biometrics' | 'success';

export default function VirementsView({
  beneficiaries,
  transfers,
  onExecuteTransfer,
  onAddBeneficiary,
  onUpdateBeneficiary,
  onAddNotification,
  formatCurrency,
  balance
}: VirementsViewProps) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const [activeFormTab, setActiveFormTab] = useState<'make_transfer' | 'add_beneficiary'>('make_transfer');
  
  // Virement Flow States
  const [currentStep, setCurrentStep] = useState<VirementStep>('select_beneficiary');
  const [selectedBen, setSelectedBen] = useState<Beneficiary | null>(null);
  
  // Form fields
  const [transferAmount, setTransferAmount] = useState<string>('');
  const [transferReason, setTransferReason] = useState<string>('');
  const [transferDate, setTransferDate] = useState<string>(todayIso);
  const [transferRecipientEmail, setTransferRecipientEmail] = useState<string>('');
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => `vir-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  const [isSubmittingTransfer, setIsSubmittingTransfer] = useState<boolean>(false);
  const isSubmittingTransferRef = useRef<boolean>(false);
  const [completedTransfer, setCompletedTransfer] = useState<Transfer | null>(null);
  const [formError, setFormError] = useState<string>('');
  
  // Custom manual beneficiary selection
  const [manualCountryCode, setManualCountryCode] = useState('FR');
  const [manualIban, setManualIban] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualEmail, setManualEmail] = useState('');

  // Add Beneficiary States
  const [newBen, setNewBen] = useState({
    name: '',
    countryCode: 'FR',
    iban: '',
    bank: '',
    email: ''
  });
  const [addBenIbanTouched, setAddBenIbanTouched] = useState(false);
  const [addBenSubmitAttempted, setAddBenSubmitAttempted] = useState(false);
  const [newBenPhones, setNewBenPhones] = useState<PhoneDraft[]>(() => [createEmptyPhoneDraft('FR')]);
  const [addBenPhoneSubmitAttempted, setAddBenPhoneSubmitAttempted] = useState(false);
  const [addBenError, setAddBenError] = useState('');
  const [addBenSuccess, setAddBenSuccess] = useState(false);
  const [isSavingBen, setIsSavingBen] = useState(false);

  // Consult / Edit Beneficiary Modal States
  const [viewingBen, setViewingBen] = useState<Beneficiary | null>(null);
  const [editingBen, setEditingBen] = useState<Beneficiary | null>(null);
  const [editBenForm, setEditBenForm] = useState({
    name: '',
    countryCode: 'FR',
    iban: '',
    bank: '',
    email: ''
  });
  const [editBenIbanTouched, setEditBenIbanTouched] = useState(false);
  const [editBenSubmitAttempted, setEditBenSubmitAttempted] = useState(false);
  const [editBenPhones, setEditBenPhones] = useState<PhoneDraft[]>([]);
  const [editBenPhoneSubmitAttempted, setEditBenPhoneSubmitAttempted] = useState(false);
  const [editBenError, setEditBenError] = useState('');

  // Handle transfer step progress
  const handleSelectBeneficiary = (ben: Beneficiary) => {
    setSelectedBen(ben);
    setTransferRecipientEmail(ben.email || '');
    setIdempotencyKey(`vir-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
    setFormError('');
    setCurrentStep('enter_details');
  };

  const handleManualBeneficiaryNext = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualName.trim() || !manualIban.trim()) {
      setFormError('Veuillez remplir le nom et l\'IBAN.');
      return;
    }

    const destCountry = getIbanCountryByCode(manualCountryCode);
    const ibanValidation = validateEuropeanIban(manualIban, destCountry.ibanCode);
    if (!ibanValidation.isValid) {
      setFormError(ibanValidation.error || 'IBAN européen invalide.');
      return;
    }

    // Create a temporary beneficiary object
    const tempBen: Beneficiary = {
      id: 'temp-manual',
      name: manualName.trim(),
      countryCode: destCountry.ibanCode,
      countryName: destCountry.name,
      countryFlag: destCountry.flag,
      ibanCountryCode: destCountry.ibanCode,
      iban: ibanValidation.formattedIban,
      bank: 'Banque européenne',
      email: manualEmail.trim() || undefined
    };

    setSelectedBen(tempBen);
    setTransferRecipientEmail(manualEmail.trim());
    setIdempotencyKey(`vir-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
    setFormError('');
    setCurrentStep('enter_details');
  };

  const handleEnterDetailsNext = (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = parseFloat(transferAmount);
    
    if (isNaN(amountNum) || amountNum <= 0) {
      setFormError('Veuillez saisir un montant supérieur à 0 €.');
      return;
    }
    if (amountNum > balance) {
      setFormError(`Solde insuffisant. Votre solde disponible est de ${formatCurrency(balance)}.`);
      return;
    }
    if (!transferReason.trim()) {
      setFormError('Veuillez spécifier le motif du virement.');
      return;
    }
    if (transferRecipientEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(transferRecipientEmail.trim())) {
      setFormError('L\'adresse e-mail du destinataire est invalide.');
      return;
    }

    setFormError('');
    setCurrentStep('confirm_biometrics');
  };

  // Process and finalize the transfer via backend database ledger
  const handleConfirmBiometrics = async () => {
    if (!selectedBen || isSubmittingTransfer || isSubmittingTransferRef.current) return;
    isSubmittingTransferRef.current = true;
    const amountNum = parseFloat(transferAmount);
    setIsSubmittingTransfer(true);
    setFormError('');

    try {
      const result = await onExecuteTransfer({
        beneficiaryId: selectedBen.id === 'temp-manual' ? undefined : selectedBen.id,
        beneficiaryName: selectedBen.name,
        iban: selectedBen.iban,
        countryCode: selectedBen.ibanCountryCode || selectedBen.countryCode,
        bankName: selectedBen.bank,
        recipientEmail: transferRecipientEmail.trim() || undefined,
        amount: amountNum,
        reason: transferReason.trim(),
        executionDate: transferDate,
        idempotencyKey
      });
      setCompletedTransfer(result.transfer);
      setCurrentStep('success');
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Erreur lors de l\'enregistrement du virement.'
      );
      setCurrentStep('enter_details');
    } finally {
      isSubmittingTransferRef.current = false;
      setIsSubmittingTransfer(false);
    }
  };

  // Reset transfer form
  const handleResetTransferFlow = () => {
    setSelectedBen(null);
    setTransferAmount('');
    setTransferReason('');
    setTransferDate(todayIso);
    setTransferRecipientEmail('');
    setCompletedTransfer(null);
    setManualCountryCode('FR');
    setManualIban('');
    setManualName('');
    setManualEmail('');
    setFormError('');
    setIdempotencyKey(`vir-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
    setCurrentStep('select_beneficiary');
  };

  // Add Beneficiary Form Submission
  const handleAddBenSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddBenSubmitAttempted(true);

    const destCountry = getIbanCountryByCode(newBen.countryCode);
    if (!newBen.name.trim() || !newBen.iban.trim() || !newBen.bank.trim()) {
      setAddBenError('Veuillez remplir tous les champs obligatoires.');
      return;
    }

    const ibanValidation = validateEuropeanIban(newBen.iban, destCountry.ibanCode);
    if (!ibanValidation.isValid) {
      setAddBenIbanTouched(true);
      setAddBenError(ibanValidation.error || 'L\'IBAN saisi est invalide.');
      return;
    }

    const phoneValidation = validatePhoneEntries(newBenPhones);
    if (!phoneValidation.isValid) {
      setAddBenPhoneSubmitAttempted(true);
      setAddBenError('Veuillez corriger le ou les numéros de téléphone invalides avant d\'enregistrer.');
      return;
    }

    setIsSavingBen(true);
    try {
      await onAddBeneficiary({
        name: newBen.name.trim(),
        countryCode: destCountry.ibanCode,
        countryName: destCountry.name,
        countryFlag: destCountry.flag,
        ibanCountryCode: destCountry.ibanCode,
        iban: ibanValidation.formattedIban,
        bank: newBen.bank.trim(),
        email: newBen.email.trim() || undefined,
        phone: phoneValidation.validPhones[0]?.fullNumber || undefined,
        phones: phoneValidation.validPhones
      });

      setNewBen({ name: '', countryCode: 'FR', iban: '', bank: '', email: '' });
      setAddBenIbanTouched(false);
      setAddBenSubmitAttempted(false);
      setNewBenPhones([createEmptyPhoneDraft('FR')]);
      setAddBenPhoneSubmitAttempted(false);
      setAddBenError('');
      setAddBenSuccess(true);
      setTimeout(() => setAddBenSuccess(false), 3000);
    } catch (err) {
      setAddBenError(err instanceof Error ? err.message : 'Erreur lors de l\'enregistrement du bénéficiaire.');
    } finally {
      setIsSavingBen(false);
    }
  };

  // Open Edit Beneficiary Modal
  const handleOpenEditBeneficiary = (ben: Beneficiary) => {
    const savedPhones = getBeneficiaryPhones(ben);
    const inferredCountry =
      ben.ibanCountryCode ||
      ben.countryCode ||
      ben.iban.replace(/\s+/g, '').slice(0, 2).toUpperCase() ||
      'FR';
    const resolvedCountry = getIbanCountryByCode(inferredCountry);

    setViewingBen(null);
    setEditingBen(ben);
    setEditBenForm({
      name: ben.name,
      countryCode: resolvedCountry.ibanCode,
      iban: ben.iban,
      bank: ben.bank,
      email: ben.email || ''
    });
    setEditBenIbanTouched(false);
    setEditBenSubmitAttempted(false);
    setEditBenPhones(
      savedPhones.length > 0
        ? savedPhones.map((p) => ({
            id: p.id,
            countryCode: p.countryCode,
            number: p.number
          }))
        : [createEmptyPhoneDraft('FR')]
    );
    setEditBenPhoneSubmitAttempted(false);
    setEditBenError('');
  };

  // Save Edited Beneficiary
  const handleEditBenSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBen) return;
    setEditBenSubmitAttempted(true);

    const destCountry = getIbanCountryByCode(editBenForm.countryCode);
    if (!editBenForm.name.trim() || !editBenForm.iban.trim() || !editBenForm.bank.trim()) {
      setEditBenError('Veuillez remplir tous les champs obligatoires.');
      return;
    }

    const cleanCurrent = editBenForm.iban.replace(/\s+/g, '').toUpperCase();
    const cleanOriginal = editingBen.iban.replace(/\s+/g, '').toUpperCase();
    const originalCountry = editingBen.ibanCountryCode || editingBen.countryCode || 'FR';
    const isUneditedLegacySeed =
      editingBen.id.startsWith('ben-') &&
      !editingBen.id.startsWith('ben-added-') &&
      cleanCurrent === cleanOriginal &&
      destCountry.ibanCode === originalCountry;

    const ibanValidation = validateEuropeanIban(editBenForm.iban, destCountry.ibanCode);
    if (!isUneditedLegacySeed && !ibanValidation.isValid) {
      setEditBenIbanTouched(true);
      setEditBenError(ibanValidation.error || 'L\'IBAN saisi est invalide.');
      return;
    }

    const phoneValidation = validatePhoneEntries(editBenPhones);
    if (!phoneValidation.isValid) {
      setEditBenPhoneSubmitAttempted(true);
      setEditBenError('Veuillez corriger le ou les numéros de téléphone invalides avant d\'enregistrer.');
      return;
    }

    try {
      await onUpdateBeneficiary({
        ...editingBen,
        name: editBenForm.name.trim(),
        countryCode: destCountry.ibanCode,
        countryName: destCountry.name,
        countryFlag: destCountry.flag,
        ibanCountryCode: destCountry.ibanCode,
        iban: ibanValidation.isValid ? ibanValidation.formattedIban : formatIbanGrouped(editBenForm.iban),
        bank: editBenForm.bank.trim(),
        email: editBenForm.email.trim() || undefined,
        phone: phoneValidation.validPhones[0]?.fullNumber || undefined,
        phones: phoneValidation.validPhones
      });

      onAddNotification(
        'Bénéficiaire modifié',
        `Les informations de ${editBenForm.name.trim()} ont été mises à jour.`,
        'beneficiary'
      );

      setEditingBen(null);
      setEditBenError('');
    } catch (err) {
      setEditBenError(err instanceof Error ? err.message : 'Erreur lors de la mise à jour.');
    }
  };

  const getTransferStatusColor = (status: Transfer['status']) => {
    if (status === 'Validé' || status === 'Reçu' || status === 'Envoyé') {
      return 'text-emerald-600 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/40';
    }
    if (status === 'En attente' || status === 'Programmé' || status === 'Suspendu' || status === 'En cours') {
      return 'text-amber-600 bg-amber-50 dark:text-amber-400 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-900/40';
    }
    if (status === 'Échoué') {
      return 'text-red-600 bg-red-50 dark:text-red-400 dark:bg-red-950/40 border border-red-100 dark:border-red-900/40';
    }
    if (status === 'Annulé' || status === 'Bloqué') {
      return 'text-slate-600 bg-slate-100 dark:text-slate-300 dark:bg-slate-800 border border-slate-200 dark:border-slate-700';
    }
    return 'text-blue-600 bg-blue-50 dark:text-blue-400 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/40';
  };

  return (
    <div id="virements-view" className="space-y-6 pb-24">
      {/* Header */}
      <div>
        <span className="text-xs uppercase tracking-widest text-slate-400 font-mono">Transactions externes</span>
        <h1 className="text-3xl font-sans font-bold tracking-tight text-slate-900 dark:text-white mt-1">
          Virements & Bénéficiaires
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Gérez vos comptes externes et transférez des fonds instantanément.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-100 dark:border-slate-800">
        <button
          id="tab-make-transfer-btn"
          onClick={() => setActiveFormTab('make_transfer')}
          className={`flex-1 pb-3 text-sm font-bold border-b-2 transition-all ${
            activeFormTab === 'make_transfer'
              ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
              : 'border-transparent text-slate-400 hover:text-slate-600'
          }`}
        >
          💸 Faire un virement
        </button>
        <button
          id="tab-add-ben-btn"
          onClick={() => setActiveFormTab('add_beneficiary')}
          className={`flex-1 pb-3 text-sm font-bold border-b-2 transition-all ${
            activeFormTab === 'add_beneficiary'
              ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
              : 'border-transparent text-slate-400 hover:text-slate-600'
          }`}
        >
          👤 Ajouter bénéficiaire
        </button>
      </div>

      {/* Make Transfer Panel */}
      {activeFormTab === 'make_transfer' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-100 dark:border-slate-800 shadow-sm">
            {/* Step 1: Select Beneficiary */}
            {currentStep === 'select_beneficiary' && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="space-y-4"
              >
                <div className="flex justify-between items-center">
                  <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">1. Sélectionnez un bénéficiaire</h3>
                  <button 
                    id="switch-to-add-ben-subtab-btn"
                    onClick={() => setActiveFormTab('add_beneficiary')}
                    className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
                  >
                    <UserPlus className="w-3.5 h-3.5" /> Créer un nouveau
                  </button>
                </div>

                {/* Pre-saved Beneficiary list */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-h-60 overflow-y-auto pr-1">
                  {beneficiaries.map((ben) => {
                    const destCountry = getIbanCountryByCode(ben.ibanCountryCode || ben.countryCode);
                    return (
                      <div
                        key={ben.id}
                        id={`select-ben-${ben.id}-card`}
                        onClick={() => handleSelectBeneficiary(ben)}
                        className="flex items-center gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 hover:bg-blue-50 dark:hover:bg-blue-950/30 border border-slate-100 dark:border-slate-800 hover:border-blue-200 dark:hover:border-blue-900/50 cursor-pointer transition-all group"
                      >
                        <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm shrink-0">
                          <User className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-bold text-sm text-slate-800 dark:text-slate-200 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                              {ben.name}
                            </p>
                            <span className="text-xs shrink-0" title={`${ben.countryName || destCountry.name} (${ben.ibanCountryCode || destCountry.ibanCode})`}>
                              {ben.countryFlag || destCountry.flag}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-400 font-mono mt-0.5 truncate">{ben.iban}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="relative flex py-3 items-center">
                  <div className="flex-grow border-t border-slate-100 dark:border-slate-800"></div>
                  <span className="flex-shrink mx-4 text-slate-400 text-xs font-semibold font-mono">OU Saisir manuellement</span>
                  <div className="flex-grow border-t border-slate-100 dark:border-slate-800"></div>
                </div>

                {/* Manual Form */}
                <form onSubmit={handleManualBeneficiaryNext} className="space-y-3.5">
                  {formError && (
                    <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-100 dark:border-red-900 text-red-600 dark:text-red-400 rounded-xl text-xs font-semibold">
                      {formError}
                    </div>
                  )}

                  <EuropeanCountrySelect
                    id="manual-ben-country-select"
                    value={manualCountryCode}
                    onChange={(country) => {
                      setManualCountryCode(country.ibanCode);
                      setManualIban((prev) => (prev.replace(/\s+/g, '').length <= 2 ? country.ibanCode : prev));
                      if (formError) setFormError('');
                    }}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Nom complet *</label>
                      <input
                        id="manual-ben-name-input"
                        type="text"
                        placeholder="Ex: Jean Dupont"
                        value={manualName}
                        onChange={(e) => setManualName(e.target.value)}
                        className="w-full p-3 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-blue-500 text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">IBAN de destination *</label>
                      <input
                        id="manual-ben-iban-input"
                        type="text"
                        placeholder={`Ex: ${getIbanCountryByCode(manualCountryCode).exampleIban}`}
                        value={manualIban}
                        onChange={(e) => setManualIban(e.target.value.toUpperCase())}
                        className="w-full p-3 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-blue-500 text-sm font-mono uppercase"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Adresse e-mail du destinataire</label>
                    <input
                      id="manual-ben-email-input"
                      type="email"
                      placeholder="Ex: destinataire@email.com"
                      value={manualEmail}
                      onChange={(e) => setManualEmail(e.target.value)}
                      className="w-full p-3 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-blue-500 text-sm"
                    />
                  </div>

                  <button
                    id="manual-ben-submit-btn"
                    type="submit"
                    className="w-full py-3 bg-blue-600 text-white rounded-2xl font-semibold hover:bg-blue-700 transition"
                  >
                    Suivant : Détails du virement
                  </button>
                </form>
              </motion.div>
            )}

            {/* Step 2: Enter Details */}
            {currentStep === 'enter_details' && selectedBen && (
              <motion.div 
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="space-y-4"
              >
                <div className="flex justify-between items-center">
                  <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">2. Renseignez les détails du transfert</h3>
                  <button 
                    id="back-to-select-ben-btn"
                    onClick={() => setCurrentStep('select_beneficiary')}
                    className="text-xs font-semibold text-slate-400 hover:text-slate-600 flex items-center gap-1"
                  >
                    Retour
                  </button>
                </div>

                <div className="p-3.5 bg-blue-50/50 dark:bg-blue-950/20 border border-blue-100/60 dark:border-blue-900/40 rounded-2xl flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-[10px] text-slate-400 block uppercase font-mono">Bénéficiaire sélectionné</span>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-800 dark:text-slate-200">{selectedBen.name}</span>
                      {(selectedBen.countryName || selectedBen.countryCode) && (
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                          <span>{selectedBen.countryFlag || getIbanCountryByCode(selectedBen.countryCode).flag}</span>
                          <span>{selectedBen.countryName || getIbanCountryByCode(selectedBen.countryCode).name}</span>
                          <span className="font-mono text-blue-600 dark:text-blue-400">
                            ({selectedBen.ibanCountryCode || getIbanCountryByCode(selectedBen.countryCode).ibanCode})
                          </span>
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-slate-400 font-mono block mt-0.5 break-all">{selectedBen.iban}</span>
                  </div>
                  <div className="p-2 bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 rounded-xl font-bold text-xs uppercase font-mono shadow-sm shrink-0">
                    {selectedBen.bank || 'Externe'}
                  </div>
                </div>

                <form onSubmit={handleEnterDetailsNext} className="space-y-4">
                  {formError && (
                    <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-100 dark:border-red-900 text-red-600 dark:text-red-400 rounded-xl text-xs font-semibold">
                      {formError}
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Montant du virement (€) *</label>
                    <div className="relative">
                      <DollarSign className="absolute left-3.5 top-3.5 w-5 h-5 text-blue-500" />
                      <input
                        id="transfer-amount-input"
                        type="number"
                        step="0.01"
                        required
                        placeholder="0.00"
                        value={transferAmount}
                        onChange={(e) => setTransferAmount(e.target.value)}
                        className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-blue-500 text-sm font-bold font-mono"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Motif du virement *</label>
                    <div className="relative">
                      <TextQuote className="absolute left-3.5 top-3.5 w-5 h-5 text-blue-500" />
                      <input
                        id="transfer-reason-input"
                        type="text"
                        required
                        placeholder="Ex: Facture #1283 ou Cadeau de Noël"
                        value={transferReason}
                        onChange={(e) => setTransferReason(e.target.value)}
                        className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-blue-500 text-sm"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Adresse e-mail du destinataire
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-3.5 w-5 h-5 text-blue-500" />
                      <input
                        id="transfer-recipient-email-input"
                        type="email"
                        placeholder="Ex: destinataire@email.com"
                        value={transferRecipientEmail}
                        onChange={(e) => setTransferRecipientEmail(e.target.value)}
                        className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-blue-500 text-sm"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Date d'exécution *</label>
                    <div className="relative">
                      <Calendar className="absolute left-3.5 top-3.5 w-5 h-5 text-blue-500" />
                      <input
                        id="transfer-date-input"
                        type="date"
                        required
                        value={transferDate}
                        onChange={(e) => setTransferDate(e.target.value)}
                        className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-blue-500 text-sm font-mono"
                      />
                    </div>
                  </div>

                  <button
                    id="transfer-details-submit-btn"
                    type="submit"
                    className="w-full py-3 bg-blue-600 text-white rounded-2xl font-semibold hover:bg-blue-700 transition"
                  >
                    Suivant : Valider le transfert
                  </button>
                </form>
              </motion.div>
            )}

            {/* Step 3: Biometrics Confirmation */}
            {currentStep === 'confirm_biometrics' && selectedBen && (
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="space-y-5 text-center py-4"
              >
                <div className="mx-auto p-4 bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 rounded-full w-16 h-16 flex items-center justify-center animate-pulse">
                  <Lock className="w-8 h-8" />
                </div>

                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">Validation biométrique requise</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs mx-auto">
                    Confirmez l'envoi de <span className="font-bold text-slate-900 dark:text-white">{formatCurrency(parseFloat(transferAmount))}</span> vers <span className="font-bold text-slate-900 dark:text-white">{selectedBen.name}</span>.
                  </p>
                </div>

                <div className="p-4 bg-slate-50 dark:bg-slate-950 rounded-2xl text-xs space-y-2 text-left max-w-sm mx-auto border border-slate-100 dark:border-slate-800 font-mono">
                  <div className="flex justify-between text-slate-500">
                    <span>Destinataire:</span>
                    <span className="text-slate-800 dark:text-slate-200 font-bold">{selectedBen.name}</span>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>E-mail:</span>
                    <span className="text-slate-800 dark:text-slate-200 font-bold truncate max-w-[180px]">{transferRecipientEmail || 'Non renseigné'}</span>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>IBAN:</span>
                    <span className="text-slate-800 dark:text-slate-200 font-bold truncate max-w-[180px]">{selectedBen.iban}</span>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>Motif:</span>
                    <span className="text-slate-800 dark:text-slate-200 font-bold">{transferReason}</span>
                  </div>
                  <div className="flex justify-between text-slate-500 pt-1.5 border-t border-dashed border-slate-200 dark:border-slate-800">
                    <span className="text-sm font-bold">Total à débiter:</span>
                    <span className="text-sm font-bold text-blue-600 dark:text-blue-400">{formatCurrency(parseFloat(transferAmount))}</span>
                  </div>
                </div>

                <div className="flex gap-3">
                  <button
                    id="cancel-transfer-btn"
                    type="button"
                    disabled={isSubmittingTransfer}
                    onClick={handleResetTransferFlow}
                    className="flex-1 py-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 font-semibold rounded-2xl transition text-sm"
                  >
                    Annuler
                  </button>
                  <button
                    id="confirm-transfer-submit-btn"
                    type="button"
                    disabled={isSubmittingTransfer}
                    onClick={handleConfirmBiometrics}
                    className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold rounded-2xl transition text-sm flex items-center justify-center gap-2"
                  >
                    {isSubmittingTransfer ? 'Traitement en cours...' : '⚡ Valider le virement'}
                  </button>
                </div>
              </motion.div>
            )}

            {/* Step 4: Confirmation Screen */}
            {currentStep === 'success' && selectedBen && (() => {
              const isOfficialBankConfirmed = Boolean(
                completedTransfer?.provider &&
                  completedTransfer.provider !== 'internal_ledger' &&
                  completedTransfer.providerStatus === 'settled' &&
                  (completedTransfer.status === 'Validé' || completedTransfer.status === 'Envoyé')
              );
              const isPendingOrHold =
                completedTransfer?.status === 'En attente' ||
                completedTransfer?.status === 'Suspendu' ||
                completedTransfer?.status === 'Programmé';
              const isFailed = completedTransfer?.status === 'Échoué';
              const isCancelled =
                completedTransfer?.status === 'Annulé' || completedTransfer?.status === 'Bloqué';

              return (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="space-y-5 text-center py-4"
                >
                  <div className={`mx-auto p-4 rounded-full w-20 h-20 flex items-center justify-center shadow-lg ${
                    isPendingOrHold
                      ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 shadow-amber-500/10'
                      : isFailed
                        ? 'bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 shadow-red-500/10'
                        : isCancelled
                          ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shadow-slate-500/10'
                          : isOfficialBankConfirmed
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 shadow-emerald-500/10'
                            : 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 shadow-blue-500/10'
                  }`}>
                    {isPendingOrHold || isFailed ? (
                      <AlertCircle className="w-12 h-12" />
                    ) : isCancelled ? (
                      <X className="w-12 h-12" />
                    ) : (
                      <CheckCircle2 className="w-12 h-12" />
                    )}
                  </div>

                  <div>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-wider bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/50 mb-2">
                      {isOfficialBankConfirmed
                        ? 'Confirmation prestataire bancaire'
                        : 'Traitement local — aucune connexion bancaire active'}
                    </span>
                    <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                      {isOfficialBankConfirmed
                        ? 'Virement exécuté'
                        : isPendingOrHold
                          ? 'Simulation de virement en attente'
                          : isFailed
                            ? 'Simulation de virement échouée'
                            : isCancelled
                              ? 'Simulation de virement annulée'
                              : 'Simulation de virement exécutée'}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 max-w-sm mx-auto">
                      {isOfficialBankConfirmed
                        ? 'Le prestataire bancaire a confirmé la réussite de ce transfert et son enregistrement dans votre historique.'
                        : 'Traitement local — aucune connexion bancaire active. Le solde de démonstration et l\'historique ont été mis à jour sans transfert bancaire réel.'}
                    </p>
                    {completedTransfer?.suspensionReason && (
                      <p className="text-xs text-amber-600 dark:text-amber-400 mt-2 max-w-sm mx-auto">
                        {completedTransfer.suspensionReason}
                      </p>
                    )}
                  </div>

                  {/* Professional Confirmation Summary Card */}
                  <div className="p-4 bg-slate-50 dark:bg-slate-950 rounded-2xl text-xs space-y-2.5 text-left max-w-sm mx-auto border border-slate-100 dark:border-slate-800">
                    <div className="flex justify-between items-center text-slate-500 dark:text-slate-400">
                      <span>Montant de l'opération</span>
                      <span className="text-base font-bold font-mono text-slate-900 dark:text-white">
                        {formatCurrency(completedTransfer?.amount ?? (parseFloat(transferAmount) || 0))}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-slate-500 dark:text-slate-400">
                      <span>Bénéficiaire</span>
                      <span className="font-bold text-slate-900 dark:text-slate-100 truncate max-w-[190px]">
                        {completedTransfer?.beneficiaryName || selectedBen.name}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-slate-500 dark:text-slate-400">
                      <span>Date</span>
                      <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {completedTransfer?.date || transferDate}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-slate-500 dark:text-slate-400">
                      <span>Heure</span>
                      <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {completedTransfer?.time || new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-slate-500 dark:text-slate-400">
                      <span>Référence de l'opération</span>
                      <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                        {completedTransfer?.providerTransferId || completedTransfer?.reference || 'VIR-DEMO'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-slate-500 dark:text-slate-400 pt-2 border-t border-dashed border-slate-200 dark:border-slate-800">
                      <span>Statut</span>
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getTransferStatusColor(completedTransfer?.status || 'Validé')}`}>
                        {!isOfficialBankConfirmed && !isPendingOrHold && !isFailed && !isCancelled
                          ? 'Simulation terminée'
                          : completedTransfer?.status || 'Validé'}
                      </span>
                    </div>
                  </div>

                  <button
                    id="done-transfer-btn"
                    onClick={handleResetTransferFlow}
                    className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-2xl transition"
                  >
                    Faire un autre virement
                  </button>
                </motion.div>
              );
            })()}
          </div>

          {/* Transfer History Logs */}
          <div className="space-y-4">
            <h3 className="text-lg font-bold tracking-tight text-slate-800 dark:text-slate-200 flex items-center gap-2">
              <History className="w-5 h-5 text-blue-500" /> Historique des virements
            </h3>

            <div className="space-y-3">
              {transfers.length === 0 ? (
                <div className="p-6 text-center bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl text-xs text-slate-400">
                  Aucun virement enregistré pour le moment.
                </div>
              ) : (
                transfers.map((tr) => {
                  const matchedBen = beneficiaries.find(
                    (b) => b.iban.replace(/\s+/g, '').toUpperCase() === tr.iban.replace(/\s+/g, '').toUpperCase()
                  );
                  const resolvedBank = tr.bankName || matchedBen?.bank || 'Virement SEPA';
                  const isIncoming = tr.status === 'Reçu';

                  return (
                    <div
                      key={tr.id}
                      id={`transfer-history-item-${tr.id}`}
                      className="p-4 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl shadow-sm space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <div className={`p-2.5 rounded-xl shrink-0 ${isIncoming ? 'bg-emerald-50 dark:bg-emerald-950/40' : 'bg-slate-50 dark:bg-slate-800'}`}>
                            {isIncoming ? (
                              <ArrowDownLeft className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <ArrowUpRight className="w-5 h-5 text-blue-500" />
                            )}
                          </div>
                          <div className="min-w-0 space-y-0.5">
                            <p className="font-bold text-sm text-slate-900 dark:text-white truncate">
                              {tr.beneficiaryName}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
                              <Landmark className="w-3 h-3 text-slate-400 shrink-0" />
                              <span className="font-medium">{resolvedBank}</span>
                              <span className="text-slate-300 dark:text-slate-700">·</span>
                              <span className="font-mono text-[11px] break-all">{tr.iban}</span>
                            </p>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <p className={`text-sm font-bold font-mono ${isIncoming ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-white'}`}>
                            {isIncoming ? '+' : '\u2212'}
                            {tr.amount.toLocaleString('fr-FR', {
                              style: 'currency',
                              currency: tr.currency || 'EUR',
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2
                            })}
                          </p>
                          <div className="flex items-center justify-end gap-1.5 mt-1">
                            <span className="text-[10px] font-mono text-slate-400">Démonstration</span>
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${getTransferStatusColor(tr.status)}`}>
                              {tr.status}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="truncate">
                          <span className="text-slate-400">Motif :</span>{' '}
                          <span className="font-medium text-slate-700 dark:text-slate-300">{tr.reason || 'Virement bancaire'}</span>
                        </span>
                        <div className="flex items-center gap-2 font-mono text-[10px] text-slate-400 shrink-0">
                          <span>{tr.date}{tr.time ? ` à ${tr.time}` : ''}</span>
                          <span>·</span>
                          <span className="font-semibold text-slate-500 dark:text-slate-300">{tr.reference}</span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add Beneficiary Panel */}
      {activeFormTab === 'add_beneficiary' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-100 dark:border-slate-800 shadow-sm">
            <h3 className="text-base font-bold text-slate-800 dark:text-slate-200 mb-4">Créer un bénéficiaire permanent</h3>

            <form onSubmit={handleAddBenSubmit} className="space-y-4">
              {addBenError && (
                <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-100 dark:border-red-900 text-red-600 dark:text-red-400 rounded-xl text-xs font-semibold">
                  {addBenError}
                </div>
              )}

              {addBenSuccess && (
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900 text-emerald-600 dark:text-emerald-400 rounded-xl text-xs font-semibold">
                  ✓ Bénéficiaire ajouté avec succès ! Il apparaît dans votre liste d'envoi.
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Nom complet *</label>
                <input
                  id="tab-add-ben-name-input"
                  type="text"
                  required
                  placeholder="Ex: Marie Dubois"
                  value={newBen.name}
                  onChange={(e) => setNewBen({ ...newBen, name: e.target.value })}
                  className="w-full p-3 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-blue-500 text-sm"
                />
              </div>

              <EuropeanCountrySelect
                id="tab-add-ben-country-select"
                value={newBen.countryCode}
                onChange={(country) => {
                  setNewBen((prev) => {
                    const stripped = prev.iban.replace(/\s+/g, '').toUpperCase();
                    const nextIban =
                      stripped.length <= 2 ? country.ibanCode : prev.iban;
                    return {
                      ...prev,
                      countryCode: country.ibanCode,
                      iban: nextIban
                    };
                  });
                  if (addBenError) setAddBenError('');
                }}
              />

              {(() => {
                const selectedDestCountry = getIbanCountryByCode(newBen.countryCode);
                const liveIbanCheck = validateEuropeanIban(newBen.iban, selectedDestCountry.ibanCode);
                const showIbanError =
                  (addBenIbanTouched || addBenSubmitAttempted) && !liveIbanCheck.isValid;
                const showIbanValid = newBen.iban.trim().length > 0 && liveIbanCheck.isValid;

                return (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="tab-add-ben-iban-input"
                        className="text-xs font-semibold text-slate-500 dark:text-slate-400"
                      >
                        IBAN de destination *
                      </label>
                      <span className="text-[11px] font-mono text-slate-400">
                        Préfixe {selectedDestCountry.ibanCode} · {selectedDestCountry.ibanLength} car.
                      </span>
                    </div>

                    <div className="relative">
                      <input
                        id="tab-add-ben-iban-input"
                        type="text"
                        required
                        placeholder={`Ex: ${selectedDestCountry.exampleIban}`}
                        value={newBen.iban}
                        onChange={(e) => {
                          setNewBen({ ...newBen, iban: e.target.value.toUpperCase() });
                          if (addBenError) setAddBenError('');
                        }}
                        onBlur={() => {
                          setAddBenIbanTouched(true);
                          if (newBen.iban.trim()) {
                            setNewBen((prev) => ({
                              ...prev,
                              iban: formatIbanGrouped(prev.iban)
                            }));
                          }
                        }}
                        aria-invalid={showIbanError}
                        className={`w-full p-3 pr-10 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 border rounded-xl focus:outline-none text-sm font-mono uppercase transition-colors ${
                          showIbanError
                            ? 'border-red-400 dark:border-red-500/80 focus:border-red-500'
                            : showIbanValid
                              ? 'border-emerald-400/80 dark:border-emerald-600/70 focus:border-blue-500'
                              : 'border-slate-200 dark:border-slate-800 focus:border-blue-500'
                        }`}
                      />
                      {showIbanValid && (
                        <CheckCircle2
                          className="w-4 h-4 text-emerald-500 absolute right-3.5 top-3.5 pointer-events-none"
                          aria-hidden="true"
                        />
                      )}
                      {showIbanError && (
                        <AlertCircle
                          className="w-4 h-4 text-red-500 absolute right-3.5 top-3.5 pointer-events-none"
                          aria-hidden="true"
                        />
                      )}
                    </div>

                    {showIbanError && liveIbanCheck.error && (
                      <p className="text-[11px] font-medium text-red-600 dark:text-red-400 flex items-start gap-1.5 pl-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>{liveIbanCheck.error}</span>
                      </p>
                    )}

                    {showIbanValid && (
                      <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 pl-1">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          IBAN {selectedDestCountry.flag} {selectedDestCountry.name} ({selectedDestCountry.ibanCode}) valide · Contrôle MOD-97 vérifié
                        </span>
                      </p>
                    )}
                  </div>
                );
              })()}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Établissement bancaire *</label>
                  <input
                    id="tab-add-ben-bank-input"
                    type="text"
                    required
                    placeholder="Ex: Société Générale"
                    value={newBen.bank}
                    onChange={(e) => setNewBen({ ...newBen, bank: e.target.value })}
                    className="w-full p-3 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-blue-500 text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Adresse e-mail du destinataire
                  </label>
                  <input
                    id="tab-add-ben-email-input"
                    type="email"
                    placeholder="Ex: marie@email.com"
                    value={newBen.email}
                    onChange={(e) => setNewBen({ ...newBen, email: e.target.value })}
                    className="w-full p-3 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-blue-500 text-sm"
                  />
                </div>
              </div>

              <EuropeanPhoneListInput
                entries={newBenPhones}
                onChange={(entries) => {
                  setNewBenPhones(entries);
                  if (addBenError) setAddBenError('');
                }}
                showAllErrors={addBenPhoneSubmitAttempted}
                idPrefix="tab-add-ben"
                label="Numéros de téléphone"
              />

              <button
                id="tab-add-ben-submit-btn"
                type="submit"
                disabled={isSavingBen}
                className="w-full py-3 bg-blue-600 text-white rounded-2xl font-semibold hover:bg-blue-700 disabled:opacity-60 transition shadow-md shadow-blue-500/20"
              >
                {isSavingBen ? 'Enregistrement...' : 'Enregistrer le bénéficiaire'}
              </button>
            </form>
          </div>

          {/* Current Saved Beneficiaries */}
          <div className="space-y-3">
            <h3 className="text-base font-bold text-slate-800 dark:text-slate-200 font-sans">Bénéficiaires enregistrés ({beneficiaries.length})</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {beneficiaries.map((ben) => {
                const benPhones = getBeneficiaryPhones(ben);
                const destCountry = getIbanCountryByCode(ben.ibanCountryCode || ben.countryCode);
                return (
                  <div 
                    key={ben.id}
                    className="p-4 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex justify-between items-start gap-2">
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-slate-800 dark:text-slate-200 truncate">{ben.name}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                            <span aria-hidden="true">{ben.countryFlag || destCountry.flag}</span>
                            <span>{ben.countryName || destCountry.name}</span>
                            <span className="font-mono text-blue-600 dark:text-blue-400 font-semibold">
                              ({ben.ibanCountryCode || destCountry.ibanCode})
                            </span>
                          </p>
                        </div>
                        <span className="px-2 py-0.5 bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 rounded text-[10px] font-bold uppercase font-mono shrink-0">
                          {ben.bank}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 font-mono mt-2 break-all">{ben.iban}</p>
                    </div>

                    {(ben.email || benPhones.length > 0) && (
                      <div className="flex flex-col gap-1.5 pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                        {ben.email && (
                          <span className="flex items-center gap-1.5 truncate">
                            <Mail className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                            <span className="truncate">{ben.email}</span>
                          </span>
                        )}
                        {benPhones.length > 0 && (
                          <div className="flex flex-wrap gap-x-3 gap-y-1">
                            {benPhones.map((p) => {
                              const country = getCountryByCode(p.countryCode);
                              return (
                                <span
                                  key={p.id}
                                  className="inline-flex items-center gap-1.5 font-mono tabular-nums text-slate-600 dark:text-slate-300"
                                >
                                  <span aria-hidden="true">{country.flag}</span>
                                  <span>{p.fullNumber}</span>
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <button
                        id={`view-ben-${ben.id}-btn`}
                        type="button"
                        onClick={() => setViewingBen(ben)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/70 dark:border-slate-800 transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" /> Consulter
                      </button>
                      <button
                        id={`edit-ben-${ben.id}-btn`}
                        type="button"
                        onClick={() => handleOpenEditBeneficiary(ben)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-950/70 border border-blue-200/70 dark:border-blue-800/50 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" /> Modifier
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Consult Beneficiary Modal */}
      <AnimatePresence>
        {viewingBen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setViewingBen(null)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800 p-6 z-10 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center mb-5">
                <div>
                  <span className="text-[10px] uppercase tracking-widest text-blue-600 dark:text-blue-400 font-mono font-bold">
                    Fiche bénéficiaire
                  </span>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                    {viewingBen.name}
                  </h3>
                </div>
                <button
                  id="close-view-ben-modal-btn"
                  type="button"
                  onClick={() => setViewingBen(null)}
                  className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-all"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 space-y-3 text-xs">
                  {(() => {
                    const destCountry = getIbanCountryByCode(
                      viewingBen.ibanCountryCode || viewingBen.countryCode
                    );
                    return (
                      <div className="flex justify-between items-center gap-3">
                        <span className="text-slate-400">Pays de destination</span>
                        <span className="font-bold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5">
                          <span aria-hidden="true">{viewingBen.countryFlag || destCountry.flag}</span>
                          <span>{viewingBen.countryName || destCountry.name}</span>
                          <span className="font-mono text-blue-600 dark:text-blue-400">
                            ({viewingBen.ibanCountryCode || destCountry.ibanCode})
                          </span>
                        </span>
                      </div>
                    );
                  })()}
                  <div className="flex justify-between items-center gap-3">
                    <span className="text-slate-400">Établissement bancaire</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200">{viewingBen.bank}</span>
                  </div>
                  <div className="flex justify-between items-start gap-3">
                    <span className="text-slate-400 shrink-0">IBAN</span>
                    <span className="font-bold font-mono text-slate-800 dark:text-slate-200 text-right break-all">
                      {viewingBen.iban}
                    </span>
                  </div>
                  {viewingBen.email && (
                    <div className="flex justify-between items-center gap-3">
                      <span className="text-slate-400">Adresse e-mail</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200 break-all">
                        {viewingBen.email}
                      </span>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Numéros de téléphone associés
                  </h4>
                  {(() => {
                    const phones = getBeneficiaryPhones(viewingBen);
                    if (phones.length === 0) {
                      return (
                        <p className="text-xs text-slate-400 italic p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                          Aucun numéro de téléphone enregistré pour ce bénéficiaire.
                        </p>
                      );
                    }
                    return (
                      <div className="space-y-2">
                        {phones.map((p, idx) => {
                          const country = getCountryByCode(p.countryCode);
                          return (
                            <div
                              key={p.id}
                              className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="text-lg leading-none shrink-0" aria-hidden="true">
                                  {country.flag}
                                </span>
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                                    {country.name} ({p.dialCode})
                                  </p>
                                  <p className="text-[10px] text-slate-400">
                                    Numéro {idx + 1}
                                  </p>
                                </div>
                              </div>
                              <span className="text-xs font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400 shrink-0">
                                {p.fullNumber}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setViewingBen(null)}
                    className="flex-1 py-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-2xl font-semibold text-sm transition"
                  >
                    Fermer
                  </button>
                  <button
                    id="view-ben-switch-edit-btn"
                    type="button"
                    onClick={() => handleOpenEditBeneficiary(viewingBen)}
                    className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-semibold text-sm transition flex items-center justify-center gap-2"
                  >
                    <Pencil className="w-4 h-4" /> Modifier
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Edit Beneficiary Modal */}
      <AnimatePresence>
        {editingBen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                setEditingBen(null);
                setEditBenError('');
              }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 z-10 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center mb-5">
                <div>
                  <span className="text-[10px] uppercase tracking-widest text-blue-600 dark:text-blue-400 font-mono font-bold">
                    Modification
                  </span>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                    Modifier le bénéficiaire
                  </h3>
                </div>
                <button
                  id="close-edit-ben-modal-btn"
                  type="button"
                  onClick={() => {
                    setEditingBen(null);
                    setEditBenError('');
                  }}
                  className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-all"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleEditBenSubmit} className="space-y-4">
                {editBenError && (
                  <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-100 dark:border-red-900 text-red-600 dark:text-red-400 rounded-xl text-xs font-semibold">
                    {editBenError}
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Nom complet *</label>
                  <input
                    id="edit-ben-name-input"
                    type="text"
                    required
                    value={editBenForm.name}
                    onChange={(e) => setEditBenForm({ ...editBenForm, name: e.target.value })}
                    className="w-full p-3 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-blue-500 text-sm"
                  />
                </div>

                <EuropeanCountrySelect
                  id="edit-ben-country-select"
                  value={editBenForm.countryCode}
                  onChange={(country) => {
                    setEditBenForm((prev) => {
                      const stripped = prev.iban.replace(/\s+/g, '').toUpperCase();
                      const nextIban =
                        stripped.length <= 2 ? country.ibanCode : prev.iban;
                      return {
                        ...prev,
                        countryCode: country.ibanCode,
                        iban: nextIban
                      };
                    });
                    if (editBenError) setEditBenError('');
                  }}
                />

                {(() => {
                  const selectedDestCountry = getIbanCountryByCode(editBenForm.countryCode);
                  const cleanCurrent = editBenForm.iban.replace(/\s+/g, '').toUpperCase();
                  const cleanOriginal = editingBen.iban.replace(/\s+/g, '').toUpperCase();
                  const originalCountry = editingBen.ibanCountryCode || editingBen.countryCode || 'FR';
                  const isUneditedLegacySeed =
                    editingBen.id.startsWith('ben-') &&
                    !editingBen.id.startsWith('ben-added-') &&
                    cleanCurrent === cleanOriginal &&
                    selectedDestCountry.ibanCode === originalCountry;

                  const liveIbanCheck = validateEuropeanIban(
                    editBenForm.iban,
                    selectedDestCountry.ibanCode
                  );
                  const showIbanError =
                    !isUneditedLegacySeed &&
                    (editBenIbanTouched || editBenSubmitAttempted) &&
                    !liveIbanCheck.isValid;
                  const showIbanValid =
                    editBenForm.iban.trim().length > 0 && liveIbanCheck.isValid;

                  return (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="edit-ben-iban-input"
                          className="text-xs font-semibold text-slate-500 dark:text-slate-400"
                        >
                          IBAN de destination *
                        </label>
                        <span className="text-[11px] font-mono text-slate-400">
                          Préfixe {selectedDestCountry.ibanCode} · {selectedDestCountry.ibanLength} car.
                        </span>
                      </div>
                      <div className="relative">
                        <input
                          id="edit-ben-iban-input"
                          type="text"
                          required
                          placeholder={`Ex: ${selectedDestCountry.exampleIban}`}
                          value={editBenForm.iban}
                          onChange={(e) => {
                            setEditBenForm({
                              ...editBenForm,
                              iban: e.target.value.toUpperCase()
                            });
                            if (editBenError) setEditBenError('');
                          }}
                          onBlur={() => {
                            setEditBenIbanTouched(true);
                            if (editBenForm.iban.trim()) {
                              setEditBenForm((prev) => ({
                                ...prev,
                                iban: formatIbanGrouped(prev.iban)
                              }));
                            }
                          }}
                          aria-invalid={showIbanError}
                          className={`w-full p-3 pr-10 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 border rounded-xl focus:outline-none text-sm font-mono uppercase transition-colors ${
                            showIbanError
                              ? 'border-red-400 dark:border-red-500/80 focus:border-red-500'
                              : showIbanValid
                                ? 'border-emerald-400/80 dark:border-emerald-600/70 focus:border-blue-500'
                                : 'border-slate-200 dark:border-slate-800 focus:border-blue-500'
                          }`}
                        />
                        {showIbanValid && (
                          <CheckCircle2
                            className="w-4 h-4 text-emerald-500 absolute right-3.5 top-3.5 pointer-events-none"
                            aria-hidden="true"
                          />
                        )}
                        {showIbanError && (
                          <AlertCircle
                            className="w-4 h-4 text-red-500 absolute right-3.5 top-3.5 pointer-events-none"
                            aria-hidden="true"
                          />
                        )}
                      </div>
                      {showIbanError && liveIbanCheck.error && (
                        <p className="text-[11px] font-medium text-red-600 dark:text-red-400 flex items-start gap-1.5 pl-1">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          <span>{liveIbanCheck.error}</span>
                        </p>
                      )}
                      {showIbanValid && (
                        <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 pl-1">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            IBAN {selectedDestCountry.flag} {selectedDestCountry.name} ({selectedDestCountry.ibanCode}) valide · Contrôle MOD-97 vérifié
                          </span>
                        </p>
                      )}
                    </div>
                  );
                })()}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Établissement bancaire *</label>
                    <input
                      id="edit-ben-bank-input"
                      type="text"
                      required
                      value={editBenForm.bank}
                      onChange={(e) => setEditBenForm({ ...editBenForm, bank: e.target.value })}
                      className="w-full p-3 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-blue-500 text-sm"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Adresse e-mail du destinataire
                    </label>
                    <input
                      id="edit-ben-email-input"
                      type="email"
                      value={editBenForm.email}
                      onChange={(e) => setEditBenForm({ ...editBenForm, email: e.target.value })}
                      className="w-full p-3 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-blue-500 text-sm"
                    />
                  </div>
                </div>

                <EuropeanPhoneListInput
                  entries={editBenPhones}
                  onChange={(entries) => {
                    setEditBenPhones(entries);
                    if (editBenError) setEditBenError('');
                  }}
                  showAllErrors={editBenPhoneSubmitAttempted}
                  idPrefix="edit-ben"
                  label="Numéros de téléphone"
                />

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingBen(null);
                      setEditBenError('');
                    }}
                    className="flex-1 py-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-2xl font-semibold text-sm transition"
                  >
                    Annuler
                  </button>
                  <button
                    id="edit-ben-submit-btn"
                    type="submit"
                    className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-semibold text-sm transition shadow-md shadow-blue-500/20"
                  >
                    Enregistrer les modifications
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
