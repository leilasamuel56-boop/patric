/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface EuropeanIbanCountry {
  flag: string;
  name: string;
  ibanCode: string;
  ibanLength: number;
  bbanPattern: RegExp;
  exampleIban: string;
}

export const EUROPEAN_IBAN_COUNTRIES: EuropeanIbanCountry[] = [
  {
    flag: '🇦🇱',
    name: 'Albanie',
    ibanCode: 'AL',
    ibanLength: 28,
    bbanPattern: /^\d{8}[A-Z0-9]{16}$/,
    exampleIban: 'AL47 2121 1009 0000 0002 3569 8741'
  },
  {
    flag: '🇩🇪',
    name: 'Allemagne',
    ibanCode: 'DE',
    ibanLength: 22,
    bbanPattern: /^\d{18}$/,
    exampleIban: 'DE89 3704 0044 0532 0130 00'
  },
  {
    flag: '🇦🇩',
    name: 'Andorre',
    ibanCode: 'AD',
    ibanLength: 24,
    bbanPattern: /^\d{8}[A-Z0-9]{12}$/,
    exampleIban: 'AD12 0001 2030 2003 5910 0100'
  },
  {
    flag: '🇦🇹',
    name: 'Autriche',
    ibanCode: 'AT',
    ibanLength: 20,
    bbanPattern: /^\d{16}$/,
    exampleIban: 'AT61 1904 3002 3457 3201'
  },
  {
    flag: '🇧🇾',
    name: 'Biélorussie',
    ibanCode: 'BY',
    ibanLength: 28,
    bbanPattern: /^[A-Z0-9]{4}\d{4}[A-Z0-9]{16}$/,
    exampleIban: 'BY13 NBRB 3600 9000 0000 2Z00 AB00'
  },
  {
    flag: '🇧🇪',
    name: 'Belgique',
    ibanCode: 'BE',
    ibanLength: 16,
    bbanPattern: /^\d{12}$/,
    exampleIban: 'BE68 5390 0754 7034'
  },
  {
    flag: '🇧🇦',
    name: 'Bosnie-Herzégovine',
    ibanCode: 'BA',
    ibanLength: 20,
    bbanPattern: /^\d{16}$/,
    exampleIban: 'BA39 1290 0794 0102 8494'
  },
  {
    flag: '🇧🇬',
    name: 'Bulgarie',
    ibanCode: 'BG',
    ibanLength: 22,
    bbanPattern: /^[A-Z]{4}\d{6}[A-Z0-9]{8}$/,
    exampleIban: 'BG80 BNBG 9661 1020 3456 78'
  },
  {
    flag: '🇨🇾',
    name: 'Chypre',
    ibanCode: 'CY',
    ibanLength: 28,
    bbanPattern: /^\d{8}[A-Z0-9]{16}$/,
    exampleIban: 'CY17 0020 0128 0000 0012 0052 7600'
  },
  {
    flag: '🇭🇷',
    name: 'Croatie',
    ibanCode: 'HR',
    ibanLength: 21,
    bbanPattern: /^\d{17}$/,
    exampleIban: 'HR12 1001 0051 8630 0016 0'
  },
  {
    flag: '🇩🇰',
    name: 'Danemark',
    ibanCode: 'DK',
    ibanLength: 18,
    bbanPattern: /^\d{14}$/,
    exampleIban: 'DK50 0040 0440 1162 43'
  },
  {
    flag: '🇪🇸',
    name: 'Espagne',
    ibanCode: 'ES',
    ibanLength: 24,
    bbanPattern: /^\d{20}$/,
    exampleIban: 'ES91 2100 0418 4502 0005 1332'
  },
  {
    flag: '🇪🇪',
    name: 'Estonie',
    ibanCode: 'EE',
    ibanLength: 20,
    bbanPattern: /^\d{16}$/,
    exampleIban: 'EE38 2200 2210 2014 5685'
  },
  {
    flag: '🇫🇮',
    name: 'Finlande',
    ibanCode: 'FI',
    ibanLength: 18,
    bbanPattern: /^\d{14}$/,
    exampleIban: 'FI21 1234 5600 0007 85'
  },
  {
    flag: '🇫🇷',
    name: 'France',
    ibanCode: 'FR',
    ibanLength: 27,
    bbanPattern: /^\d{10}[A-Z0-9]{11}\d{2}$/,
    exampleIban: 'FR76 3000 6000 0112 3456 7890 189'
  },
  {
    flag: '🇬🇪',
    name: 'Géorgie',
    ibanCode: 'GE',
    ibanLength: 22,
    bbanPattern: /^[A-Z]{2}\d{16}$/,
    exampleIban: 'GE29 NB00 0000 0101 9049 17'
  },
  {
    flag: '🇬🇷',
    name: 'Grèce',
    ibanCode: 'GR',
    ibanLength: 27,
    bbanPattern: /^\d{7}[A-Z0-9]{16}$/,
    exampleIban: 'GR16 0110 1250 0000 0001 2300 695'
  },
  {
    flag: '🇭🇺',
    name: 'Hongrie',
    ibanCode: 'HU',
    ibanLength: 28,
    bbanPattern: /^\d{24}$/,
    exampleIban: 'HU42 1177 3016 1111 1018 0000 0000'
  },
  {
    flag: '🇮🇸',
    name: 'Islande',
    ibanCode: 'IS',
    ibanLength: 26,
    bbanPattern: /^\d{22}$/,
    exampleIban: 'IS14 0159 2600 7654 5510 7303 39'
  },
  {
    flag: '🇮🇪',
    name: 'Irlande',
    ibanCode: 'IE',
    ibanLength: 22,
    bbanPattern: /^[A-Z]{4}\d{14}$/,
    exampleIban: 'IE29 AIBK 9311 5212 3456 78'
  },
  {
    flag: '🇮🇹',
    name: 'Italie',
    ibanCode: 'IT',
    ibanLength: 27,
    bbanPattern: /^[A-Z]\d{10}[A-Z0-9]{12}$/,
    exampleIban: 'IT60 X054 2811 1010 0000 0123 456'
  },
  {
    flag: '🇽🇰',
    name: 'Kosovo',
    ibanCode: 'XK',
    ibanLength: 20,
    bbanPattern: /^\d{16}$/,
    exampleIban: 'XK05 1212 0123 4567 8906'
  },
  {
    flag: '🇱🇻',
    name: 'Lettonie',
    ibanCode: 'LV',
    ibanLength: 21,
    bbanPattern: /^[A-Z]{4}[A-Z0-9]{13}$/,
    exampleIban: 'LV80 BANK 0000 4351 9500 1'
  },
  {
    flag: '🇱🇮',
    name: 'Liechtenstein',
    ibanCode: 'LI',
    ibanLength: 21,
    bbanPattern: /^\d{5}[A-Z0-9]{12}$/,
    exampleIban: 'LI21 0881 0000 2324 013A A'
  },
  {
    flag: '🇱🇹',
    name: 'Lituanie',
    ibanCode: 'LT',
    ibanLength: 20,
    bbanPattern: /^\d{16}$/,
    exampleIban: 'LT12 1000 0111 0100 1000'
  },
  {
    flag: '🇱🇺',
    name: 'Luxembourg',
    ibanCode: 'LU',
    ibanLength: 20,
    bbanPattern: /^\d{3}[A-Z0-9]{13}$/,
    exampleIban: 'LU28 0019 4006 4475 0000'
  },
  {
    flag: '🇲🇰',
    name: 'Macédoine du Nord',
    ibanCode: 'MK',
    ibanLength: 19,
    bbanPattern: /^\d{3}[A-Z0-9]{10}\d{2}$/,
    exampleIban: 'MK07 2501 2000 0058 984'
  },
  {
    flag: '🇲🇹',
    name: 'Malte',
    ibanCode: 'MT',
    ibanLength: 31,
    bbanPattern: /^[A-Z]{4}\d{5}[A-Z0-9]{18}$/,
    exampleIban: 'MT84 MALT 0110 0001 2345 MTLCAST001S'
  },
  {
    flag: '🇲🇩',
    name: 'Moldavie',
    ibanCode: 'MD',
    ibanLength: 24,
    bbanPattern: /^[A-Z0-9]{2}[A-Z0-9]{18}$/,
    exampleIban: 'MD24 AG00 0225 1000 1310 4168'
  },
  {
    flag: '🇲🇨',
    name: 'Monaco',
    ibanCode: 'MC',
    ibanLength: 27,
    bbanPattern: /^\d{10}[A-Z0-9]{11}\d{2}$/,
    exampleIban: 'MC58 1122 2000 0101 2345 6789 030'
  },
  {
    flag: '🇲🇪',
    name: 'Monténégro',
    ibanCode: 'ME',
    ibanLength: 22,
    bbanPattern: /^\d{18}$/,
    exampleIban: 'ME25 5050 0001 2345 6789 51'
  },
  {
    flag: '🇳🇴',
    name: 'Norvège',
    ibanCode: 'NO',
    ibanLength: 15,
    bbanPattern: /^\d{11}$/,
    exampleIban: 'NO93 8601 1117 947'
  },
  {
    flag: '🇳🇱',
    name: 'Pays-Bas',
    ibanCode: 'NL',
    ibanLength: 18,
    bbanPattern: /^[A-Z]{4}\d{10}$/,
    exampleIban: 'NL91 ABNA 0417 1643 00'
  },
  {
    flag: '🇵🇱',
    name: 'Pologne',
    ibanCode: 'PL',
    ibanLength: 28,
    bbanPattern: /^\d{24}$/,
    exampleIban: 'PL61 1090 1014 0000 0712 1981 2874'
  },
  {
    flag: '🇵🇹',
    name: 'Portugal',
    ibanCode: 'PT',
    ibanLength: 25,
    bbanPattern: /^\d{21}$/,
    exampleIban: 'PT50 0002 0123 1234 5678 9015 4'
  },
  {
    flag: '🇨🇿',
    name: 'République tchèque',
    ibanCode: 'CZ',
    ibanLength: 24,
    bbanPattern: /^\d{20}$/,
    exampleIban: 'CZ65 0800 0000 1920 0014 5399'
  },
  {
    flag: '🇷🇴',
    name: 'Roumanie',
    ibanCode: 'RO',
    ibanLength: 24,
    bbanPattern: /^[A-Z]{4}[A-Z0-9]{16}$/,
    exampleIban: 'RO49 AAAA 1B31 0075 9384 0000'
  },
  {
    flag: '🇬🇧',
    name: 'Royaume-Uni',
    ibanCode: 'GB',
    ibanLength: 22,
    bbanPattern: /^[A-Z]{4}\d{14}$/,
    exampleIban: 'GB29 NWBK 6016 1331 9268 19'
  },
  {
    flag: '🇸🇲',
    name: 'Saint-Marin',
    ibanCode: 'SM',
    ibanLength: 27,
    bbanPattern: /^[A-Z]\d{10}[A-Z0-9]{12}$/,
    exampleIban: 'SM86 U032 2509 8000 0000 0270 100'
  },
  {
    flag: '🇷🇸',
    name: 'Serbie',
    ibanCode: 'RS',
    ibanLength: 22,
    bbanPattern: /^\d{18}$/,
    exampleIban: 'RS35 2600 0560 1001 6113 79'
  },
  {
    flag: '🇸🇰',
    name: 'Slovaquie',
    ibanCode: 'SK',
    ibanLength: 24,
    bbanPattern: /^\d{20}$/,
    exampleIban: 'SK31 1200 0000 1987 4263 7541'
  },
  {
    flag: '🇸🇮',
    name: 'Slovénie',
    ibanCode: 'SI',
    ibanLength: 19,
    bbanPattern: /^\d{15}$/,
    exampleIban: 'SI56 2633 0001 2039 086'
  },
  {
    flag: '🇸🇪',
    name: 'Suède',
    ibanCode: 'SE',
    ibanLength: 24,
    bbanPattern: /^\d{20}$/,
    exampleIban: 'SE45 5000 0000 0583 9825 7466'
  },
  {
    flag: '🇨🇭',
    name: 'Suisse',
    ibanCode: 'CH',
    ibanLength: 21,
    bbanPattern: /^\d{5}[A-Z0-9]{12}$/,
    exampleIban: 'CH93 0076 2011 6238 5295 7'
  },
  {
    flag: '🇹🇷',
    name: 'Turquie',
    ibanCode: 'TR',
    ibanLength: 26,
    bbanPattern: /^\d{5}[A-Z0-9]{17}$/,
    exampleIban: 'TR33 0006 1005 1978 6457 8413 26'
  },
  {
    flag: '🇺🇦',
    name: 'Ukraine',
    ibanCode: 'UA',
    ibanLength: 29,
    bbanPattern: /^\d{6}[A-Z0-9]{19}$/,
    exampleIban: 'UA21 3223 1300 0002 6007 2335 6600 1'
  },
  {
    flag: '🇻🇦',
    name: 'Vatican',
    ibanCode: 'VA',
    ibanLength: 22,
    bbanPattern: /^\d{18}$/,
    exampleIban: 'VA59 0011 2300 0012 3456 78'
  }
];

