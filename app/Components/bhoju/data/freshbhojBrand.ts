export interface FurPreset {
  id: string;
  name: string;
  subtitle: string;
  baseColor: string;
  tipColor: string;
  furLength: number;
  furDensity: number;
  curliness: number;
  clumping: number;
  roughness: number;
  specular: number;
}

export type SceneEnvId = 'studio' | 'garden' | 'widget';

export interface EnvPreset {
  id: SceneEnvId;
  name: string;
  subtitle: string;
  bgGradient: string;
  isLightBg: boolean;
  keyColor: string;
  rimColor: string;
  hemiSkyColor: string;
  hemiGroundColor: string;
  hemiIntensity: number;
  keyIntensity: number;
  rimIntensity: number;
  windStrength: number;
  lightAngle: number;
}

export interface MascotNameOption {
  id: string;
  name: string;
  hindiName: string;
  tagline: string;
  recommended?: boolean;
}

export interface SimParams {
  presetId: string;
  environment: SceneEnvId;
  baseColor: string;
  tipColor: string;
  furLength: number;
  furDensity: number;
  curliness: number;
  clumping: number;
  roughness: number;
  specular: number;
  windStrength: number;
  lightAngle: number;
  keyIntensity: number;
  rimIntensity: number;
  keyColor: string;
  rimColor: string;
  hemiSkyColor: string;
  hemiGroundColor: string;
  hemiIntensity: number;
}

export interface QualityBudget {
  isSoftwareGl: boolean;
  shellCount: number;
  strandCount: number;
  strandSegments: number;
  sphereWidthSegments: number;
  sphereHeightSegments: number;
  pixelRatio: number;
  antialias: boolean;
  shadows: boolean;
}

// Exact palette sampled from freshbhoj.com
export const FRESHBHOJ_COLORS = {
  deepForest: '#07261B',
  obsidianMint: '#0D1B1E',
  emeraldSurface: '#0C4A38',
  emeraldMid: '#1B6B4C',
  primaryGreen: '#12865F',
  freshMint: '#34C98A',
  jadeGreen: '#2BBE82',
  aquaHighlight: '#5EE6D0',
  limeZest: '#C6F432',
  mangoGold: '#FFC21A',
  offWhiteMint: '#F2FBF7',
} as const;

export const FUR_PRESETS: FurPreset[] = [
  {
    id: 'freshbhoj-mint',
    name: 'FreshBhoj Mint',
    subtitle: 'Signature Emerald & Mint',
    baseColor: '#0C4A38',
    tipColor: '#34C98A',
    furLength: 0.18,
    furDensity: 0.90,
    curliness: 0.30,
    clumping: 0.40,
    roughness: 0.56,
    specular: 0.44,
  },
  {
    id: 'matcha-lime',
    name: 'Matcha Lime',
    subtitle: 'Zesty Lime Highlight',
    baseColor: '#12865F',
    tipColor: '#C6F432',
    furLength: 0.20,
    furDensity: 0.92,
    curliness: 0.42,
    clumping: 0.44,
    roughness: 0.52,
    specular: 0.48,
  },
  {
    id: 'pista-velvet',
    name: 'Pista Velvet',
    subtitle: 'Soft Pistachio Cream',
    baseColor: '#1B6B4C',
    tipColor: '#5EE6D0',
    furLength: 0.17,
    furDensity: 0.94,
    curliness: 0.20,
    clumping: 0.34,
    roughness: 0.48,
    specular: 0.52,
  },
  {
    id: 'mango-basil',
    name: 'Mango Basil',
    subtitle: 'Warm Golden Tip',
    baseColor: '#14532D',
    tipColor: '#FFC21A',
    furLength: 0.19,
    furDensity: 0.88,
    curliness: 0.46,
    clumping: 0.44,
    roughness: 0.54,
    specular: 0.45,
  },
];

export const ENV_PRESETS: EnvPreset[] = [
  {
    id: 'studio',
    name: 'FreshBhoj Studio',
    subtitle: 'Deep Forest Backdrop',
    bgGradient: 'radial-gradient(circle at 50% 44%, #0C4A38 0%, #07261B 54%, #051610 100%)',
    isLightBg: false,
    keyColor: '#FFFBEB',
    rimColor: '#5EE6D0',
    hemiSkyColor: '#A7F3D0',
    hemiGroundColor: '#07261B',
    hemiIntensity: 0.92,
    keyIntensity: 1.35,
    rimIntensity: 1.25,
    windStrength: 1.15,
    lightAngle: -52,
  },
  {
    id: 'garden',
    name: 'Herb Garden',
    subtitle: 'Daylight Mint Breeze',
    bgGradient: 'linear-gradient(180deg, #12865F 0%, #1B6B4C 48%, #07261B 100%)',
    isLightBg: false,
    keyColor: '#FFF7D6',
    rimColor: '#C6F432',
    hemiSkyColor: '#D1FAE5',
    hemiGroundColor: '#0C4A38',
    hemiIntensity: 1.05,
    keyIntensity: 1.42,
    rimIntensity: 1.15,
    windStrength: 1.45,
    lightAngle: 42,
  },
  {
    id: 'widget',
    name: 'Website Light',
    subtitle: 'Light Embed Preview',
    bgGradient: 'radial-gradient(circle at 50% 42%, #FFFFFF 0%, #ECFDF5 58%, #D1FAE5 100%)',
    isLightBg: true,
    keyColor: '#FFFDF7',
    rimColor: '#34C98A',
    hemiSkyColor: '#FFFFFF',
    hemiGroundColor: '#12865F',
    hemiIntensity: 1.12,
    keyIntensity: 1.28,
    rimIntensity: 0.95,
    windStrength: 1.0,
    lightAngle: -38,
  },
];

