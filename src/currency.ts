export interface BanknotePalette {
  paperLight: string;
  paperMid: string;
  paperEdge: string;
  inkDark: string;
  foilAccent: string;
  sealBg: string;
}

export interface CurrencyInfo {
  code: string;
  symbol: string;
  name: string;
  country: string;
  flag: string;
  rate: number; // approximate conversion from base USD for sample data display
  palette: BanknotePalette;
}

export const SUPPORTED_CURRENCIES: CurrencyInfo[] = [
  { code: 'USD', symbol: '$', name: 'US Dollar', country: 'United States', flag: '🇺🇸', rate: 1, palette: { paperLight: '#e3ebd8', paperMid: '#b9ceb0', paperEdge: '#7e9b74', inkDark: '#1f3d23', foilAccent: '#4a7c59', sealBg: '#d5e4cb' } },
  { code: 'NGN', symbol: '₦', name: 'Nigerian Naira', country: 'Nigeria', flag: '🇳🇬', rate: 1450, palette: { paperLight: '#d8efe2', paperMid: '#9cd6b7', paperEdge: '#4d9b72', inkDark: '#0b4f2f', foilAccent: '#d97706', sealBg: '#f6e7bd' } },
  { code: 'GBP', symbol: '£', name: 'British Pound', country: 'United Kingdom', flag: '🇬🇧', rate: 0.79, palette: { paperLight: '#d6ecef', paperMid: '#98ced6', paperEdge: '#488d99', inkDark: '#0f4552', foilAccent: '#7c3aed', sealBg: '#e4d9f7' } },
  { code: 'EUR', symbol: '€', name: 'Euro', country: 'European Union', flag: '🇪🇺', rate: 0.92, palette: { paperLight: '#dce8fc', paperMid: '#9ec0f5', paperEdge: '#4b78c7', inkDark: '#17387a', foilAccent: '#eab308', sealBg: '#fef0c7' } },
  { code: 'CAD', symbol: 'CA$', name: 'Canadian Dollar', country: 'Canada', flag: '🇨🇦', rate: 1.36, palette: { paperLight: '#daf0e1', paperMid: '#9ed9b2', paperEdge: '#4e9668', inkDark: '#124e2b', foilAccent: '#dc2626', sealBg: '#fde2e2' } },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', country: 'Australia', flag: '🇦🇺', rate: 1.52, palette: { paperLight: '#faecd1', paperMid: '#f0cc86', paperEdge: '#b88835', inkDark: '#6e3f08', foilAccent: '#059669', sealBg: '#d1fae5' } },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', country: 'India', flag: '🇮🇳', rate: 83.5, palette: { paperLight: '#f8dfec', paperMid: '#eab0cf', paperEdge: '#b05a89', inkDark: '#701445', foilAccent: '#0d9488', sealBg: '#ccfbf1' } },
  { code: 'ZAR', symbol: 'R', name: 'South African Rand', country: 'South Africa', flag: '🇿🇦', rate: 18.5, palette: { paperLight: '#f5e4d0', paperMid: '#e2bd96', paperEdge: '#a67746', inkDark: '#5e2f0a', foilAccent: '#15803d', sealBg: '#dcfce7' } },
  { code: 'KES', symbol: 'KSh', name: 'Kenyan Shilling', country: 'Kenya', flag: '🇰🇪', rate: 130, palette: { paperLight: '#f5e9cf', paperMid: '#e4c991', paperEdge: '#a6823f', inkDark: '#573b09', foilAccent: '#16a34a', sealBg: '#dcfce7' } },
  { code: 'GHS', symbol: 'GH₵', name: 'Ghanaian Cedi', country: 'Ghana', flag: '🇬🇭', rate: 14.5, palette: { paperLight: '#f7eccd', paperMid: '#e8cd8b', paperEdge: '#ab8a3a', inkDark: '#5e4206', foilAccent: '#b91c1c', sealBg: '#fee2e2' } },
  { code: 'PHP', symbol: '₱', name: 'Philippine Peso', country: 'Philippines', flag: '🇵🇭', rate: 58, palette: { paperLight: '#dceafb', paperMid: '#a5c8f3', paperEdge: '#4f7fc2', inkDark: '#163c7a', foilAccent: '#ca8a04', sealBg: '#fef9c3' } },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', country: 'Japan', flag: '🇯🇵', rate: 155, palette: { paperLight: '#f8f1df', paperMid: '#e5d4ae', paperEdge: '#a68f60', inkDark: '#47341a', foilAccent: '#dc2626', sealBg: '#fee2e2' } },
  { code: 'CNY', symbol: '¥', name: 'Chinese Yuan', country: 'China', flag: '🇨🇳', rate: 7.23, palette: { paperLight: '#fbe0e3', paperMid: '#f2abb4', paperEdge: '#ba5665', inkDark: '#7f1122', foilAccent: '#d97706', sealBg: '#fef3c7' } },
  { code: 'BRL', symbol: 'R$', name: 'Brazilian Real', country: 'Brazil', flag: '🇧🇷', rate: 5.25, palette: { paperLight: '#d8f1f3', paperMid: '#98d7dd', paperEdge: '#47949c', inkDark: '#0d4e57', foilAccent: '#d97706', sealBg: '#fef3c7' } },
  { code: 'MXN', symbol: 'MX$', name: 'Mexican Peso', country: 'Mexico', flag: '🇲🇽', rate: 16.9, palette: { paperLight: '#fae1ee', paperMid: '#eeafd0', paperEdge: '#b55b8a', inkDark: '#731347', foilAccent: '#059669', sealBg: '#d1fae5' } },
  { code: 'AED', symbol: 'AED', name: 'UAE Dirham', country: 'United Arab Emirates', flag: '🇦🇪', rate: 3.67, palette: { paperLight: '#f3ebd6', paperMid: '#dccba1', paperEdge: '#9e8855', inkDark: '#4d3b12', foilAccent: '#15803d', sealBg: '#dcfce7' } },
  { code: 'SAR', symbol: 'SAR', name: 'Saudi Riyal', country: 'Saudi Arabia', flag: '🇸🇦', rate: 3.75, palette: { paperLight: '#dfeedb', paperMid: '#afd4a7', paperEdge: '#5b8c52', inkDark: '#164711', foilAccent: '#b45309', sealBg: '#fef3c7' } },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', country: 'Singapore', flag: '🇸🇬', rate: 1.35, palette: { paperLight: '#ece3fa', paperMid: '#c8b2ef', paperEdge: '#7d62b5', inkDark: '#3f1c7a', foilAccent: '#ca8a04', sealBg: '#fef9c3' } },
  { code: 'NZD', symbol: 'NZ$', name: 'New Zealand Dollar', country: 'New Zealand', flag: '🇳🇿', rate: 1.64, palette: { paperLight: '#dceef6', paperMid: '#a2d2e8', paperEdge: '#4a89a6', inkDark: '#104966', foilAccent: '#0f766e', sealBg: '#ccfbf1' } },
  { code: 'CHF', symbol: 'CHF', name: 'Swiss Franc', country: 'Switzerland', flag: '🇨🇭', rate: 0.91, palette: { paperLight: '#dcf4e6', paperMid: '#9cdbb7', paperEdge: '#47946a', inkDark: '#0b4f2b', foilAccent: '#0284c7', sealBg: '#e0f2fe' } },
  { code: 'TRY', symbol: '₺', name: 'Turkish Lira', country: 'Turkey', flag: '🇹🇷', rate: 32.2, palette: { paperLight: '#fae4d8', paperMid: '#efb69a', paperEdge: '#b86845', inkDark: '#752509', foilAccent: '#be123c', sealBg: '#ffe4e6' } },
  { code: 'EGP', symbol: 'E£', name: 'Egyptian Pound', country: 'Egypt', flag: '🇪🇬', rate: 47, palette: { paperLight: '#f6ecd3', paperMid: '#e3cd98', paperEdge: '#a68b48', inkDark: '#59420d', foilAccent: '#0f766e', sealBg: '#ccfbf1' } },
  { code: 'PKR', symbol: 'Rs', name: 'Pakistani Rupee', country: 'Pakistan', flag: '🇵🇰', rate: 278, palette: { paperLight: '#dcf1e2', paperMid: '#a3d8b2', paperEdge: '#4f9664', inkDark: '#104d24', foilAccent: '#047857', sealBg: '#d1fae5' } },
  { code: 'BDT', symbol: '৳', name: 'Bangladeshi Taka', country: 'Bangladesh', flag: '🇧🇩', rate: 117, palette: { paperLight: '#e0f2e5', paperMid: '#acd8b9', paperEdge: '#549668', inkDark: '#124d26', foilAccent: '#be123c', sealBg: '#ffe4e6' } },
];

