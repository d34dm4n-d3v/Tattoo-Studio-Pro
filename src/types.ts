export const TATTOO_STYLES = [
  'American Traditional Tattoo Style / Old School Tattoo Style',
  'Neo Traditional Tattoo Style',
  'New School Tattoo Style',
  'Black and Grey Tattoo Style',
  'Realism Tattoo Style',
  'Japanese Tattoo Style',
  'Tribal Tattoo Style',
  'Script / Lettering Tattoos',
  'Watercolor Tattoo Style',
  'Geometric Tattoo Style',
  'Fine Line / Minimalist Tattoo Style',
  'Dotwork / Stipple Tattoo Style',
  'Blackwork / Ornamental Tattoo Style',
  'Chicano Tattoo Style',
  'Cyber Sigilism / Biomechanical Tattoo Style',
] as const;

export type TattooStyle = (typeof TATTOO_STYLES)[number];

export const TATTOO_STYLE_OPTIONS: Array<{
  value: TattooStyle;
  label: string;
  subtitle: string;
}> = [
  {
    value: 'American Traditional Tattoo Style / Old School Tattoo Style',
    label: 'American Traditional',
    subtitle: 'Old School',
  },
  {
    value: 'Neo Traditional Tattoo Style',
    label: 'Neo Traditional',
    subtitle: 'Ornamental',
  },
  {
    value: 'New School Tattoo Style',
    label: 'New School',
    subtitle: 'Dynamic Ink',
  },
  {
    value: 'Black and Grey Tattoo Style',
    label: 'Black & Grey',
    subtitle: 'Smooth Wash',
  },
  {
    value: 'Realism Tattoo Style',
    label: 'Realism',
    subtitle: 'Fine Detail',
  },
  {
    value: 'Japanese Tattoo Style',
    label: 'Japanese',
    subtitle: 'Irezumi',
  },
  {
    value: 'Tribal Tattoo Style',
    label: 'Tribal',
    subtitle: 'Bold Flow',
  },
  {
    value: 'Script / Lettering Tattoos',
    label: 'Script & Lettering',
    subtitle: 'Calligraphy',
  },
  {
    value: 'Watercolor Tattoo Style',
    label: 'Watercolor',
    subtitle: 'Ink Wash',
  },
  {
    value: 'Geometric Tattoo Style',
    label: 'Geometric',
    subtitle: 'Sacred Line',
  },
  {
    value: 'Fine Line / Minimalist Tattoo Style',
    label: 'Fine Line',
    subtitle: 'Single Needle',
  },
  {
    value: 'Dotwork / Stipple Tattoo Style',
    label: 'Dotwork',
    subtitle: 'Pointillism',
  },
  {
    value: 'Blackwork / Ornamental Tattoo Style',
    label: 'Blackwork',
    subtitle: 'Bold Solid Ink',
  },
  {
    value: 'Chicano Tattoo Style',
    label: 'Chicano',
    subtitle: 'Fine Greywash',
  },
  {
    value: 'Cyber Sigilism / Biomechanical Tattoo Style',
    label: 'Cyber Sigilism',
    subtitle: 'Biomechanical',
  },
];

export type ImageResolution = '1K' | '2K' | '4K';
export type AspectRatioOption = '1:1' | '3:4' | '4:3' | '9:16';

export type ChatModelId =
  | 'gemini-4-hydrogen'
  | 'gemini-4-carbon'
  | 'gemini-4-neon'
  | 'gemini-3.5-flash-lite';

export interface UserAccount {
  uid: string;
  displayName: string;
  termsAccepted: boolean;
  termsAcceptedAt?: string;
  freeGenerationsUsed: number;
  paidCredits: number;
  subscriptionActive: boolean;
  subscriptionRenewsAt?: string;
  adWatchesTowardCredit?: number;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  emailVerified: boolean;
  phoneNumber: string;
  phoneVerified: boolean;
}

export interface FlashArtwork {
  id: string;
  ownerId: string;
  title: string;
  prompt: string;
  category: TattooStyle;
  imageSize: ImageResolution;
  aspectRatio: AspectRatioOption;
  imageDataUrl: string;
  usedReferenceImage: boolean;
  createdAt?: unknown;
}

export interface BillingTransaction {
  id: string;
  ownerId: string;
  type: 'subscription_monthly' | 'single_credit' | 'ad_reward';
  amountUsd: number;
  status: 'completed';
  createdAt?: unknown;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  modelUsed?: ChatModelId;
  timestamp: string;
}

export interface GeneratedFlashPreview {
  title: string;
  prompt: string;
  category: TattooStyle;
  imageSize: ImageResolution;
  aspectRatio: AspectRatioOption;
  imageUrl: string;
  artistNotes?: string;
  usedReferenceImage: boolean;
}

export const FREE_GENERATION_LIMIT = 10;
export const MONTHLY_SUBSCRIPTION_PRICE = 9.99;
export const SINGLE_GENERATION_PRICE = 1.0;

export const SHOWCASE_FLASH_SHEETS: Array<{
  title: string;
  category: TattooStyle;
  imageUrl: string;
  spec: string;
}> = [
  {
    title: 'Panther & Crimson Dagger',
    category: 'American Traditional Tattoo Style / Old School Tattoo Style',
    imageUrl: '/src/assets/images/flash_american_traditional_1797053252709.jpg',
    spec: 'Bold 9RL · Whip Shading',
  },
  {
    title: 'Storm Dragon & Peonies',
    category: 'Japanese Tattoo Style',
    imageUrl: '/src/assets/images/flash_japanese_irezumi_1797053253382.jpg',
    spec: 'Sumi Wash · Full Sleeve',
  },
  {
    title: 'Raven & Thorn Crown',
    category: 'Neo Traditional Tattoo Style',
    imageUrl: '/src/assets/images/flash_neo_traditional_1797053254928.jpg',
    spec: 'Varied Line · Crimson Accent',
  },
  {
    title: 'Cathedral Hourglass',
    category: 'Black and Grey Tattoo Style',
    imageUrl: '/src/assets/images/flash_black_grey_realism_1797053255398.jpg',
    spec: 'Fine Stipple · 3RL Detail',
  },
];
