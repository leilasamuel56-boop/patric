/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Beneficiary, BeneficiaryPhone } from '../types';

export interface EuropeanCountry {
  code: string;
  name: string;
  flag: string;
  dialCode: string;
  placeholder: string;
  minDigits: number;
  maxDigits: number;
  allowTrunkZero: boolean;
  pattern?: RegExp;
  formatHint: string;
}

export const EUROPEAN_COUNTRIES: EuropeanCountry[] = [
  {
    code: 'FR',
    name: 'France',
    flag: '🇫🇷',
    dialCode: '+33',
    placeholder: '6 12 34 56 78',
    minDigits: 9,
    maxDigits: 9,
    allowTrunkZero: true,
    pattern: /^[1-9]\d{8}$/,
    formatHint: '9 chiffres attendus (ex: 6 12 34 56 78)'
  },
  {
    code: 'BE',
    name: 'Belgique',
    flag: '🇧🇪',
    dialCode: '+32',
    placeholder: '470 12 34 56',
    minDigits: 8,
    maxDigits: 9,
    allowTrunkZero: true,
    pattern: /^[1-9]\d{7,8}$/,
    formatHint: '8 à 9 chiffres attendus (ex: 470 12 34 56)'
  },
  {
    code: 'CH',
    name: 'Suisse',
    flag: '🇨🇭',
    dialCode: '+41',
    placeholder: '79 123 45 67',
    minDigits: 9,
    maxDigits: 9,
    allowTrunkZero: true,
    pattern: /^[2-9]\d{8}$/,
    formatHint: '9 chiffres attendus (ex: 79 123 45 67)'
  },
  {
    code: 'DE',
    name: 'Allemagne',
    flag: '🇩🇪',
    dialCode: '+49',
    placeholder: '151 23456789',
    minDigits: 7,
    maxDigits: 12,
    allowTrunkZero: true,
    pattern: /^[1-9]\d{6,11}$/,
    formatHint: '7 à 12 chiffres attendus (ex: 151 23456789)'
  },
  {
    code: 'ES',
    name: 'Espagne',
    flag: '🇪🇸',
    dialCode: '+34',
    placeholder: '612 34 56 78',
    minDigits: 9,
    maxDigits: 9,
    allowTrunkZero: false,
    pattern: /^[6-9]\d{8}$/,
    formatHint: '9 chiffres commençant par 6, 7, 8 ou 9 (ex: 612 34 56 78)'
  },
  {
    code: 'IT',
    name: 'Italie',
    flag: '🇮🇹',
    dialCode: '+39',
    placeholder: '312 345 6789',
    minDigits: 6,
    maxDigits: 11,
    allowTrunkZero: false,
    pattern: /^(?:3\d{8,9}|0\d{5,10})$/,
    formatHint: 'Mobile (3xx, 9-10 chiffres) ou fixe (0xx, 6-11 chiffres)'
  },
  {
    code: 'PT',
    name: 'Portugal',
    flag: '🇵🇹',
    dialCode: '+351',
    placeholder: '912 345 678',
    minDigits: 9,
    maxDigits: 9,
    allowTrunkZero: false,
    pattern: /^[2389]\d{8}$/,
    formatHint: '9 chiffres attendus (ex: 912 345 678)'
  },
  {
    code: 'GB',
    name: 'Royaume-Uni',
    flag: '🇬🇧',
    dialCode: '+44',
    placeholder: '7700 900077',
    minDigits: 9,
    maxDigits: 10,
    allowTrunkZero: true,
    pattern: /^[1-9]\d{8,9}$/,
    formatHint: '9 à 10 chiffres attendus (ex: 7700 900077)'
  },
  {
    code: 'NL',
    name: 'Pays-Bas',
    flag: '🇳🇱',
    dialCode: '+31',
    placeholder: '6 12345678',
    minDigits: 9,
    maxDigits: 9,
    allowTrunkZero: true,
    pattern: /^[1-9]\d{8}$/,
    formatHint: '9 chiffres attendus (ex: 6 12345678)'
  },
  {
    code: 'LU',
    name: 'Luxembourg',
    flag: '🇱🇺',
    dialCode: '+352',
    placeholder: '621 123 456',
    minDigits: 6,
    maxDigits: 9,
    allowTrunkZero: false,
    pattern: /^[2-9]\d{5,8}$/,
    formatHint: '6 à 9 chiffres attendus (ex: 621 123 456)'
  },
  {
    code: 'AT',
    name: 'Autriche',
    flag: '🇦🇹',
    dialCode: '+43',
    placeholder: '664 1234567',
    minDigits: 7,
    maxDigits: 13,
    allowTrunkZero: true,
    pattern: /^[1-9]\d{6,12}$/,
    formatHint: '7 à 13 chiffres attendus (ex: 664 1234567)'
  },
  {
    code: 'SE',
    name: 'Suède',
    flag: '🇸🇪',
    dialCode: '+46',
    placeholder: '70 123 45 67',
    minDigits: 7,
    maxDigits: 10,
    allowTrunkZero: true,
    pattern: /^[1-9]\d{6,9}$/,
    formatHint: '7 à 10 chiffres attendus (ex: 70 123 45 67)'
  },
  {
    code: 'NO',
    name: 'Norvège',
    flag: '🇳🇴',
    dialCode: '+47',
    placeholder: '412 34 567',
    minDigits: 8,
    maxDigits: 8,
    allowTrunkZero: false,
    pattern: /^[2-9]\d{7}$/,
    formatHint: '8 chiffres attendus (ex: 412 34 567)'
  },
  {
    code: 'DK',
    name: 'Danemark',
    flag: '🇩🇰',
    dialCode: '+45',
    placeholder: '20 12 34 56',
    minDigits: 8,
    maxDigits: 8,
    allowTrunkZero: false,
    pattern: /^[2-9]\d{7}$/,
    formatHint: '8 chiffres attendus (ex: 20 12 34 56)'
  },
  {
    code: 'FI',
    name: 'Finlande',
    flag: '🇫🇮',
    dialCode: '+358',
    placeholder: '40 123 4567',
    minDigits: 6,
    maxDigits: 10,
    allowTrunkZero: true,
    pattern: /^[1-9]\d{5,9}$/,
    formatHint: '6 à 10 chiffres attendus (ex: 40 123 4567)'
  },
  {
    code: 'IE',
    name: 'Irlande',
    flag: '🇮🇪',
    dialCode: '+353',
    placeholder: '85 123 4567',
    minDigits: 7,
    maxDigits: 9,
    allowTrunkZero: true,
    pattern: /^[1-9]\d{6,8}$/,
    formatHint: '7 à 9 chiffres attendus (ex: 85 123 4567)'
  },
  {
    code: 'PL',
    name: 'Pologne',
    flag: '🇵🇱',
    dialCode: '+48',
    placeholder: '501 234 567',
    minDigits: 9,
    maxDigits: 9,
    allowTrunkZero: false,
    pattern: /^[1-9]\d{8}$/,
    formatHint: '9 chiffres attendus (ex: 501 234 567)'
  },
  {
    code: 'GR',
    name: 'Grèce',
    flag: '🇬🇷',
    dialCode: '+30',
    placeholder: '691 234 5678',
    minDigits: 10,
    maxDigits: 10,
    allowTrunkZero: false,
    pattern: /^[26]\d{9}$/,
    formatHint: '10 chiffres commençant par 2 ou 6 (ex: 691 234 5678)'
  },
  {
    code: 'RO',
    name: 'Roumanie',
    flag: '🇷🇴',
    dialCode: '+40',
    placeholder: '712 345 678',
    minDigits: 9,
    maxDigits: 9,
    allowTrunkZero: true,
    pattern: /^[237]\d{8}$/,
    formatHint: '9 chiffres attendus (ex: 712 345 678)'
  },
  {
    code: 'CZ',
    name: 'République tchèque',
    flag: '🇨🇿',
    dialCode: '+420',
    placeholder: '601 123 456',
    minDigits: 9,
    maxDigits: 9,
    allowTrunkZero: false,
    pattern: /^[2-9]\d{8}$/,
    formatHint: '9 chiffres attendus (ex: 601 123 456)'
  },
  {
    code: 'SK',
    name: 'Slovaquie',
    flag: '🇸🇰',
    dialCode: '+421',
    placeholder: '912 123 456',
    minDigits: 9,
    maxDigits: 9,
    allowTrunkZero: true,
    pattern: /^[2-9]\d{8}$/,
    formatHint: '9 chiffres attendus (ex: 912 123 456)'
  },
  {
    code: 'HU',
    name: 'Hongrie',
    flag: '🇭🇺',
    dialCode: '+36',
    placeholder: '20 123 4567',
    minDigits: 8,
    maxDigits: 9,
    allowTrunkZero: true,
    pattern: /^[1-9]\d{7,8}$/,
    formatHint: '8 à 9 chiffres attendus (ex: 20 123 4567)'
  },
  {
    code: 'BG',
    name: 'Bulgarie',
    flag: '🇧🇬',
    dialCode: '+359',
    placeholder: '88 123 4567',
    minDigits: 8,
    maxDigits: 9,
    allowTrunkZero: true,
    pattern: /^[2-9]\d{7,8}$/,
    formatHint: '8 à 9 chiffres attendus (ex: 88 123 4567)'
  },
  {
    code: 'HR',
    name: 'Croatie',
    flag: '🇭🇷',
    dialCode: '+385',
    placeholder: '91 234 5678',
    minDigits: 8,
    maxDigits: 9,
    allowTrunkZero: true,
    pattern: /^[1-9]\d{7,8}$/,
    formatHint: '8 à 9 chiffres attendus (ex: 91 234 5678)'
  },
  {
    code: 'SI',
    name: 'Slovénie',
    flag: '🇸🇮',
    dialCode: '+386',
    placeholder: '31 234 567',
    minDigits: 8,
    maxDigits: 8,
    allowTrunkZero: true,
    pattern: /^[1-9]\d{7}$/,
    formatHint: '8 chiffres attendus (ex: 31 234 567)'
  },
  {
    code: 'LT',
    name: 'Lituanie',
    flag: '🇱🇹',
    dialCode: '+370',
    placeholder: '612 34567',
    minDigits: 8,
    maxDigits: 8,
    allowTrunkZero: true,
    pattern: /^[3-6]\d{7}$/,
    formatHint: '8 chiffres attendus (ex: 612 34567)'
  },
  {
    code: 'LV',
    name: 'Lettonie',
    flag: '🇱🇻',
    dialCode: '+371',
    placeholder: '21 234 567',
    minDigits: 8,
    maxDigits: 8,
    allowTrunkZero: false,
    pattern: /^[26]\d{7}$/,
    formatHint: '8 chiffres attendus (ex: 21 234 567)'
  },
  {
    code: 'EE',
    name: 'Estonie',
    flag: '🇪🇪',
    dialCode: '+372',
    placeholder: '5123 4567',
    minDigits: 7,
    maxDigits: 8,
    allowTrunkZero: false,
    pattern: /^[3-8]\d{6,7}$/,
    formatHint: '7 à 8 chiffres attendus (ex: 5123 4567)'
  },
  {
    code: 'CY',
    name: 'Chypre',
    flag: '🇨🇾',
    dialCode: '+357',
    placeholder: '96 123456',
    minDigits: 8,
    maxDigits: 8,
    allowTrunkZero: false,
    pattern: /^[29]\d{7}$/,
    formatHint: '8 chiffres attendus (ex: 96 123456)'
  },
  {
    code: 'MT',
    name: 'Malte',
    flag: '🇲🇹',
    dialCode: '+356',
    placeholder: '7912 3456',
    minDigits: 8,
    maxDigits: 8,
    allowTrunkZero: false,
    pattern: /^[279]\d{7}$/,
    formatHint: '8 chiffres attendus (ex: 7912 3456)'
  },
  {
    code: 'IS',
    name: 'Islande',
    flag: '🇮🇸',
    dialCode: '+354',
    placeholder: '611 1234',
    minDigits: 7,
    maxDigits: 7,
    allowTrunkZero: false,
    pattern: /^[4-8]\d{6}$/,
    formatHint: '7 chiffres attendus (ex: 611 1234)'
  },
  {
    code: 'UA',
    name: 'Ukraine',
    flag: '🇺🇦',
    dialCode: '+380',
    placeholder: '50 123 4567',
    minDigits: 9,
    maxDigits: 9,
    allowTrunkZero: true,
    pattern: /^[3-9]\d{8}$/,
    formatHint: '9 chiffres attendus (ex: 50 123 4567)'
  },
  {
    code: 'MD',
    name: 'Moldavie',
    flag: '🇲🇩',
    dialCode: '+373',
    placeholder: '621 12 345',
    minDigits: 8,
    maxDigits: 8,
    allowTrunkZero: true,
    pattern: /^[2-7]\d{7}$/,
    formatHint: '8 chiffres attendus (ex: 621 12 345)'
  },
  {
    code: 'RS',
    name: 'Serbie',
    flag: '🇷🇸',
    dialCode: '+381',
    placeholder: '60 1234567',
    minDigits: 8,
    maxDigits: 9,
    allowTrunkZero: true,
    pattern: /^[1-6]\d{7,8}$/,
    formatHint: '8 à 9 chiffres attendus (ex: 60 1234567)'
  },
  {
    code: 'ME',
    name: 'Monténégro',
    flag: '🇲🇪',
    dialCode: '+382',
    placeholder: '67 622 901',
    minDigits: 8,
    maxDigits: 8,
    allowTrunkZero: true,
    pattern: /^[2-6]\d{7}$/,
    formatHint: '8 chiffres attendus (ex: 67 622 901)'
  },
  {
    code: 'BA',
    name: 'Bosnie-Herzégovine',
    flag: '🇧🇦',
    dialCode: '+387',
    placeholder: '61 123 456',
    minDigits: 8,
    maxDigits: 9,
    allowTrunkZero: true,
    pattern: /^[3-6]\d{7,8}$/,
    formatHint: '8 à 9 chiffres attendus (ex: 61 123 456)'
  },
  {
    code: 'AL',
    name: 'Albanie',
    flag: '🇦🇱',
    dialCode: '+355',
    placeholder: '67 212 3456',
    minDigits: 8,
    maxDigits: 9,
    allowTrunkZero: true,
    pattern: /^[2-6]\d{7,8}$/,
    formatHint: '8 à 9 chiffres attendus (ex: 67 212 3456)'
  },
  {
    code: 'MK',
    name: 'Macédoine du Nord',
    flag: '🇲🇰',
    dialCode: '+389',
    placeholder: '72 345 678',
    minDigits: 8,
    maxDigits: 8,
    allowTrunkZero: true,
    pattern: /^[2-7]\d{7}$/,
    formatHint: '8 chiffres attendus (ex: 72 345 678)'
  },
  {
    code: 'AD',
    name: 'Andorre',
    flag: '🇦🇩',
    dialCode: '+376',
    placeholder: '312 345',
    minDigits: 6,
    maxDigits: 9,
    allowTrunkZero: false,
    pattern: /^[3678]\d{5,8}$/,
    formatHint: '6 à 9 chiffres attendus (ex: 312 345)'
  },
  {
    code: 'MC',
    name: 'Monaco',
    flag: '🇲🇨',
    dialCode: '+377',
    placeholder: '6 12 34 56 78',
    minDigits: 8,
    maxDigits: 9,
    allowTrunkZero: true,
    pattern: /^[3469]\d{7,8}$/,
    formatHint: '8 à 9 chiffres attendus (ex: 6 12 34 56 78)'
  },
  {
    code: 'SM',
    name: 'Saint-Marin',
    flag: '🇸🇲',
    dialCode: '+378',
    placeholder: '0549 882111',
    minDigits: 6,
    maxDigits: 10,
    allowTrunkZero: false,
    pattern: /^(?:0549\d{2,6}|[567]\d{5,9})$/,
    formatHint: '6 à 10 chiffres attendus (ex: 0549 882111)'
  },
  {
    code: 'VA',
    name: 'Vatican',
    flag: '🇻🇦',
    dialCode: '+39',
    placeholder: '06 69812345',
    minDigits: 6,
    maxDigits: 11,
    allowTrunkZero: false,
    pattern: /^(?:06698\d{1,6}|3\d{8,9}|0\d{5,10})$/,
    formatHint: '6 à 11 chiffres attendus (ex: 06 69812345)'
  },
  {
    code: 'LI',
    name: 'Liechtenstein',
    flag: '🇱🇮',
    dialCode: '+423',
    placeholder: '660 123 456',
    minDigits: 7,
    maxDigits: 9,
    allowTrunkZero: false,
    pattern: /^[236789]\d{6,8}$/,
    formatHint: '7 à 9 chiffres attendus (ex: 660 123 456)'
  },
  {
    code: 'XK',
    name: 'Kosovo',
    flag: '🇽🇰',
    dialCode: '+383',
    placeholder: '44 123 456',
    minDigits: 8,
    maxDigits: 8,
    allowTrunkZero: true,
    pattern: /^[2-4]\d{7}$/,
    formatHint: '8 chiffres attendus (ex: 44 123 456)'
  }
];

