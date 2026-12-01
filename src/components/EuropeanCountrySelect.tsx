/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Search, Check, X } from 'lucide-react';
import {
  EUROPEAN_IBAN_COUNTRIES,
  EuropeanIbanCountry,
  getIbanCountryByCode,
  searchEuropeanIbanCountries
} from '../data/europeanIbanCountries';

interface EuropeanCountrySelectProps {
  value: string;
  onChange: (country: EuropeanIbanCountry) => void;
  id?: string;
  label?: string;
}

export default function EuropeanCountrySelect({
  value,
  onChange,
  id = 'tab-add-ben-country-select',
  label = 'Pays de destination *'
}: EuropeanCountrySelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedCountry = getIbanCountryByCode(value);
  const filteredCountries = searchEuropeanIbanCountries(searchQuery);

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
      const timer = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 20);
      return () => clearTimeout(timer);
    } else {
      setSearchQuery('');
    }
  }, [isOpen]);

  return (
    <div ref={containerRef} className="space-y-1 relative">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="text-xs font-semibold text-slate-500 dark:text-slate-400"
        >
          {label}
        </label>
        <span className="text-[11px] text-slate-400">
          Zone Europe ({EUROPEAN_IBAN_COUNTRIES.length} pays)
        </span>
      </div>

      {/* Selected Country Trigger */}
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition-colors bg-slate-50 dark:bg-slate-950 ${
          isOpen
            ? 'border-blue-500 ring-2 ring-blue-500/15'
            : 'border-slate-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-800'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="text-xl leading-none shrink-0 select-none" aria-hidden="true">
            {selectedCountry.flag}
          </span>
          <span className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
            {selectedCountry.name}
          </span>
          <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 border border-blue-200/70 dark:border-blue-800/60 text-[11px] font-bold font-mono text-blue-600 dark:text-blue-400 shrink-0">
            {selectedCountry.ibanCode}
          </span>
        </div>

        <ChevronDown
          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-blue-500' : ''
          }`}
        />
      </button>

      {/* Dropdown Listbox */}
      {isOpen && (
        <div
          role="listbox"
          aria-label="Choisir un pays européen de destination"
          className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden"
        >
          {/* Search Input */}
          <div className="p-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
              <input
                ref={searchInputRef}
                id={`${id}-search`}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher un pays ou code IBAN (ex: Slovaquie, SK)..."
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
              {filteredCountries.length}{' '}
              {filteredCountries.length > 1 ? 'pays trouvés' : 'pays trouvé'}
            </p>
          </div>

          {/* Countries List */}
          <div className="max-h-64 overflow-y-auto divide-y divide-slate-50 dark:divide-slate-800/60">
            {filteredCountries.length === 0 ? (
              <div className="py-6 px-4 text-center text-xs text-slate-400">
                Aucun pays européen ne correspond à « {searchQuery} ».
              </div>
            ) : (
              filteredCountries.map((country) => {
                const isSelected = country.ibanCode === selectedCountry.ibanCode;
                return (
                  <button
                    key={country.ibanCode}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(country);
                      setIsOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs transition-colors ${
                      isSelected
                        ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-semibold'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-lg leading-none shrink-0" aria-hidden="true">
                        {country.flag}
                      </span>
                      <span className="truncate">{country.name}</span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`px-1.5 py-0.5 rounded font-mono text-[11px] font-bold ${
                          isSelected
                            ? 'bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {country.ibanCode}
                      </span>
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      )}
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
