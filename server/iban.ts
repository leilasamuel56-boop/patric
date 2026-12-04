/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface ServerIbanCountry {
  flag: string;
  name: string;
  ibanCode: string;
  ibanLength: number;
  bbanPattern: RegExp;
}

export const SERVER_EUROPEAN_IBAN_COUNTRIES: ServerIbanCountry[] = [
  { flag: '🇦🇱', name: 'Albanie', ibanCode: 'AL', ibanLength: 28, bbanPattern: /^\d{8}[A-Z0-9]{16}$/ },
  { flag: '🇩🇪', name: 'Allemagne', ibanCode: 'DE', ibanLength: 22, bbanPattern: /^\d{18}$/ },
  { flag: '🇦🇩', name: 'Andorre', ibanCode: 'AD', ibanLength: 24, bbanPattern: /^\d{8}[A-Z0-9]{12}$/ },
  { flag: '🇦🇹', name: 'Autriche', ibanCode: 'AT', ibanLength: 20, bbanPattern: /^\d{16}$/ },
  { flag: '🇧🇾', name: 'Biélorussie', ibanCode: 'BY', ibanLength: 28, bbanPattern: /^[A-Z0-9]{4}\d{4}[A-Z0-9]{16}$/ },
  { flag: '🇧🇪', name: 'Belgique', ibanCode: 'BE', ibanLength: 16, bbanPattern: /^\d{12}$/ },
  { flag: '🇧🇦', name: 'Bosnie-Herzégovine', ibanCode: 'BA', ibanLength: 20, bbanPattern: /^\d{16}$/ },
  { flag: '🇧🇬', name: 'Bulgarie', ibanCode: 'BG', ibanLength: 22, bbanPattern: /^[A-Z]{4}\d{6}[A-Z0-9]{8}$/ },
  { flag: '🇨🇾', name: 'Chypre', ibanCode: 'CY', ibanLength: 28, bbanPattern: /^\d{8}[A-Z0-9]{16}$/ },
  { flag: '🇭🇷', name: 'Croatie', ibanCode: 'HR', ibanLength: 21, bbanPattern: /^\d{17}$/ },
  { flag: '🇩🇰', name: 'Danemark', ibanCode: 'DK', ibanLength: 18, bbanPattern: /^\d{14}$/ },
  { flag: '🇪🇸', name: 'Espagne', ibanCode: 'ES', ibanLength: 24, bbanPattern: /^\d{20}$/ },
  { flag: '🇪🇪', name: 'Estonie', ibanCode: 'EE', ibanLength: 20, bbanPattern: /^\d{16}$/ },
  { flag: '🇫🇮', name: 'Finlande', ibanCode: 'FI', ibanLength: 18, bbanPattern: /^\d{14}$/ },
  { flag: '🇫🇷', name: 'France', ibanCode: 'FR', ibanLength: 27, bbanPattern: /^\d{10}[A-Z0-9]{11}\d{2}$/ },
  { flag: '🇬🇪', name: 'Géorgie', ibanCode: 'GE', ibanLength: 22, bbanPattern: /^[A-Z]{2}\d{16}$/ },
  { flag: '🇬🇷', name: 'Grèce', ibanCode: 'GR', ibanLength: 27, bbanPattern: /^\d{7}[A-Z0-9]{16}$/ },
  { flag: '🇭🇺', name: 'Hongrie', ibanCode: 'HU', ibanLength: 28, bbanPattern: /^\d{24}$/ },
  { flag: '🇮🇸', name: 'Islande', ibanCode: 'IS', ibanLength: 26, bbanPattern: /^\d{22}$/ },
  { flag: '🇮🇪', name: 'Irlande', ibanCode: 'IE', ibanLength: 22, bbanPattern: /^[A-Z]{4}\d{14}$/ },
  { flag: '🇮🇹', name: 'Italie', ibanCode: 'IT', ibanLength: 27, bbanPattern: /^[A-Z]\d{10}[A-Z0-9]{12}$/ },
  { flag: '🇽🇰', name: 'Kosovo', ibanCode: 'XK', ibanLength: 20, bbanPattern: /^\d{16}$/ },
  { flag: '🇱🇻', name: 'Lettonie', ibanCode: 'LV', ibanLength: 21, bbanPattern: /^[A-Z]{4}[A-Z0-9]{13}$/ },
  { flag: '🇱🇮', name: 'Liechtenstein', ibanCode: 'LI', ibanLength: 21, bbanPattern: /^\d{5}[A-Z0-9]{12}$/ },
  { flag: '🇱🇹', name: 'Lituanie', ibanCode: 'LT', ibanLength: 20, bbanPattern: /^\d{16}$/ },
  { flag: '🇱🇺', name: 'Luxembourg', ibanCode: 'LU', ibanLength: 20, bbanPattern: /^\d{3}[A-Z0-9]{13}$/ },
  { flag: '🇲🇰', name: 'Macédoine du Nord', ibanCode: 'MK', ibanLength: 19, bbanPattern: /^\d{3}[A-Z0-9]{10}\d{2}$/ },
  { flag: '🇲🇹', name: 'Malte', ibanCode: 'MT', ibanLength: 31, bbanPattern: /^[A-Z]{4}\d{5}[A-Z0-9]{18}$/ },
  { flag: '🇲🇩', name: 'Moldavie', ibanCode: 'MD', ibanLength: 24, bbanPattern: /^[A-Z0-9]{2}[A-Z0-9]{18}$/ },
  { flag: '🇲🇨', name: 'Monaco', ibanCode: 'MC', ibanLength: 27, bbanPattern: /^\d{10}[A-Z0-9]{11}\d{2}$/ },
  { flag: '🇲🇪', name: 'Monténégro', ibanCode: 'ME', ibanLength: 22, bbanPattern: /^\d{18}$/ },
  { flag: '🇳🇴', name: 'Norvège', ibanCode: 'NO', ibanLength: 15, bbanPattern: /^\d{11}$/ },
  { flag: '🇳🇱', name: 'Pays-Bas', ibanCode: 'NL', ibanLength: 18, bbanPattern: /^[A-Z]{4}\d{10}$/ },
  { flag: '🇵🇱', name: 'Pologne', ibanCode: 'PL', ibanLength: 28, bbanPattern: /^\d{24}$/ },
  { flag: '🇵🇹', name: 'Portugal', ibanCode: 'PT', ibanLength: 25, bbanPattern: /^\d{21}$/ },
  { flag: '🇨🇿', name: 'République tchèque', ibanCode: 'CZ', ibanLength: 24, bbanPattern: /^\d{20}$/ },
  { flag: '🇷🇴', name: 'Roumanie', ibanCode: 'RO', ibanLength: 24, bbanPattern: /^[A-Z]{4}[A-Z0-9]{16}$/ },
  { flag: '🇬🇧', name: 'Royaume-Uni', ibanCode: 'GB', ibanLength: 22, bbanPattern: /^[A-Z]{4}\d{14}$/ },
  { flag: '🇸🇲', name: 'Saint-Marin', ibanCode: 'SM', ibanLength: 27, bbanPattern: /^[A-Z]\d{10}[A-Z0-9]{12}$/ },
  { flag: '🇷🇸', name: 'Serbie', ibanCode: 'RS', ibanLength: 22, bbanPattern: /^\d{18}$/ },
  { flag: '🇸🇰', name: 'Slovaquie', ibanCode: 'SK', ibanLength: 24, bbanPattern: /^\d{20}$/ },
  { flag: '🇸🇮', name: 'Slovénie', ibanCode: 'SI', ibanLength: 19, bbanPattern: /^\d{15}$/ },
  { flag: '🇸🇪', name: 'Suède', ibanCode: 'SE', ibanLength: 24, bbanPattern: /^\d{20}$/ },
  { flag: '🇨🇭', name: 'Suisse', ibanCode: 'CH', ibanLength: 21, bbanPattern: /^\d{5}[A-Z0-9]{12}$/ },
  { flag: '🇹🇷', name: 'Turquie', ibanCode: 'TR', ibanLength: 26, bbanPattern: /^\d{5}[A-Z0-9]{17}$/ },
  { flag: '🇺🇦', name: 'Ukraine', ibanCode: 'UA', ibanLength: 29, bbanPattern: /^\d{6}[A-Z0-9]{19}$/ },
  { flag: '🇻🇦', name: 'Vatican', ibanCode: 'VA', ibanLength: 22, bbanPattern: /^\d{18}$/ }
];

