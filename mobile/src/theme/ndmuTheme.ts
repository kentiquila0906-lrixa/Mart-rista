export const NDMU_COLORS = {
  // Official NDMU Primary: Deep Marist / Forest Green
  primary: '#1B4332',
  primaryDark: '#122E22',
  primarySoft: '#E8F3EC',

  // Official NDMU Accent: Warm Academic Gold
  gold: '#C99700',
  goldBright: '#D4AF37',
  goldSoft: '#FEF6DC',
  goldBorder: '#E9C46A',

  // Clean Light Surfaces & Neutrals
  background: '#F6F8F7',
  surface: '#FFFFFF',
  border: '#DCE3DF',
  textPrimary: '#1E293B',
  textSecondary: '#5B6B63',
  textMuted: '#83918A',
  white: '#FFFFFF',

  // Strictly reserved for safety_flagged warnings & anomaly/suspension alerts
  warningBg: '#FFF7ED',
  warningBorder: '#F59E0B',
  warningText: '#9A3412',
  dangerBg: '#FEF2F2',
  dangerBorder: '#DC2626',
  dangerText: '#991B1B',
} as const;

export const NDMU_SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
} as const;

export const NDMU_RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
} as const;

export const NDMU_COLLEGES = ['CEAC', 'CAS', 'CBGA', 'CED', 'CHS'] as const;
export const CONDITION_TAGS = ['Brand New', 'Like New', 'Good', 'Fair'] as const;
export const MEETUP_ZONES = [
  'Main Gate - Alunan Ave',
  'Doherty Gate - Alunan Ave',
  'Pantua Gate - Pantua',
  'Sukayan Gate',
  'CBGA Canteen',
  'Creegan Canteen',
  'Main Canteen',
  'SMC Hall',
  'BRC Hall',
  'Gymnasium',
] as const;

export const MEETUP_ZONE_COORDS: Record<string, { x: `${number}%`; y: `${number}%` }> = {
  'Main Gate - Alunan Ave': { x: '23%', y: '6%' },
  'Doherty Gate - Alunan Ave': { x: '56%', y: '6%' },
  'Sukayan Gate': { x: '6%', y: '21%' },
  'Pantua Gate - Pantua': { x: '61%', y: '92%' },
  'Main Canteen': { x: '33%', y: '19%' },
  'CBGA Canteen': { x: '91%', y: '19%' },
  'Creegan Canteen': { x: '41%', y: '75%' },
  'BRC Hall': { x: '38%', y: '29%' },
  'SMC Hall': { x: '66%', y: '51%' },
  Gymnasium: { x: '56%', y: '74%' },
};
export const PAYMENT_MODES = ['Cash on Meetup', 'QR Ph'] as const;
