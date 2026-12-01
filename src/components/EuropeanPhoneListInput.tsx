/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  ChevronDown,
  Search,
  Check,
  Trash2,
  X,
  AlertCircle,
  CheckCircle2
} from 'lucide-react';
import { BeneficiaryPhone } from '../types';
import {
  EUROPEAN_COUNTRIES,
  EuropeanCountry,
  getCountryByCode,
  searchEuropeanCountries,
  validateEuropeanPhone
} from '../data/europeanCountries';

export interface PhoneDraft {
  id: string;
  countryCode: string;
  number: string;
}

export function createEmptyPhoneDraft(countryCode = 'FR'): PhoneDraft {
  return {
    id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    countryCode,
    number: ''
  };
}

export interface ValidateEntriesResult {
  isValid: boolean;
  errorsById: Record<string, string>;
  validPhones: BeneficiaryPhone[];
}

export function validatePhoneEntries(entries: PhoneDraft[]): ValidateEntriesResult {
  const errorsById: Record<string, string> = {};
  const validPhones: BeneficiaryPhone[] = [];

  if (entries.length === 0) {
    return { isValid: true, errorsById, validPhones };
  }

  entries.forEach((entry) => {
    const trimmed = entry.number.trim();

    // If there is only a single row and it is left blank, treat phone as optional
    if (entries.length === 1 && trimmed === '') {
      return;
    }

    if (trimmed === '') {
      errorsById[entry.id] = 'Veuillez saisir un numéro ou supprimer cette ligne.';
      return;
    }

    const result = validateEuropeanPhone(entry.countryCode, trimmed);
    if (!result.isValid) {
      errorsById[entry.id] = result.error || 'Numéro de téléphone invalide.';
      return;
    }

    const country = getCountryByCode(entry.countryCode);
    validPhones.push({
      id: entry.id,
      countryCode: country.code,
      dialCode: country.dialCode,
      number: result.formattedNational,
      fullNumber: result.fullInternational
    });
  });

  return {
    isValid: Object.keys(errorsById).length === 0,
    errorsById,
    validPhones
  };
}

interface EuropeanPhoneRowProps {
  entry: PhoneDraft;
  index: number;
  totalRows: number;
  error?: string;
  showError: boolean;
  idPrefix: string;
  onChangeCountry: (id: string, countryCode: string) => void;
  onChangeNumber: (id: string, value: string) => void;
  onBlurNumber: (id: string) => void;
  onRemove: (id: string) => void;
}