export const SEPA_COUNTRY_CODES = new Set([
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR',
  'DE', 'GR', 'HU', 'IS', 'IE', 'IT', 'LV', 'LI', 'LT', 'LU',
  'MT', 'MC', 'NL', 'NO', 'PL', 'PT', 'RO', 'SM', 'SK', 'SI',
  'ES', 'SE', 'CH', 'GB', 'AD', 'VA'
]);

export function normalizeElectronicIbanServer(rawIban: string): string {
  return rawIban.replace(/[\s\u00A0\u202F]+/g, '').toUpperCase();
}

export function formatIbanGroupedServer(rawIban: string): string {
  const clean = normalizeElectronicIbanServer(rawIban).replace(/[^A-Z0-9]/g, '');
  return clean.replace(/(.{4})(?=.)/g, '$1 ').trim();
}

export function verifyIbanMod97Server(rawIban: string): boolean {
  const electronicIban = normalizeElectronicIbanServer(rawIban);
  if (electronicIban.length < 5 || !/^[A-Z0-9]+$/.test(electronicIban)) {
    return false;
  }

  // Move the 4 leading characters (country code + check digits) to the end
  const rearranged = electronicIban.slice(4) + electronicIban.slice(0, 4);

  // Convert letters A-Z -> 10-35 and keep digits 0-9
  let numericString = '';
  for (let i = 0; i < rearranged.length; i++) {
    const ch = rearranged.charCodeAt(i);
    if (ch >= 48 && ch <= 57) {
      numericString += rearranged[i];
    } else if (ch >= 65 && ch <= 90) {
      numericString += String(ch - 55);
    } else {
      return false;
    }
  }

  // Piecewise MOD-97 calculation avoiding integer overflow
  let remainder = 0;
  for (let i = 0; i < numericString.length; i++) {
    remainder = (remainder * 10 + (numericString.charCodeAt(i) - 48)) % 97;
  }

  return remainder === 1;
}

