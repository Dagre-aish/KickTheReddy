export type Expression = 'idle' | 'hit' | 'dizzy';

export type LimbKey =
  | 'head'
  | 'torso'
  | 'upperArmL'
  | 'lowerArmL'
  | 'upperArmR'
  | 'lowerArmR'
  | 'thighL'
  | 'shinL'
  | 'thighR'
  | 'shinR';

export interface CharacterImages {
  parts: Partial<Record<LimbKey, HTMLImageElement>>;
  headHit?: HTMLImageElement;
  headDizzy?: HTMLImageElement;
  /** Optional single full-body image mapped onto the torso/character if parts aren't split */
  fullBody?: HTMLImageElement;
}

/**
 * Drop separated PNGs into `public/character/` (e.g. `head.png`, `torso.png`, etc.)
 * OR drop a single `public/character/full-body.png` (or use the in-game Upload button).
 */
export const DEFAULT_CHARACTER_PATHS: Partial<Record<LimbKey | 'headHit' | 'headDizzy' | 'fullBody', string>> = {
  head: '/character/head.png',
  headHit: '/character/head-hit.png',
  headDizzy: '/character/head-dizzy.png',
  torso: '/character/torso.png',
  upperArmL: '/character/upper-arm-l.png',
  lowerArmL: '/character/lower-arm-l.png',
  upperArmR: '/character/upper-arm-r.png',
  lowerArmR: '/character/lower-arm-r.png',
  thighL: '/character/thigh-l.png',
  shinL: '/character/shin-l.png',
  thighR: '/character/thigh-r.png',
  shinR: '/character/shin-r.png',
  fullBody: '/character/full-body.png',
};

function tryLoadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function loadDefaultCharacterImages(): Promise<CharacterImages> {
  const result: CharacterImages = { parts: {} };
  const entries = Object.entries(DEFAULT_CHARACTER_PATHS) as Array<[keyof typeof DEFAULT_CHARACTER_PATHS, string]>;

  await Promise.all(
    entries.map(async ([key, url]) => {
      const img = await tryLoadImage(url);
      if (!img) return;
      if (key === 'headHit') result.headHit = img;
      else if (key === 'headDizzy') result.headDizzy = img;
      else if (key === 'fullBody') result.fullBody = img;
      else result.parts[key] = img;
    }),
  );

  return result;
}

export function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Invalid image file'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}