export const COUNTRY_CODE_TO_CURRENCY: Record<string, string> = {
  us: 'USD',
  ng: 'NGN',
  gb: 'GBP',
  uk: 'GBP',
  fr: 'EUR',
  de: 'EUR',
  es: 'EUR',
  it: 'EUR',
  nl: 'EUR',
  be: 'EUR',
  at: 'EUR',
  pt: 'EUR',
  ie: 'EUR',
  gr: 'EUR',
  fi: 'EUR',
  ca: 'CAD',
  au: 'AUD',
  in: 'INR',
  za: 'ZAR',
  ke: 'KES',
  gh: 'GHS',
  ph: 'PHP',
  jp: 'JPY',
  cn: 'CNY',
  br: 'BRL',
  mx: 'MXN',
  ae: 'AED',
  sa: 'SAR',
  sg: 'SGD',
  nz: 'NZD',
  ch: 'CHF',
  tr: 'TRY',
  eg: 'EGP',
  pk: 'PKR',
  bd: 'BDT',
};

export function getDefaultCurrency(): CurrencyInfo {
  // Check localStorage first
  try {
    const savedCode = localStorage.getItem('user_preferred_currency');
    if (savedCode) {
      const found = SUPPORTED_CURRENCIES.find(c => c.code === savedCode);
      if (found) return found;
    }
  } catch {}

  // Infer from locale & timezone
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (tz.includes('Lagos') || tz.includes('Nigeria')) {
      return SUPPORTED_CURRENCIES.find(c => c.code === 'NGN')!;
    }
    if (tz.includes('London')) {
      return SUPPORTED_CURRENCIES.find(c => c.code === 'GBP')!;
    }
    if (tz.includes('Paris') || tz.includes('Berlin') || tz.includes('Madrid') || tz.includes('Rome')) {
      return SUPPORTED_CURRENCIES.find(c => c.code === 'EUR')!;
    }
    if (tz.includes('Kolkata') || tz.includes('Calcutta')) {
      return SUPPORTED_CURRENCIES.find(c => c.code === 'INR')!;
    }
    if (tz.includes('Nairobi')) {
      return SUPPORTED_CURRENCIES.find(c => c.code === 'KES')!;
    }
    if (tz.includes('Johannesburg')) {
      return SUPPORTED_CURRENCIES.find(c => c.code === 'ZAR')!;
    }
    if (tz.includes('Accra')) {
      return SUPPORTED_CURRENCIES.find(c => c.code === 'GHS')!;
    }
    if (tz.includes('Manila')) {
      return SUPPORTED_CURRENCIES.find(c => c.code === 'PHP')!;
    }
    if (tz.includes('Tokyo')) {
      return SUPPORTED_CURRENCIES.find(c => c.code === 'JPY')!;
    }
    if (tz.includes('Toronto') || tz.includes('Vancouver')) {
      return SUPPORTED_CURRENCIES.find(c => c.code === 'CAD')!;
    }
    if (tz.includes('Sydney') || tz.includes('Melbourne')) {
      return SUPPORTED_CURRENCIES.find(c => c.code === 'AUD')!;
    }

    const lang = (navigator.language || '').toLowerCase();
    for (const [country, code] of Object.entries(COUNTRY_CODE_TO_CURRENCY)) {
      if (lang.endsWith(`-${country}`) || lang === country) {
        const found = SUPPORTED_CURRENCIES.find(c => c.code === code);
        if (found) return found;
      }
    }
  } catch {}

  return SUPPORTED_CURRENCIES[0]; // USD default
}