export const SUGGESTED_MASCOT_NAMES: MascotNameOption[] = [
  {
    id: 'bhoji',
    name: 'Bhoji',
    hindiName: 'भोजी',
    tagline: 'Direct, warm spin on FreshBhoj — friendly food-reel companion',
    recommended: true,
  },
  {
    id: 'pudina',
    name: 'Pudina',
    hindiName: 'पुदीना',
    tagline: 'Fresh green mint leaf character, playful & memorable',
  },
  {
    id: 'zesty',
    name: 'Zesty',
    hindiName: 'ज़ेस्टी',
    tagline: 'Snappy energy matching FreshBhoj lime & mint highlights',
  },
  {
    id: 'bhoju',
    name: 'Bhoju',
    hindiName: 'भोजू',
    tagline: 'Affectionate Indian buddy name for home-style tiffin & dhabas',
  },
];

export const QUICK_ASSISTANT_PROMPTS = [
  'What can I discover on FreshBhoj reels?',
  'How does In-Person Kitchen Verification work?',
  'Suggest a healthy high-protein tiffin idea',
  'Mochi-style 3D buddy ko website par kaise lagaye?',
];

export function clampSimParam(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

export function sanitizeHex(color: string, fallback: string): string {
  if (typeof color === 'string' && /^#[0-9a-fA-F]{6}$/.test(color.trim())) {
    return color.trim().toUpperCase();
  }
  return fallback;
}

export function getDefaultSimParams(): SimParams {
  const fur = FUR_PRESETS[0];
  const env = ENV_PRESETS[0];
  return {
    presetId: fur.id,
    environment: env.id,
    baseColor: fur.baseColor,
    tipColor: fur.tipColor,
    furLength: fur.furLength,
    furDensity: fur.furDensity,
    curliness: fur.curliness,
    clumping: fur.clumping,
    roughness: fur.roughness,
    specular: fur.specular,
    windStrength: env.windStrength,
    lightAngle: env.lightAngle,
    keyIntensity: env.keyIntensity,
    rimIntensity: env.rimIntensity,
    keyColor: env.keyColor,
    rimColor: env.rimColor,
    hemiSkyColor: env.hemiSkyColor,
    hemiGroundColor: env.hemiGroundColor,
    hemiIntensity: env.hemiIntensity,
  };
}

/**
 * Computes a lightweight adaptive rendering budget so both hardware GPUs
 * and software WebGL launch instantaneously with zero stutter.
 */
export function getQualityBudget(isSoftwareGl: boolean, devicePixelRatio = 1): QualityBudget {
  if (isSoftwareGl) {
    return {
      isSoftwareGl: true,
      shellCount: 14,
      strandCount: 1500,
      strandSegments: 6,
      sphereWidthSegments: 40,
      sphereHeightSegments: 30,
      pixelRatio: 1,
      antialias: false,
      shadows: false,
    };
  }
  return {
    isSoftwareGl: false,
    shellCount: 22,
    strandCount: 5400,
    strandSegments: 8,
    sphereWidthSegments: 48,
    sphereHeightSegments: 36,
    pixelRatio: Math.min(Math.max(1, devicePixelRatio), 2),
    antialias: true,
    shadows: true,
  };
}

export function buildEmbedSnippet(appOrigin: string, mascotName: string, presetId: string): string {
  const safeOrigin = (appOrigin || 'https://your-bhoji-assistant-url').replace(/\/+$/, '');
  const safeName = encodeURIComponent(mascotName || 'Bhoji');
  const safePreset = encodeURIComponent(presetId || 'freshbhoj-mint');
  return `<!-- FreshBhoj 3D AI Assistant Floating Widget -->
<iframe
  src="${safeOrigin}/?widget=1&name=${safeName}&preset=${safePreset}"
  title="${mascotName || 'Bhoji'} — FreshBhoj AI Assistant"
  style="position:fixed;bottom:20px;right:20px;width:360px;height:480px;border:none;border-radius:24px;z-index:9999;background:transparent;"
  allow="microphone"
  loading="lazy"
></iframe>`;
}