function EuropeanPhoneRow({
  entry,
  index,
  totalRows,
  error,
  showError,
  idPrefix,
  onChangeCountry,
  onChangeNumber,
  onBlurNumber,
  onRemove
}: EuropeanPhoneRowProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedCountry: EuropeanCountry = getCountryByCode(entry.countryCode);
  const filteredCountries = searchEuropeanCountries(searchQuery);

  const trimmed = entry.number.trim();
  const validation = trimmed ? validateEuropeanPhone(entry.countryCode, trimmed) : null;
  const isRowValid = Boolean(validation?.isValid);
  const hasVisibleError = showError && Boolean(error);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      // Focus search input cleanly when dropdown opens
      const timer = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 20);
      return () => clearTimeout(timer);
    } else {
      setSearchQuery('');
    }
  }, [isOpen]);

  return (
    <div ref={containerRef} className="space-y-1.5 relative">
      <div className="flex items-stretch gap-2">
        {/* Combined Country Selector + Number Input */}
        <div
          className={`flex-1 min-w-0 flex items-stretch rounded-xl border transition-colors bg-slate-50 dark:bg-slate-950 ${
            hasVisibleError
              ? 'border-red-400 dark:border-red-500/80 focus-within:border-red-500'
              : isRowValid
                ? 'border-emerald-400/80 dark:border-emerald-600/70 focus-within:border-blue-500'
                : 'border-slate-200 dark:border-slate-800 focus-within:border-blue-500'
          }`}
        >
          {/* European Country Selector Button */}
          <button
            id={`${idPrefix}-country-btn-${index}`}
            type="button"
            aria-haspopup="listbox"
            aria-expanded={isOpen}
            aria-label={`Indicatif pays (${selectedCountry.name} ${selectedCountry.dialCode})`}
            onClick={() => setIsOpen((prev) => !prev)}
            className="shrink-0 flex items-center gap-1.5 px-3 py-3 border-r border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 hover:bg-blue-50/70 dark:hover:bg-blue-950/30 rounded-l-xl transition-colors focus:outline-none"
          >
            <span className="text-lg leading-none select-none" aria-hidden="true">
              {selectedCountry.flag}
            </span>
            <span className="text-xs font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400">
              {selectedCountry.dialCode}
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-150 ${
                isOpen ? 'rotate-180 text-blue-500' : ''
              }`}
            />
          </button>

          {/* Local / National Phone Input */}
          <div className="relative flex-1 min-w-0 flex items-center">
            <input
              id={`${idPrefix}-phone-input-${index}`}
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              placeholder={selectedCountry.placeholder}
              value={entry.number}
              onChange={(e) => onChangeNumber(entry.id, e.target.value)}
              onBlur={() => onBlurNumber(entry.id)}
              aria-label={`Numéro de téléphone ${index + 1} (${selectedCountry.name})`}
              aria-invalid={hasVisibleError}
              className="w-full min-w-0 py-3 pl-3 pr-9 bg-transparent text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none text-sm font-mono tabular-nums"
            />

            {isRowValid && !hasVisibleError && (
              <CheckCircle2
                className="w-4 h-4 text-emerald-500 absolute right-3 pointer-events-none"
                aria-hidden="true"
              />
            )}
            {hasVisibleError && (
              <AlertCircle
                className="w-4 h-4 text-red-500 absolute right-3 pointer-events-none"
                aria-hidden="true"
              />
            )}
          </div>
        </div>

        {/* Delete / Clear Number Action */}
        {(totalRows > 1 || trimmed !== '') && (
          <button
            id={`${idPrefix}-remove-phone-btn-${index}`}
            type="button"
            onClick={() => onRemove(entry.id)}
            title={totalRows > 1 ? 'Supprimer ce numéro' : 'Effacer ce numéro'}
            aria-label={totalRows > 1 ? `Supprimer le numéro ${index + 1}` : 'Effacer le numéro'}
            className="shrink-0 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 hover:border-red-200 dark:hover:border-red-900/60 transition-colors flex items-center justify-center"
          >
            {totalRows > 1 ? <Trash2 className="w-4 h-4" /> : <X className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Inline Validation Error */}
      {hasVisibleError && error && (
        <p className="text-[11px] font-medium text-red-600 dark:text-red-400 flex items-start gap-1.5 pl-1">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </p>
      )}

      {/* Searchable European Country Dropdown Popover */}
      {isOpen && (
        <div
          role="listbox"
          aria-label="Sélectionner un pays européen"
          className="absolute left-0 right-0 sm:right-auto sm:w-80 top-full mt-1.5 z-50 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden"
        >
          {/* Search Input Header */}
          <div className="p-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
              <input
                ref={searchInputRef}
                id={`${idPrefix}-country-search-${index}`}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher pays ou indicatif (+33)..."
                className="w-full pl-9 pr-8 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Effacer la recherche"
                  className="absolute right-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <p className="text-[10px] text-slate-400 mt-1.5 px-1">
              {filteredCountries.length} {filteredCountries.length > 1 ? 'pays européens disponibles' : 'pays européen disponible'}
            </p>
          </div>

          {/* Scrollable Countries List */}
          <div className="max-h-60 overflow-y-auto divide-y divide-slate-50 dark:divide-slate-800/60">
            {filteredCountries.length === 0 ? (
              <div className="py-6 px-4 text-center text-xs text-slate-400">
                Aucun pays européen ne correspond à « {searchQuery} ».
              </div>
            ) : (
              filteredCountries.map((country) => {
                const isSelected = country.code === entry.countryCode;
                return (
                  <button
                    key={country.code}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChangeCountry(entry.id, country.code);
                      setIsOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs transition-colors ${
                      isSelected
                        ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-semibold'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-base leading-none shrink-0" aria-hidden="true">
                        {country.flag}
                      </span>
                      <span className="truncate">{country.name}</span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`font-mono tabular-nums font-semibold ${
                          isSelected
                            ? 'text-blue-600 dark:text-blue-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {country.dialCode}
                      </span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface EuropeanPhoneListInputProps {
  entries: PhoneDraft[];
  onChange: (entries: PhoneDraft[]) => void;
  showAllErrors?: boolean;
  idPrefix?: string;
  label?: string;
}

export default function EuropeanPhoneListInput({
  entries,
  onChange,
  showAllErrors = false,
  idPrefix = 'ben',
  label = 'Numéros de téléphone (Europe)'
}: EuropeanPhoneListInputProps) {
  const [touchedIds, setTouchedIds] = useState<Record<string, boolean>>({});
  const validation = validatePhoneEntries(entries);

  const handleChangeCountry = (id: string, countryCode: string) => {
    onChange(
      entries.map((entry) =>
        entry.id === id ? { ...entry, countryCode } : entry
      )
    );
  };

  const handleChangeNumber = (id: string, value: string) => {
    onChange(
      entries.map((entry) =>
        entry.id === id ? { ...entry, number: value } : entry
      )
    );
  };

  const handleBlurNumber = (id: string) => {
    setTouchedIds((prev) => ({ ...prev, [id]: true }));
    const target = entries.find((e) => e.id === id);
    if (!target || !target.number.trim()) return;

    const res = validateEuropeanPhone(target.countryCode, target.number);
    if (res.isValid && res.formattedNational !== target.number) {
      onChange(
        entries.map((entry) =>
          entry.id === id ? { ...entry, number: res.formattedNational } : entry
        )
      );
    }
  };

  const handleRemoveRow = (id: string) => {
    if (entries.length <= 1) {
      onChange([createEmptyPhoneDraft(entries[0]?.countryCode || 'FR')]);
      setTouchedIds({});
      return;
    }
    onChange(entries.filter((entry) => entry.id !== id));
  };

  const handleAddRow = () => {
    onChange([...entries, createEmptyPhoneDraft('FR')]);
  };

  const activeRows = entries.length > 0 ? entries : [createEmptyPhoneDraft('FR')];

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          {label}
        </label>
        <span className="text-[11px] text-slate-400">
          Zone Europe ({EUROPEAN_COUNTRIES.length} pays)
        </span>
      </div>

      <div className="space-y-2.5">
        {activeRows.map((entry, idx) => (
          <React.Fragment key={entry.id}>
            <EuropeanPhoneRow
              entry={entry}
              index={idx}
              totalRows={activeRows.length}
              error={validation.errorsById[entry.id]}
              showError={Boolean(touchedIds[entry.id] || showAllErrors)}
              idPrefix={idPrefix}
              onChangeCountry={handleChangeCountry}
              onChangeNumber={handleChangeNumber}
              onBlurNumber={handleBlurNumber}
              onRemove={handleRemoveRow}
            />
          </React.Fragment>
        ))}
      </div>

      <div className="pt-0.5">
        <button
          id={`${idPrefix}-add-phone-btn`}
          type="button"
          onClick={handleAddRow}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-950/70 border border-blue-200/70 dark:border-blue-800/50 transition-colors"
        >
          + Ajouter un numéro
        </button>
      </div>
    </div>
  );
}