export function validateServerEuropeanIban(
  rawIban: string,
  expectedCountryCode?: string
): { isValid: boolean; error?: string; country?: ServerIbanCountry; formattedIban: string; electronicIban: string } {
  const trimmed = rawIban.trim();
  if (!trimmed) {
    return { isValid: false, error: 'IBAN requis.', formattedIban: '', electronicIban: '' };
  }

  const electronic = normalizeElectronicIbanServer(trimmed);
  if (/[^A-Z0-9]/.test(electronic)) {
    return {
      isValid: false,
      error: 'L\'IBAN ne doit contenir que des lettres, des chiffres et des espaces.',
      formattedIban: trimmed.toUpperCase(),
      electronicIban: ''
    };
  }

  const formatted = formatIbanGroupedServer(electronic);
  const prefix = electronic.slice(0, 2);

  if (!/^[A-Z]{2}$/.test(prefix)) {
    return {
      isValid: false,
      error: 'L\'IBAN doit commencer par un code pays à 2 lettres (ex : FR).',
      formattedIban: formatted,
      electronicIban: electronic
    };
  }

  if (expectedCountryCode && prefix !== expectedCountryCode.toUpperCase()) {
    const expectedCountry = SERVER_EUROPEAN_IBAN_COUNTRIES.find(
      (c) => c.ibanCode === expectedCountryCode.toUpperCase()
    );
    return {
      isValid: false,
      error: `Cet IBAN commence par ${prefix}, alors que le pays sélectionné est ${expectedCountry?.name || expectedCountryCode} (${expectedCountryCode.toUpperCase()}).`,
      formattedIban: formatted,
      electronicIban: electronic
    };
  }

  const country = SERVER_EUROPEAN_IBAN_COUNTRIES.find((c) => c.ibanCode === prefix);
  if (!country) {
    return {
      isValid: false,
      error: `Le préfixe IBAN ${prefix} ne fait pas partie des pays européens pris en charge.`,
      formattedIban: formatted,
      electronicIban: electronic
    };
  }

  if (electronic.length !== country.ibanLength) {
    return {
      isValid: false,
      error: `Longueur IBAN invalide pour ${country.name} (${country.ibanCode}) : ${country.ibanLength} caractères attendus (actuellement ${electronic.length}).`,
      formattedIban: formatted,
      electronicIban: electronic
    };
  }

  if (!/^\d{2}$/.test(electronic.slice(2, 4))) {
    return {
      isValid: false,
      error: `Clé de contrôle IBAN invalide après ${country.ibanCode} (2 chiffres requis).`,
      formattedIban: formatted,
      electronicIban: electronic
    };
  }

  if (!country.bbanPattern.test(electronic.slice(4))) {
    return {
      isValid: false,
      error: `Structure bancaire IBAN invalide pour ${country.name} (${country.ibanCode}).`,
      formattedIban: formatted,
      electronicIban: electronic
    };
  }

  if (!verifyIbanMod97Server(electronic)) {
    return {
      isValid: false,
      error: `Échec de vérification bancaire MOD-97 pour l'IBAN ${country.name}.`,
      formattedIban: formatted,
      electronicIban: electronic
    };
  }

  return {
    isValid: true,
    country,
    formattedIban: formatted,
    electronicIban: electronic
  };
}