export function getCountryByCode(code: string): EuropeanCountry {
  return EUROPEAN_COUNTRIES.find((c) => c.code === code) || EUROPEAN_COUNTRIES[0];
}

export function normalizeSearchText(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function searchEuropeanCountries(query: string): EuropeanCountry[] {
  const q = normalizeSearchText(query);
  if (!q) return EUROPEAN_COUNTRIES;
  const qNoPlus = q.replace(/^\+/, '');
  return EUROPEAN_COUNTRIES.filter((country) => {
    const nameMatch = normalizeSearchText(country.name).includes(q);
    const dialMatch =
      country.dialCode.toLowerCase().includes(q) ||
      country.dialCode.replace('+', '').includes(qNoPlus);
    return nameMatch || dialMatch;
  });
}

export interface PhoneValidationResult {
  isValid: boolean;
  error?: string;
  normalizedDigits: string;
  formattedNational: string;
  fullInternational: string;
}

export function formatNationalDigits(countryCode: string, digits: string): string {
  if (!digits) return '';
  if (countryCode === 'FR' && digits.length === 9) {
    return `${digits[0]} ${digits.slice(1, 3)} ${digits.slice(3, 5)} ${digits.slice(5, 7)} ${digits.slice(7, 9)}`;
  }
  if (digits.length === 9) {
    return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6, 9)}`;
  }
  if (digits.length === 8) {
    return `${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5, 8)}`;
  }
  if (digits.length === 10) {
    return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6, 10)}`;
  }
  return digits.replace(/(\d{3})(?=\d)/g, '$1 ').trim();
}