export function getIbanCountryByCode(ibanCode?: string): EuropeanIbanCountry {
  if (!ibanCode) {
    return EUROPEAN_IBAN_COUNTRIES.find((c) => c.ibanCode === 'FR') || EUROPEAN_IBAN_COUNTRIES[0];
  }
  const upper = ibanCode.toUpperCase();
  return (
    EUROPEAN_IBAN_COUNTRIES.find((c) => c.ibanCode === upper) ||
    EUROPEAN_IBAN_COUNTRIES.find((c) => c.ibanCode === 'FR') ||
    EUROPEAN_IBAN_COUNTRIES[0]
  );
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function searchEuropeanIbanCountries(query: string): EuropeanIbanCountry[] {
  const q = normalizeText(query);
  if (!q) return EUROPEAN_IBAN_COUNTRIES;
  return EUROPEAN_IBAN_COUNTRIES.filter((c) => {
    return (
      normalizeText(c.name).includes(q) ||
      c.ibanCode.toLowerCase().includes(q)
    );
  });
}

export function normalizeElectronicIban(rawIban: string): string {
  return rawIban.replace(/[\s\u00A0\u202F]+/g, '').toUpperCase();
}

export function formatIbanGrouped(rawIban: string): string {
  const clean = normalizeElectronicIban(rawIban).replace(/[^A-Z0-9]/g, '');
  return clean.replace(/(.{4})(?=.)/g, '$1 ').trim();
}

/**
 * ISO 7064 Mod 97-10 check (normalizes whitespace and case automatically).
 */
export function verifyIbanMod97(rawIban: string): boolean {
  const electronicIban = normalizeElectronicIban(rawIban);
  if (electronicIban.length < 5 || !/^[A-Z0-9]+$/.test(electronicIban)) {
    return false;
  }

  // Move the 4 leading characters (country code + check digits) to the end
  const rearranged = electronicIban.slice(4) + electronicIban.slice(0, 4);

  // Convert letters A-Z -> 10-35 while preserving digits 0-9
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

  // Piecewise modulo 97 calculation over the numeric string
  let remainder = 0;
  for (let i = 0; i < numericString.length; i++) {
    remainder = (remainder * 10 + (numericString.charCodeAt(i) - 48)) % 97;
  }

  return remainder === 1;
}

export interface IbanValidationResult {
  isValid: boolean;
  error?: string;
  electronicIban: string;
  formattedIban: string;
}

export function validateEuropeanIban(
  rawIban: string,
  countryCode: string
): IbanValidationResult {
  const country = getIbanCountryByCode(countryCode);
  const trimmed = rawIban.trim();

  if (!trimmed) {
    return {
      isValid: false,
      error: `Veuillez saisir un IBAN pour ${country.name} (${country.ibanCode}).`,
      electronicIban: '',
      formattedIban: ''
    };
  }

  const electronic = normalizeElectronicIban(trimmed);
  if (/[^A-Z0-9]/.test(electronic)) {
    return {
      isValid: false,
      error: 'L\'IBAN ne doit contenir que des lettres, des chiffres et des espaces.',
      electronicIban: '',
      formattedIban: trimmed.toUpperCase()
    };
  }

  const formatted = formatIbanGrouped(electronic);

  // 1. Country prefix verification
  if (electronic.length < 2) {
    return {
      isValid: false,
      error: `L'IBAN pour ${country.name} doit commencer par ${country.ibanCode}.`,
      electronicIban: electronic,
      formattedIban: formatted
    };
  }

  const enteredPrefix = electronic.slice(0, 2);
  if (enteredPrefix !== country.ibanCode) {
    const detectedOther = EUROPEAN_IBAN_COUNTRIES.find((c) => c.ibanCode === enteredPrefix);
    if (detectedOther) {
      return {
        isValid: false,
        error: `Cet IBAN commence par ${enteredPrefix} (${detectedOther.name}), alors que le pays sélectionné est ${country.name} (${country.ibanCode}).`,
        electronicIban: electronic,
        formattedIban: formatted
      };
    }
    return {
      isValid: false,
      error: `Préfixe IBAN invalide : pour ${country.name}, l'IBAN doit commencer par ${country.ibanCode}.`,
      electronicIban: electronic,
      formattedIban: formatted
    };
  }

  // 2. Check digits (positions 3-4 must be numeric)
  if (electronic.length < 4 || !/^\d{2}$/.test(electronic.slice(2, 4))) {
    return {
      isValid: false,
      error: `Clé de contrôle manquante ou invalide après ${country.ibanCode} (2 chiffres requis).`,
      electronicIban: electronic,
      formattedIban: formatted
    };
  }

  // 3. Official IBAN length verification for selected country
  if (electronic.length !== country.ibanLength) {
    return {
      isValid: false,
      error: `Longueur IBAN invalide pour ${country.name} (${country.ibanCode}) : ${country.ibanLength} caractères attendus (actuellement ${electronic.length}).`,
      electronicIban: electronic,
      formattedIban: formatted
    };
  }

  // 4. Official BBAN structure verification
  const bban = electronic.slice(4);
  if (!country.bbanPattern.test(bban)) {
    return {
      isValid: false,
      error: `Format bancaire invalide pour ${country.name} (${country.ibanCode}). Exemple : ${country.exampleIban}`,
      electronicIban: electronic,
      formattedIban: formatted
    };
  }

  // 5. MOD-97 checksum algorithm verification
  if (!verifyIbanMod97(electronic)) {
    return {
      isValid: false,
      error: `Clé de contrôle IBAN incorrecte (échec de vérification bancaire MOD-97) pour ${country.name}.`,
      electronicIban: electronic,
      formattedIban: formatted
    };
  }

  return {
    isValid: true,
    electronicIban: electronic,
    formattedIban: formatted
  };
}