export async function detectCurrencyFromCoords(lat: number, lon: number): Promise<CurrencyInfo | null> {
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`);
    if (!res.ok) return null;
    const data = await res.json();
    const countryCode = data.address?.country_code?.toLowerCase();
    if (countryCode && COUNTRY_CODE_TO_CURRENCY[countryCode]) {
      const code = COUNTRY_CODE_TO_CURRENCY[countryCode];
      return SUPPORTED_CURRENCIES.find(c => c.code === code) || null;
    }
  } catch (e) {
    console.warn('Could not detect currency from coords:', e);
  }
  return null;
}

/**
 * Formats a budget or price with the user's active currency symbol
 */
export function formatWithCurrency(priceOrBudget: string | number, currency: CurrencyInfo): string {
  if (typeof priceOrBudget === 'number') {
    return `${currency.symbol}${priceOrBudget.toLocaleString()}`;
  }
  
  const raw = String(priceOrBudget).trim();
  if (!raw) return `${currency.symbol}0`;

  // If hourly rate like "$30/hr"
  const isHourly = raw.toLowerCase().includes('/hr') || raw.toLowerCase().includes('hr');
  
  // Extract numerical digits
  const numMatch = raw.match(/[\d,.]+/);
  if (!numMatch) {
    return `${currency.symbol}${raw}`;
  }
  
  const numStr = numMatch[0].replace(/,/g, '');
  const num = parseFloat(numStr);
  
  if (isNaN(num)) return `${currency.symbol}${raw}`;

  return `${currency.symbol}${num.toLocaleString()}${isHourly ? '/hr' : ''}`;
}