export function validateEuropeanPhone(
  countryCode: string,
  rawInput: string
): PhoneValidationResult {
  const country = getCountryByCode(countryCode);
  const trimmed = rawInput.trim();

  if (!trimmed) {
    return {
      isValid: false,
      error: 'Veuillez saisir un numéro de téléphone.',
      normalizedDigits: '',
      formattedNational: '',
      fullInternational: ''
    };
  }

  // Reject letters or unexpected symbols
  if (/[^\d\s.\-()+]/.test(trimmed)) {
    return {
      isValid: false,
      error: `Caractères invalides détectés pour ${country.name}. Utilisez uniquement des chiffres.`,
      normalizedDigits: '',
      formattedNational: trimmed,
      fullInternational: ''
    };
  }

  // Handle pasted international prefix
  let working = trimmed.replace(/[\s.\-()]/g, '');
  const dialDigits = country.dialCode.slice(1);

  if (working.startsWith('+')) {
    if (working.startsWith(country.dialCode)) {
      working = working.slice(country.dialCode.length);
    } else {
      return {
        isValid: false,
        error: `L'indicatif saisi ne correspond pas à ${country.name} (${country.dialCode}).`,
        normalizedDigits: '',
        formattedNational: trimmed,
        fullInternational: ''
      };
    }
  } else if (working.startsWith(`00${dialDigits}`)) {
    working = working.slice(2 + dialDigits.length);
  }

  // Strip trunk zero if the country uses trunk prefix 0 (e.g. 06 -> 6 in FR)
  if (country.allowTrunkZero && working.startsWith('0') && working.length > country.minDigits) {
    working = working.slice(1);
  }

  // Ensure digits only remain
  if (!/^\d+$/.test(working)) {
    return {
      isValid: false,
      error: `Format invalide pour ${country.name}.`,
      normalizedDigits: '',
      formattedNational: trimmed,
      fullInternational: ''
    };
  }

  if (working.length < country.minDigits || working.length > country.maxDigits) {
    return {
      isValid: false,
      error: `Numéro invalide pour ${country.name} (${country.dialCode}) : ${country.formatHint}.`,
      normalizedDigits: working,
      formattedNational: trimmed,
      fullInternational: ''
    };
  }

  if (country.pattern && !country.pattern.test(working)) {
    return {
      isValid: false,
      error: `Format invalide pour ${country.name} (${country.dialCode}) : ${country.formatHint}.`,
      normalizedDigits: working,
      formattedNational: trimmed,
      fullInternational: ''
    };
  }

  const formattedNational = formatNationalDigits(country.code, working);
  const fullInternational = `${country.dialCode} ${formattedNational}`;

  return {
    isValid: true,
    normalizedDigits: working,
    formattedNational,
    fullInternational
  };
}

export function parsePhoneStringToEntry(
  rawPhone: string,
  index = 0
): BeneficiaryPhone {
  const cleaned = rawPhone.trim();
  // Sort by longest dial code first so +351 matches before +35 etc.
  const sortedByDialLength = [...EUROPEAN_COUNTRIES].sort(
    (a, b) => b.dialCode.length - a.dialCode.length
  );

  const compact = cleaned.replace(/\s+/g, '');
  const matched = sortedByDialLength.find((c) => compact.startsWith(c.dialCode));

  if (matched) {
    const nationalPart = cleaned
      .replace(matched.dialCode, '')
      .trim();
    return {
      id: `phone-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
      countryCode: matched.code,
      dialCode: matched.dialCode,
      number: nationalPart,
      fullNumber: `${matched.dialCode} ${nationalPart}`.trim()
    };
  }

  return {
    id: `phone-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    countryCode: 'FR',
    dialCode: '+33',
    number: cleaned,
    fullNumber: cleaned.startsWith('+') ? cleaned : `+33 ${cleaned}`.trim()
  };
}

export function getBeneficiaryPhones(ben: Beneficiary): BeneficiaryPhone[] {
  if (ben.phones && ben.phones.length > 0) {
    return ben.phones;
  }
  if (ben.phone && ben.phone.trim()) {
    return [parsePhoneStringToEntry(ben.phone, 0)];
  }
  return [];
}
