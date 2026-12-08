import Matter from 'matter-js';
import { sound } from './audio';
import {
  loadDefaultCharacterImages,
  loadImageFromFile,
  type CharacterImages,
  type Expression,
} from './characterConfig';
import {
  ACHIEVEMENTS,
  GENERIC_POPS,
  POP_COLORS,
  POP_WORDS,
  THEMES,
  TOOLS,
  pickLine,
  type StageTheme,
  type ToolType,
} from './gameData';
import { createRagdoll, renderRagdoll, type RagdollLimb, type RagdollRig } from './ragdoll';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  gravity?: number;
  /** If set, drawn as a text glyph (e.g. a comic star) instead of a circle. */
  char?: string;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  life: number;
  color: string;
}

interface BombEntity {
  body: Matter.Body;
  fuse: number;
}

interface BulletEntity {
  body: Matter.Body;
  life: number;
}

interface ZapBeam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
}

interface TornadoEntity {
  x: number;
  y: number;
  life: number;
  phase: number;
}

interface ComicPop {
  x: number;
  y: number;
  text: string;
  life: number;
  maxLife: number;
  angle: number;
  color: string;
  size: number;
}

interface WeaponAnim {
  weapon: 'bat' | 'chicken' | 'glove' | 'mallet';
  x: number;
  y: number;
  dir: number;
  life: number;
  maxLife: number;
}

interface RocketEntity {
  body: Matter.Body;
  life: number;
  trail: number;
}

interface BlackHoleEntity {
  x: number;
  y: number;
  life: number;
  phase: number;
  dmgCd: number;
}

interface Ring {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  maxR: number;
  color: string;
}

interface TimerTask {
  t: number;
  fn: () => void;
}

interface LeaderboardEntry {
  username: string;
  score: number;
}

const STORAGE_KEY = 'reddit-ragdoll-save:v1';

interface SaveState {
  coins: number;
  unlockedTools: ToolType[];
  unlockedAchievements: string[];
  theme: StageTheme;
}

function loadSave(): SaveState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SaveState>;
      return {
        coins: typeof parsed.coins === 'number' ? parsed.coins : 60,
        unlockedTools: Array.isArray(parsed.unlockedTools)
          ? parsed.unlockedTools
          : ['grab', 'slap', 'blaster', 'bomb'],
        unlockedAchievements: Array.isArray(parsed.unlockedAchievements) ? parsed.unlockedAchievements : [],
        theme: parsed.theme ?? 'cardboard',
      };
    }
  } catch {
    // Ignore storage errors
  }
  return {
    coins: 60,
    unlockedTools: ['grab', 'slap', 'blaster', 'bomb'],
    unlockedAchievements: [],
    theme: 'cardboard',
  };
}

function persistSave(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage errors
  }
}

const save = loadSave();

const canvas = document.getElementById('arena') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const scoreEl = document.getElementById('score-val')!;
const coinsEl = document.getElementById('coins-val')!;
const comboEl = document.getElementById('combo-val')!;
const koCountEl = document.getElementById('ko-count')!;
const koBarFill = document.getElementById('ko-bar-fill') as HTMLDivElement;
const toolbarEl = document.getElementById('toolbar')!;
const toastContainer = document.getElementById('toast-container')!;
const btnTheme = document.getElementById('btn-theme')!;
const btnAbout = document.getElementById('btn-about')!;
const btnCloseAbout = document.getElementById('btn-close-about')!;
const aboutPanel = document.getElementById('about-panel')!;
const btnMute = document.getElementById('btn-mute')!;
const btnAchievements = document.getElementById('btn-achievements')!;
const btnCloseAch = document.getElementById('btn-close-ach')!;
const achievementsDialog = document.getElementById('achievements-dialog') as HTMLDialogElement;
const achievementsList = document.getElementById('achievements-list')!;
const btnLeaderboard = document.getElementById('btn-leaderboard')!;
const btnCloseModal = document.getElementById('btn-close-modal')!;
const btnSubmitScore = document.getElementById('btn-submit-score')!;
const charUploadInput = document.getElementById('char-upload') as HTMLInputElement;
const leaderboardDialog = document.getElementById('leaderboard-dialog') as HTMLDialogElement;
const leaderboardList = document.getElementById('leaderboard-list')!;
const playerNameEl = document.getElementById('player-name')!;

const engine = Matter.Engine.create({ gravity: { x: 0, y: 1.15 } });
const world = engine.world;

let width = window.innerWidth;
let height = window.innerHeight;
let dpr = Math.min(window.devicePixelRatio || 1, 2);

let walls: Matter.Body[] = [];
let rig: RagdollRig;
let characterImages: CharacterImages = { parts: {} };

let activeTool: ToolType = 'grab';
let score = 0;
let combo = 1;
let comboTimer = 0;
let koDamage = 0;
const KO_MAX = 350;
let koCount = 0;

let expression: Expression = 'idle';
let expressionTimer = 0;
let hitFlash = 0;
let nukeFlash = 0;
let screenShake = 0;
let frozenTimer = 0;

let speechText = '';
let speechTimer = 0;
let lastQuipAt = 0;
let speechAge = 0;

let hitStop = 0; // freeze-frame time after big hits
let squash = 0; // squash-and-stretch amount
let burnTimer = 0;
let koTimer = 0;
let idleTimer = 0;
let lastPopAt = 0;
let lastLaunchAt = 0;
let burnSmokeCd = 0;
let holdSoundCd = 0;

// --- Hold-and-swing melee state ---
let pointerInside = false;
let tipReady = false;
const tip = { x: 0, y: 0 }; // weapon head position
const tipPrev = { x: 0, y: 0 };
const gripPrev = { x: 0, y: 0 };
let tipSpeed = 0; // px per frame (60fps) of the weapon head
let swingDirX = 1;
let swingDirY = 0;
let meleeHitCd = 0;
let whooshCd = 0;
let swingHintShown = false;
const swingTrail: Array<{ x: number; y: number }> = [];

let pointerDown = false;
let pointerX = 0;
let pointerY = 0;
let holdCooldown = 0;

const particles: Particle[] = [];
const floatingTexts: FloatingText[] = [];
const anvils: Matter.Body[] = [];
const bombs: BombEntity[] = [];
const bullets: BulletEntity[] = [];
const zapBeams: ZapBeam[] = [];
const tornadoes: TornadoEntity[] = [];
const comicPops: ComicPop[] = [];
const weaponAnims: WeaponAnim[] = [];
const rockets: RocketEntity[] = [];
const blackHoles: BlackHoleEntity[] = [];
const rings: Ring[] = [];
const timers: TimerTask[] = [];

const mouse = Matter.Mouse.create(canvas);
const mouseConstraint = Matter.MouseConstraint.create(engine, {
  mouse,
  constraint: {
    stiffness: 0.22,
    render: { visible: false },
  },
});
Matter.Composite.add(world, mouseConstraint);
Matter.Events.on(mouseConstraint, 'startdrag', () => {
  idleTimer = 0;
  sayLine('grab', true);
});

function showToast(msg: string): void {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  toastContainer.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

function unlockAchievement(id: string): void {
  if (save.unlockedAchievements.includes(id)) return;
  const def = ACHIEVEMENTS.find((a) => a.id === id);
  if (!def) return;
  save.unlockedAchievements.push(id);
  save.coins += def.reward;
  persistSave();
  updateCoinUI();
  sound.playCoin();
  showToast(`🎖️ ${def.title} (+${def.reward} 🪙)`);
}

function updateCoinUI(): void {
  coinsEl.textContent = `🪙 ${save.coins.toLocaleString()}`;
  renderToolbar();
}

function sayLine(key: string, force = false): void {
  const now = performance.now();
  if (!force && now - lastQuipAt < 1400) return;
  lastQuipAt = now;
  speechText = pickLine(key);
  speechTimer = 2.0;
  speechAge = 0;
  sound.playVoice(speechText === speechText.toUpperCase() ? 1.35 : 0.9 + Math.random() * 0.3);
}

function rebuildWalls(): void {
  if (walls.length > 0) {
    Matter.Composite.remove(world, walls);
  }
  const t = 80;
  walls = [
    Matter.Bodies.rectangle(width / 2, -t / 2, width + t * 2, t, { isStatic: true, label: 'wall' }),
    Matter.Bodies.rectangle(width / 2, height + t / 2, width + t * 2, t, { isStatic: true, label: 'wall' }),
    Matter.Bodies.rectangle(-t / 2, height / 2, t, height + t * 2, { isStatic: true, label: 'wall' }),
    Matter.Bodies.rectangle(width + t / 2, height / 2, t, height + t * 2, { isStatic: true, label: 'wall' }),
  ];
  Matter.Composite.add(world, walls);
}

function resizeCanvas(): void {
  const rect = canvas.parentElement?.getBoundingClientRect();
  width = rect ? rect.width : window.innerWidth;
  height = rect ? rect.height : window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  mouse.pixelRatio = dpr;
  rebuildWalls();
}

function spawnRagdoll(): void {
  if (rig) {
    Matter.Composite.remove(world, rig.composite);
  }
  const scale = Math.max(0.75, Math.min(1.15, Math.min(width, height) / 620));
  rig = createRagdoll(width / 2, height * 0.38, scale);
  Matter.Composite.add(world, rig.composite);
  frozenTimer = 0;
}

function triggerKO(): void {
  koDamage = 0;
  koCount += 1;
  koCountEl.textContent = `${koCount} KOs`;
  koBarFill.style.width = '0%';

  const bonusCoins = 35 + koCount * 5;
  save.coins += bonusCoins;
  persistSave();
  updateCoinUI();

  sound.playKO();
  screenShake = Math.max(screenShake, 16);
  sayLine('ko', true);
  sound.playChaChing();
  koTimer = 2.4;
  expression = 'dizzy';
  expressionTimer = 2.4;
  hitStop = Math.max(hitStop, 0.12);
  spawnComicPop(rig.torso.position.x, rig.torso.position.y - 70, 'K.O.!', 56);
  spawnStars(rig.head.position.x, rig.head.position.y, 8);
  showToast(`💥 K.O.! +${bonusCoins} 🪙`);
  unlockAchievement('first_ko');

  spawnParticles(rig.torso.position.x, rig.torso.position.y, 26, '#fde047', 8.5, 0.25);
  floatingTexts.push({
    x: rig.torso.position.x,
    y: rig.torso.position.y - 50,
    text: `K.O.! +${bonusCoins}🪙`,
    life: 1.3,
    color: '#fde047',
  });

  for (const body of rig.allBodies) {
    Matter.Body.setVelocity(body, {
      x: (Math.random() - 0.5) * 18,
      y: -14 - Math.random() * 6,
    });
  }
  // K.O. spin-out
  Matter.Body.setAngularVelocity(rig.torso, (Math.random() < 0.5 ? -1 : 1) * 0.45);
}

function addDamage(points: number, x: number, y: number, color = '#facc15', source: string = activeTool): void {
  if (points <= 0) return;
  unlockAchievement('first_hit');

  const prevCombo = combo;
  combo = Math.min(25, combo + 1);
  comboTimer = 2.0;
  if (combo >= 10) unlockAchievement('combo_10');
  if (combo !== prevCombo && combo % 5 === 0) {
    sound.playComboUp(combo);
    sayLine('combo', true);
    spawnComicPop(x, y - 60, `${combo}x COMBO!`, 30);
  }

  const gained = Math.round(points * (1 + (combo - 1) * 0.15));
  score += gained;
  const coinsEarned = Math.max(1, Math.floor(gained / 15));
  save.coins += coinsEarned;
  persistSave();

  scoreEl.textContent = score.toLocaleString();
  coinsEl.textContent = `🪙 ${save.coins.toLocaleString()}`;
  comboEl.textContent = `x${combo}`;

  idleTimer = 0;
  expression = points >= 30 ? 'dizzy' : 'hit';
  expressionTimer = 0.7;
  hitFlash = 1.0;

  const continuous = source === 'flame' || source === 'freeze' || source === 'chainsaw';

  // Juice that scales with damage: shake, squash, hit-stop, comic stars
  if (!continuous) {
    screenShake = Math.max(screenShake, Math.min(18, points / 5));
    squash = Math.max(squash, Math.min(0.38, points / 120));
    if (points >= 40) hitStop = Math.max(hitStop, 0.07);
    else if (points >= 25) hitStop = Math.max(hitStop, 0.04);
    if (points >= 20) spawnStars(x, y, Math.min(6, 2 + Math.floor(points / 25)));
  }
  if (source === 'flame' || source === 'rocket' || source === 'bomb' || source === 'nuke') {
    burnTimer = Math.max(burnTimer, source === 'flame' ? 2.5 : 4);
  }

  // Comic "BAM!" word pops
  const nowMs = performance.now();
  const popGap = continuous ? 600 : points >= 40 ? 0 : 160;
  if ((points >= 12 || POP_WORDS[source]) && nowMs - lastPopAt >= popGap) {
    lastPopAt = nowMs;
    const weakSwing = (source === 'bat' || source === 'glove' || source === 'mallet' || source === 'slap') && points < 30;
    const word =
      (weakSwing ? undefined : POP_WORDS[source]) ??
      (points >= 45 ? 'SMASH!' : GENERIC_POPS[Math.floor(Math.random() * GENERIC_POPS.length)]);
    spawnComicPop(x, y, word, 26 + Math.min(26, points / 3));
  }

  floatingTexts.push({
    x: x + (Math.random() - 0.5) * 24,
    y: y - 16,
    text: `+${gained}`,
    life: 0.85,
    color,
  });

  koDamage += points;
  koBarFill.style.width = `${Math.min(100, (koDamage / KO_MAX) * 100)}%`;

  // Dialogue: weapon-specific lines, with "near K.O." pleading when low on health
  if (koDamage < KO_MAX) {
    if (koDamage / KO_MAX > 0.75 && Math.random() < 0.5) sayLine('nearKo');
    else if (Math.random() < (continuous ? 0.2 : source === 'impact' ? 0.25 : 0.65)) sayLine(source);
  }

  if (koDamage >= KO_MAX) {
    triggerKO();
  }
}

function spawnParticles(
  x: number,
  y: number,
  count: number,
  color: string,
  speed = 6,
  gravity = 0.18,
): void {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const mag = (0.3 + Math.random() * 0.7) * speed;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * mag,
      vy: Math.sin(angle) * mag,
      life: 0.4 + Math.random() * 0.35,
      maxLife: 0.75,
      size: 2.5 + Math.random() * 4,
      color,
      gravity,
    });
  }
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeOutBack(t: number): number {
  const k = Math.min(1, Math.max(0, t)) - 1;
  return 1 + 2.70158 * k * k * k + 1.70158 * k * k;
}

function schedule(delay: number, fn: () => void): void {
  timers.push({ t: delay, fn });
}

function spawnComicPop(x: number, y: number, text: string, size = 34): void {
  comicPops.push({
    x: x + (Math.random() - 0.5) * 30,
    y: y - 30,
    text,
    life: 0.8,
    maxLife: 0.8,
    angle: (Math.random() - 0.5) * 0.5,
    color: POP_COLORS[Math.floor(Math.random() * POP_COLORS.length)],
    size,
  });
  if (comicPops.length > 8) comicPops.shift();
}

/** Blood-free comic stars that burst out of a hit. */
function spawnStars(x: number, y: number, count: number): void {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const mag = 2 + Math.random() * 4;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * mag,
      vy: Math.sin(angle) * mag - 2,
      life: 0.65,
      maxLife: 0.65,
      size: 5 + Math.random() * 2.5,
      color: Math.random() < 0.5 ? '#fde047' : '#fef9c3',
      gravity: 0.15,
      char: '★',
    });
  }
}

function explode(bx: number, by: number, radius: number, power: number, dmg: number, source: string): void {
  sound.playBoom();
  screenShake = Math.max(screenShake, 16);
  spawnParticles(bx, by, 28, '#f97316', 9);
  spawnParticles(bx, by, 14, '#fef08a', 6);
  spawnParticles(bx, by, 12, '#475569', 4, -0.04);
  rings.push({ x: bx, y: by, life: 0.4, maxLife: 0.4, maxR: radius, color: '#fde68a' });

  let hit = false;
  for (const body of rig.allBodies) {
    const dx = body.position.x - bx;
    const dy = body.position.y - by;
    const dist = Math.max(20, Math.hypot(dx, dy));
    if (dist < radius) {
      const force = power * (1 - dist / radius);
      const angle = Math.atan2(dy, dx);
      Matter.Body.applyForce(body, body.position, {
        x: Math.cos(angle) * force,
        y: Math.sin(angle) * force - 0.05,
      });
      hit = true;
    }
  }
  if (hit) {
    addDamage(dmg, rig.torso.position.x, rig.torso.position.y, '#fb923c', source);
    if (source === 'rocket') unlockAchievement('rocketeer');
  }
}

/** Radial melee hit: pushes every limb in range and damages if the doll was reached. */
function meleeHit(
  x: number,
  y: number,
  radius: number,
  force: number,
  dmg: number,
  color: string,
  source: string,
  lift = 0.05,
): boolean {
  for (const body of rig.allBodies) {
    const dx = body.position.x - x;
    const dy = body.position.y - y;
    const dist = Math.hypot(dx, dy);
    if (dist < radius) {
      const f = force * (1 - (dist / radius) * 0.6);
      const a = Math.atan2(dy, dx);
      Matter.Body.applyForce(body, body.position, {
        x: Math.cos(a) * f,
        y: Math.sin(a) * f - lift,
      });
    }
  }
  const reached =
    Math.hypot(rig.torso.position.x - x, rig.torso.position.y - y) < radius + 20 ||
    Math.hypot(rig.head.position.x - x, rig.head.position.y - y) < radius + 20;
  if (reached) addDamage(dmg, rig.torso.position.x, rig.torso.position.y, color, source);
  return reached;
}

/**
 * Hold-and-swing melee weapons. The weapon follows your pointer; swing speed of the
 * weapon head decides damage + knockback. 'pole' weapons lag/whip behind the hand
 * (bat, mallet, chicken); 'direct' weapons are the hand itself (glove, slap).
 */
interface MeleeSpec {
  kind: 'pole' | 'direct';
  length: number;
  headFrac: number; // where the hitting part starts along the pole (0..1)
  thick: number; // hit radius around the head
  minSpeed: number; // px/frame needed to count as a hit
  dmg: number;
  force: number;
  spring: number;
  damp: number;
  sound: 'bat' | 'punch' | 'bonk' | 'squeak' | 'slap';
  color: string;
}

const MELEE: Partial<Record<ToolType, MeleeSpec>> = {
  bat: { kind: 'pole', length: 140, headFrac: 0.4, thick: 14, minSpeed: 12, dmg: 60, force: 0.24, spring: 0.09, damp: 0.9, sound: 'bat', color: '#fde047' },
  mallet: { kind: 'pole', length: 115, headFrac: 0.8, thick: 34, minSpeed: 10, dmg: 55, force: 0.2, spring: 0.07, damp: 0.93, sound: 'bonk', color: '#fb923c' },
  chicken: { kind: 'pole', length: 105, headFrac: 0.55, thick: 22, minSpeed: 9, dmg: 10, force: 0.07, spring: 0.1, damp: 0.9, sound: 'squeak', color: '#fef08a' },
  glove: { kind: 'direct', length: 0, headFrac: 1, thick: 38, minSpeed: 14, dmg: 50, force: 0.22, spring: 0, damp: 0, sound: 'punch', color: '#f87171' },
  slap: { kind: 'direct', length: 0, headFrac: 1, thick: 46, minSpeed: 12, dmg: 30, force: 0.14, spring: 0, damp: 0, sound: 'slap', color: '#f472b6' },
};

function pointToSegmentDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const abx = bx - ax;
  const aby = by - ay;
  const l2 = abx * abx + aby * aby;
  let t = l2 > 0 ? ((px - ax) * abx + (py - ay) * aby) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + abx * t), py - (ay + aby * t));
}

function limbHitRadius(limb: RagdollLimb): number {
  return limb.isCircle && limb.radius ? limb.radius : Math.max(limb.width, limb.height) * 0.42;
}

/** Puts the weapon head into its resting pose (no startup burst of speed). */
function resetWeaponTip(): void {
  const spec = MELEE[activeTool];
  const toward = rig.torso.position.x < pointerX ? -1 : 1;
  const len = spec?.length ?? 0;
  tip.x = pointerX + Math.sin(0.55) * len * toward;
  tip.y = pointerY - Math.cos(0.55) * len;
  if (spec?.kind === 'direct') {
    tip.x = pointerX;
    tip.y = pointerY;
  }
  tipPrev.x = tip.x;
  tipPrev.y = tip.y;
  gripPrev.x = pointerX;
  gripPrev.y = pointerY;
  tipSpeed = 0;
  swingTrail.length = 0;
  tipReady = true;
}

/** Sweeps the weapon head between last frame and now, so fast swings can't skip through the doll. */
function findMeleeContact(spec: MeleeSpec): { x: number; y: number } | null {
  for (let k = 1; k <= 3; k++) {
    const t = k / 3;
    const gx = gripPrev.x + (pointerX - gripPrev.x) * t;
    const gy = gripPrev.y + (pointerY - gripPrev.y) * t;
    const tx = tipPrev.x + (tip.x - tipPrev.x) * t;
    const ty = tipPrev.y + (tip.y - tipPrev.y) * t;
    let ax = tx;
    let ay = ty;
    if (spec.kind === 'pole') {
      ax = gx + (tx - gx) * spec.headFrac;
      ay = gy + (ty - gy) * spec.headFrac;
    }
    for (const limb of rig.limbs) {
      const bp = limb.body.position;
      if (pointToSegmentDist(bp.x, bp.y, ax, ay, tx, ty) < limbHitRadius(limb) + spec.thick) {
        return { x: bp.x, y: bp.y };
      }
    }
  }
  return null;
}

function applyMeleeHit(spec: MeleeSpec, cx: number, cy: number): void {
  const tool = activeTool;
  const power = Math.min(1.4, (tipSpeed - spec.minSpeed) / 35 + 0.25);
  meleeHitCd = tool === 'mallet' ? 0.3 : 0.22;

  // Knockback follows the swing direction (75%) mixed with "away from the impact" (25%)
  const f = spec.force * power;
  const radius = 170;
  for (const body of rig.allBodies) {
    const dx = body.position.x - cx;
    const dy = body.position.y - cy;
    const dist = Math.hypot(dx, dy);
    if (dist < radius) {
      const w = 1 - (dist / radius) * 0.6;
      const rl = Math.max(1, dist);
      Matter.Body.applyForce(body, body.position, {
        x: (swingDirX * 0.75 + (dx / rl) * 0.25) * f * w,
        y: (swingDirY * 0.75 + (dy / rl) * 0.25) * f * w - 0.03 * power,
      });
    }
  }

  // Sound scales with swing strength
  sound.playImpact(Math.min(1, power));
  if (spec.sound === 'bat') sound.playBatCrack();
  else if (spec.sound === 'punch') sound.playPunch();
  else if (spec.sound === 'bonk') sound.playBonk();
  else if (spec.sound === 'squeak') sound.playSqueak();
  else sound.playSlap();

  spawnParticles(cx, cy, 6 + Math.round(power * 8), spec.color, 4 + power * 4);
  screenShake = Math.max(screenShake, 4 + power * 10);
  if (tool === 'mallet') rings.push({ x: cx, y: cy, life: 0.3, maxLife: 0.3, maxR: 120, color: '#fef08a' });

  addDamage(Math.max(4, Math.round(spec.dmg * power)), cx, cy, spec.color, tool);
  if (tool === 'bat') unlockAchievement('home_run');
  if (tool === 'chicken') unlockAchievement('fowl_play');
}

function updateMelee(dt: number): void {
  meleeHitCd -= dt;
  whooshCd -= dt;
  const spec = MELEE[activeTool];
  if (!spec || !(pointerInside || pointerDown)) {
    tipReady = false;
    tipSpeed = 0;
    if (swingTrail.length) swingTrail.shift();
    return;
  }
  if (!tipReady) resetWeaponTip();

  const dtn = Math.min(2, Math.max(0.5, dt * 60));

  if (spec.kind === 'pole') {
    // Rope-like pole: the head lags behind the hand and whips around, gently pulled to a "held up" pose
    const toward = rig.torso.position.x < pointerX ? -1 : 1;
    const rx = pointerX + Math.sin(0.55) * spec.length * toward;
    const ry = pointerY - Math.cos(0.55) * spec.length;
    const spring = Math.min(0.5, spec.spring * dtn);
    const damp = Math.pow(spec.damp, dtn);
    const vx = (tip.x - tipPrev.x) * damp;
    const vy = (tip.y - tipPrev.y) * damp;
    const ox = tip.x;
    const oy = tip.y;
    tip.x = ox + vx + (rx - ox) * spring;
    tip.y = oy + vy + (ry - oy) * spring + 0.25 * dtn;
    tipPrev.x = ox;
    tipPrev.y = oy;
    const ddx = tip.x - pointerX;
    const ddy = tip.y - pointerY;
    const dd = Math.max(1, Math.hypot(ddx, ddy));
    tip.x = pointerX + (ddx / dd) * spec.length;
    tip.y = pointerY + (ddy / dd) * spec.length;
  } else {
    tipPrev.x = tip.x;
    tipPrev.y = tip.y;
    tip.x = pointerX;
    tip.y = pointerY;
  }

  const mx = tip.x - tipPrev.x;
  const my = tip.y - tipPrev.y;
  const dist = Math.hypot(mx, my);
  tipSpeed = dist / dtn;
  if (dist > 0.5) {
    swingDirX = mx / dist;
    swingDirY = my / dist;
  }

  if (tipSpeed > spec.minSpeed * 0.7) {
    swingTrail.push({ x: tip.x, y: tip.y });
    if (swingTrail.length > 8) swingTrail.shift();
  } else if (swingTrail.length) {
    swingTrail.shift();
  }

  if (tipSpeed > spec.minSpeed * 1.1 && whooshCd <= 0) {
    sound.playWhoosh(Math.min(1, tipSpeed / 50));
    whooshCd = 0.28;
  }
  const contact = findMeleeContact(spec);
  if (contact) {
    if (tipSpeed >= spec.minSpeed && meleeHitCd <= 0) {
      applyMeleeHit(spec, contact.x, contact.y);
    } else if (tipSpeed < spec.minSpeed && !swingHintShown) {
      swingHintShown = true;
      showToast('💡 Swing faster for a harder hit!');
    }
  }

  gripPrev.x = pointerX;
  gripPrev.y = pointerY;
}

Matter.Events.on(engine, 'collisionStart', (event) => {
  for (const pair of event.pairs) {
    // Rockets explode on anything they touch (handled in the game loop)
    if (pair.bodyA.label === 'rocket' || pair.bodyB.label === 'rocket') {
      if (pair.bodyA.label === 'rocket') pair.bodyA.label = 'rocket:spent';
      if (pair.bodyB.label === 'rocket') pair.bodyB.label = 'rocket:spent';
      continue;
    }

    const isRagdollA = pair.bodyA.label.startsWith('ragdoll:');
    const isRagdollB = pair.bodyB.label.startsWith('ragdoll:');
    const isBulletA = pair.bodyA.label === 'bullet' || pair.bodyA.label === 'pellet';
    const isBulletB = pair.bodyB.label === 'bullet' || pair.bodyB.label === 'pellet';

    if ((isRagdollA && isBulletB) || (isRagdollB && isBulletA)) {
      const target = isRagdollA ? pair.bodyA : pair.bodyB;
      const bullet = isBulletA ? pair.bodyA : pair.bodyB;
      const isPellet = bullet.label === 'pellet';
      bullet.label = 'bullet:spent';
      addDamage(isPellet ? 8 : 14, target.position.x, target.position.y, '#facc15', isPellet ? 'shotgun' : 'blaster');
      spawnParticles(target.position.x, target.position.y, 6, '#fb923c', 4);
      continue;
    }

    if (!isRagdollA && !isRagdollB) continue;

    const relVx = pair.bodyA.velocity.x - pair.bodyB.velocity.x;
    const relVy = pair.bodyA.velocity.y - pair.bodyB.velocity.y;
    const impact = Math.hypot(relVx, relVy);

    if (impact > 6.5) {
      const targetBody = isRagdollA ? pair.bodyA : pair.bodyB;
      const dmg = Math.min(80, Math.floor((impact - 5) * 3));
      const isAnvil = pair.bodyA.label === 'anvil' || pair.bodyB.label === 'anvil';
      if (isAnvil) {
        sound.playClang();
        screenShake = Math.max(screenShake, 10);
      } else {
        sound.playThud(Math.min(1, impact / 22));
      }
      addDamage(
        dmg,
        targetBody.position.x,
        targetBody.position.y,
        isAnvil ? '#fb923c' : '#fde047',
        isAnvil ? 'anvil' : 'impact',
      );
      spawnParticles(targetBody.position.x, targetBody.position.y, 7, '#fbbf24', 4.5);
    }
  }
});

function getCanvasCoords(e: PointerEvent): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  return {
    x: e.clientX - rect.left,
    y: e.clientY - rect.top,
  };
}

function fireBlaster(x: number, y: number): void {
  sound.playShot();
  const target = rig.torso.position;
  const angle = Math.atan2(target.y - y, target.x - x) + (Math.random() - 0.5) * 0.14;
  const bullet = Matter.Bodies.circle(x, y, 5, {
    density: 0.008,
    restitution: 0.4,
    frictionAir: 0.002,
    label: 'bullet',
  });
  Matter.Body.setVelocity(bullet, { x: Math.cos(angle) * 26, y: Math.sin(angle) * 26 });
  Matter.Composite.add(world, bullet);
  bullets.push({ body: bullet, life: 1.2 });
  spawnParticles(x, y, 4, '#fef08a', 4, 0.05);
}

function triggerToolAt(x: number, y: number): void {
  const dir = x < rig.torso.position.x ? 1 : -1;

  if (activeTool === 'slap') {
    sound.playSlap();
    spawnParticles(x, y, 12, '#f472b6', 6);
    screenShake = Math.max(screenShake, 6);

    for (const body of rig.allBodies) {
      const dx = body.position.x - x;
      const dy = body.position.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist < 150) {
        const forceMag = 0.095 * (1 - dist / 150);
        const angle = Math.atan2(dy, dx);
        Matter.Body.applyForce(body, body.position, {
          x: Math.cos(angle) * forceMag,
          y: Math.sin(angle) * forceMag - 0.04,
        });
      }
    }
    if (Math.hypot(rig.torso.position.x - x, rig.torso.position.y - y) < 170) {
      addDamage(25, rig.torso.position.x, rig.torso.position.y, '#f472b6');
    }
  } else if (activeTool === 'blaster') {
    fireBlaster(x, y);
  } else if (activeTool === 'bat') {
    weaponAnims.push({ weapon: 'bat', x, y, dir, life: 0.4, maxLife: 0.4 });
    sound.playWhoosh(0.9);
    schedule(0.14, () => {
      sound.playBatCrack();
      spawnParticles(x, y, 12, '#fde68a', 7);
      screenShake = Math.max(screenShake, 14);
      if (meleeHit(x, y, 170, 0.2, 45, '#fde047', 'bat', 0.06)) unlockAchievement('home_run');
    });
  } else if (activeTool === 'glove') {
    weaponAnims.push({ weapon: 'glove', x, y, dir, life: 0.45, maxLife: 0.45 });
    sound.playWhoosh(0.6);
    schedule(0.16, () => {
      sound.playPunch();
      spawnParticles(x, y, 10, '#fecaca', 6);
      meleeHit(x, y, 140, 0.17, 38, '#f87171', 'glove', 0.03);
    });
  } else if (activeTool === 'mallet') {
    weaponAnims.push({ weapon: 'mallet', x, y, dir, life: 0.45, maxLife: 0.45 });
    sound.playWhoosh(0.5);
    schedule(0.17, () => {
      sound.playBonk();
      spawnParticles(x, y, 14, '#fde047', 6);
      rings.push({ x, y, life: 0.3, maxLife: 0.3, maxR: 120, color: '#fef08a' });
      meleeHit(x, y, 140, 0.12, 40, '#fb923c', 'mallet', -0.02);
    });
  } else if (activeTool === 'chicken') {
    weaponAnims.push({ weapon: 'chicken', x, y, dir, life: 0.4, maxLife: 0.4 });
    sound.playWhoosh(0.4);
    schedule(0.14, () => {
      sound.playSqueak();
      spawnParticles(x, y, 8, '#fef3c7', 5);
      if (meleeHit(x, y, 130, 0.05, 6, '#fef08a', 'chicken', 0.02)) unlockAchievement('fowl_play');
    });
  } else if (activeTool === 'shotgun') {
    sound.playShotgun();
    screenShake = Math.max(screenShake, 9);
    const target = rig.torso.position;
    const base = Math.atan2(target.y - y, target.x - x);
    for (let i = 0; i < 7; i++) {
      const a = base + (Math.random() - 0.5) * 0.5;
      const speed = 24 + Math.random() * 4;
      const pellet = Matter.Bodies.circle(x, y, 4, {
        density: 0.006,
        restitution: 0.3,
        frictionAir: 0.002,
        label: 'pellet',
      });
      Matter.Body.setVelocity(pellet, { x: Math.cos(a) * speed, y: Math.sin(a) * speed });
      Matter.Composite.add(world, pellet);
      bullets.push({ body: pellet, life: 0.9 });
    }
    spawnParticles(x, y, 10, '#fef08a', 7, 0.02);
    spawnParticles(x, y, 6, '#f97316', 5, 0.02);
  } else if (activeTool === 'rocket') {
    if (rockets.length >= 3) return;
    sound.playRocketLaunch();
    const target = rig.torso.position;
    const a = Math.atan2(target.y - y, target.x - x);
    const body = Matter.Bodies.circle(x, y, 9, {
      density: 0.01,
      frictionAir: 0,
      restitution: 0,
      label: 'rocket',
    });
    Matter.Body.setVelocity(body, { x: Math.cos(a) * 12, y: Math.sin(a) * 12 });
    Matter.Composite.add(world, body);
    rockets.push({ body, life: 3.5, trail: 0 });
  } else if (activeTool === 'blackhole') {
    if (blackHoles.length >= 2) blackHoles.shift();
    blackHoles.push({ x, y, life: 4, phase: 0, dmgCd: 0 });
    sound.playBlackHole();
  } else if (activeTool === 'anvil') {
    const anvil = Matter.Bodies.rectangle(x, Math.max(40, y - 140), 68, 44, {
      density: 0.02,
      restitution: 0.15,
      friction: 0.7,
      label: 'anvil',
    });
    anvils.push(anvil);
    Matter.Composite.add(world, anvil);
    if (anvils.length > 5) {
      const oldest = anvils.shift();
      if (oldest) Matter.Composite.remove(world, oldest);
    }
  } else if (activeTool === 'bomb') {
    const bomb = Matter.Bodies.circle(x, y, 16, {
      restitution: 0.65,
      density: 0.004,
      label: 'bomb',
    });
    Matter.Composite.add(world, bomb);
    bombs.push({ body: bomb, fuse: 1.0 });
  } else if (activeTool === 'zap') {
    sound.playZap();
    screenShake = Math.max(screenShake, 7);
    const target = rig.torso.position;
    zapBeams.push({ x1: x, y1: y, x2: target.x, y2: target.y, life: 0.22 });
    spawnParticles(target.x, target.y, 16, '#38bdf8', 7);

    const angle = Math.atan2(target.y - y, target.x - x);
    for (const body of rig.allBodies) {
      Matter.Body.applyForce(body, body.position, {
        x: Math.cos(angle) * 0.06,
        y: Math.sin(angle) * 0.06 - 0.03,
      });
    }
    addDamage(35, target.x, target.y, '#38bdf8');
  } else if (activeTool === 'tornado') {
    tornadoes.push({ x, y, life: 4.0, phase: 0 });
    sound.playZap();
  } else if (activeTool === 'nuke') {
    unlockAchievement('nuked');
    sound.playBoom();
    nukeFlash = 1.0;
    screenShake = 26;
    rings.push({ x, y, life: 0.7, maxLife: 0.7, maxR: 700, color: '#ffffff' });
    spawnParticles(x, y, 50, '#f97316', 12, 0.08);
    spawnParticles(x, y, 30, '#fef08a', 9, 0.04);
    spawnParticles(x, y, 25, '#94a3b8', 6, -0.06);

    for (const body of rig.allBodies) {
      const dx = body.position.x - x;
      const dy = body.position.y - y;
      const angle = Math.atan2(dy, dx);
      Matter.Body.applyForce(body, body.position, {
        x: Math.cos(angle) * 0.22,
        y: Math.sin(angle) * 0.22 - 0.12,
      });
    }
    addDamage(180, rig.torso.position.x, rig.torso.position.y, '#ef4444');
  }
}

canvas.addEventListener('pointerdown', (e) => {
  const { x, y } = getCanvasCoords(e);
  pointerDown = true;
  pointerInside = true;
  pointerX = x;
  pointerY = y;
  if (activeTool === 'grab') return;
  if (MELEE[activeTool]) return; // melee weapons are swing-only: clicking/tapping does nothing
  triggerToolAt(x, y);
  holdCooldown = 0.12;
});

canvas.addEventListener('pointermove', (e) => {
  const { x, y } = getCanvasCoords(e);
  pointerX = x;
  pointerY = y;
  pointerInside = true;
});

canvas.addEventListener('pointerenter', () => {
  pointerInside = true;
});

canvas.addEventListener('pointerleave', () => {
  pointerInside = false;
});

window.addEventListener('pointerup', () => {
  pointerDown = false;
});

function setTool(tool: ToolType): void {
  activeTool = tool;
  tipReady = false;
  swingTrail.length = 0;
  canvas.className = `tool-${tool}`;
  mouseConstraint.collisionFilter.mask = tool === 'grab' ? 0xffffffff : 0;
  renderToolbar();
}

function renderToolbar(): void {
  toolbarEl.innerHTML = '';
  for (const t of TOOLS) {
    const unlocked = save.unlockedTools.includes(t.id);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `tool-btn${activeTool === t.id ? ' active' : ''}${unlocked ? '' : ' locked'}`;
    btn.title = unlocked ? t.name : `Unlock ${t.name} for ${t.cost} Coins`;

    const icon = document.createElement('span');
    icon.className = 'tool-icon';
    icon.textContent = unlocked ? t.icon : '🔒';

    const name = document.createElement('span');
    name.className = 'tool-name';
    name.textContent = t.name;

    btn.append(icon, name);

    if (!unlocked) {
      const cost = document.createElement('span');
      cost.className = 'tool-cost';
      cost.textContent = `${t.cost}🪙`;
      btn.appendChild(cost);
    }

    btn.addEventListener('click', () => {
      if (unlocked) {
        setTool(t.id);
      } else if (save.coins >= t.cost) {
        save.coins -= t.cost;
        save.unlockedTools.push(t.id);
        persistSave();
        sound.playCoin();
        showToast(`🔓 Unlocked ${t.icon} ${t.name}!`);
        updateCoinUI();
        setTool(t.id);
      } else {
        showToast(`Need ${t.cost - save.coins} more 🪙 to unlock ${t.name}!`);
      }
    });

    toolbarEl.appendChild(btn);
  }

  const resetBtn = document.createElement('button');
  resetBtn.type = 'button';
  resetBtn.className = 'tool-btn';
  resetBtn.innerHTML = '<span class="tool-icon">🔄</span><span class="tool-name">Reset</span>';
  resetBtn.addEventListener('click', () => {
    for (const a of anvils) Matter.Composite.remove(world, a);
    anvils.length = 0;
    for (const b of bombs) Matter.Composite.remove(world, b.body);
    bombs.length = 0;
    for (const bu of bullets) Matter.Composite.remove(world, bu.body);
    bullets.length = 0;
    tornadoes.length = 0;
    for (const r of rockets) Matter.Composite.remove(world, r.body);
    rockets.length = 0;
    blackHoles.length = 0;
    weaponAnims.length = 0;
    comicPops.length = 0;
    rings.length = 0;
    timers.length = 0;
    hitStop = 0;
    squash = 0;
    burnTimer = 0;
    koTimer = 0;
    spawnRagdoll();
  });
  toolbarEl.appendChild(resetBtn);
}

function applyTheme(themeId: StageTheme): void {
  save.theme = themeId;
  persistSave();
  const def = THEMES.find((t) => t.id === themeId) ?? THEMES[0];
  engine.gravity.y = def.gravityY;
  btnTheme.textContent = `${def.icon} ${def.name.split(' ')[0]}`;
}

btnTheme.addEventListener('click', () => {
  const idx = THEMES.findIndex((t) => t.id === save.theme);
  const next = THEMES[(idx + 1) % THEMES.length];
  applyTheme(next.id);
  showToast(`Stage: ${next.icon} ${next.name}`);
});

btnMute.addEventListener('click', () => {
  sound.muted = !sound.muted;
  btnMute.textContent = sound.muted ? '🔇' : '🔊';
});

function toggleAbout(show?: boolean): void {
  const shouldHide = show !== undefined ? !show : !aboutPanel.classList.contains('hidden');
  aboutPanel.classList.toggle('hidden', shouldHide);
  resizeCanvas();
}

btnAbout.addEventListener('click', () => toggleAbout());
btnCloseAbout.addEventListener('click', () => toggleAbout(false));

charUploadInput.addEventListener('change', async () => {
  const file = charUploadInput.files?.[0];
  if (!file) return;
  try {
    const img = await loadImageFromFile(file);
    characterImages = { parts: {}, fullBody: img };
  } catch (err) {
    console.error('Failed to load custom character:', err);
  }
});

btnAchievements.addEventListener('click', () => {
  achievementsList.innerHTML = '';
  for (const a of ACHIEVEMENTS) {
    const done = save.unlockedAchievements.includes(a.id);
    const li = document.createElement('li');
    if (done) li.className = 'unlocked';
    li.innerHTML = `
      <div class="ach-meta">
        <strong>${done ? '✅' : '⬜'} ${a.title}</strong>
        <span class="ach-desc">${a.desc}</span>
      </div>
      <span>+${a.reward} 🪙</span>
    `;
    achievementsList.appendChild(li);
  }
  achievementsDialog.showModal();
});

btnCloseAch.addEventListener('click', () => achievementsDialog.close());

function renderLeaderboard(entries: LeaderboardEntry[]): void {
  leaderboardList.innerHTML = '';
  if (entries.length === 0) {
    const li = document.createElement('li');
    li.textContent = 'No scores yet — be the first!';
    leaderboardList.appendChild(li);
    return;
  }
  for (const entry of entries) {
    const li = document.createElement('li');
    const nameSpan = document.createElement('span');
    nameSpan.textContent = `u/${entry.username}`;
    const scoreSpan = document.createElement('strong');
    scoreSpan.textContent = entry.score.toLocaleString();
    li.append(nameSpan, scoreSpan);
    leaderboardList.appendChild(li);
  }
}

async function fetchInit(): Promise<void> {
  try {
    const res = await fetch('/api/init');
    if (!res.ok) return;
    const data = (await res.json()) as { username?: string; leaderboard?: LeaderboardEntry[] };
    if (data.username) playerNameEl.textContent = `u/${data.username}`;
    if (data.leaderboard) renderLeaderboard(data.leaderboard);
  } catch {
    // Running standalone via `vite` without Devvit backend
  }
}

btnLeaderboard.addEventListener('click', () => {
  void fetchInit();
  leaderboardDialog.showModal();
});

btnCloseModal.addEventListener('click', () => leaderboardDialog.close());

btnSubmitScore.addEventListener('click', async () => {
  try {
    const res = await fetch('/api/score', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ score }),
    });
    if (res.ok) {
      const data = (await res.json()) as { leaderboard?: LeaderboardEntry[] };
      if (data.leaderboard) renderLeaderboard(data.leaderboard);
    }
  } catch {
    // Ignore when offline/local
  }
});

function drawStageBackground(): number {
  const wallInsetX = Math.min(64, width * 0.09);
  const wallInsetTop = Math.min(52, height * 0.08);
  const floorY = height - Math.min(80, height * 0.13);

  if (save.theme === 'dark') {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, '#090d16');
    grad.addColorStop(1, '#1e293b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx < width; gx += 48) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, height);
      ctx.stroke();
    }
    for (let gy = 0; gy < height; gy += 48) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(width, gy);
      ctx.stroke();
    }
    return floorY;
  }

  if (save.theme === 'space') {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, '#020617');
    grad.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    for (let i = 0; i < 48; i++) {
      const sx = ((i * 197) % 1000) * (width / 1000);
      const sy = ((i * 313) % 1000) * (height / 1000);
      ctx.fillRect(sx, sy, (i % 2) + 1.5, (i % 2) + 1.5);
    }
    return floorY;
  }

  if (save.theme === 'dojo') {
    ctx.fillStyle = '#451a03';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(wallInsetX, wallInsetTop, width - wallInsetX * 2, floorY - wallInsetTop);
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 4;
    ctx.strokeRect(wallInsetX, wallInsetTop, width - wallInsetX * 2, floorY - wallInsetTop);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(0, floorY, width, height - floorY);
    return floorY;
  }

  // Default: 2.5D Perspective Cardboard Box
  const backGrad = ctx.createRadialGradient(width / 2, height * 0.42, 40, width / 2, height * 0.45, Math.max(width, height) * 0.7);
  backGrad.addColorStop(0, '#ae8860');
  backGrad.addColorStop(0.65, '#8c6946');
  backGrad.addColorStop(1, '#684a2e');
  ctx.fillStyle = backGrad;
  ctx.fillRect(0, 0, width, height);

  // Left & Right 2.5D angled walls
  ctx.fillStyle = '#6c4d31';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(wallInsetX, wallInsetTop);
  ctx.lineTo(wallInsetX, floorY);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(width, 0);
  ctx.lineTo(width - wallInsetX, wallInsetTop);
  ctx.lineTo(width - wallInsetX, floorY);
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  // Top ceiling flap
  ctx.fillStyle = '#5e4228';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(width, 0);
  ctx.lineTo(width - wallInsetX, wallInsetTop);
  ctx.lineTo(wallInsetX, wallInsetTop);
  ctx.closePath();
  ctx.fill();

  // Floor plane
  const floorGrad = ctx.createLinearGradient(0, floorY, 0, height);
  floorGrad.addColorStop(0, '#b08b64');
  floorGrad.addColorStop(1, '#7a5939');
  ctx.fillStyle = floorGrad;
  ctx.beginPath();
  ctx.moveTo(wallInsetX, floorY);
  ctx.lineTo(width - wallInsetX, floorY);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();

  // Inner box seam lines
  ctx.strokeStyle = 'rgba(38, 22, 10, 0.48)';
  ctx.lineWidth = 2;
  ctx.strokeRect(wallInsetX, wallInsetTop, width - wallInsetX * 2, floorY - wallInsetTop);

  // Punched air holes with 2.5D inner bevel
  const holeCols = [wallInsetX + 48, wallInsetX + 108, width - wallInsetX - 108, width - wallInsetX - 48];
  const holeRows = [wallInsetTop + 56, wallInsetTop + 116, floorY - 110, floorY - 52];
  for (const hx of holeCols) {
    if (hx <= wallInsetX + 20 || hx >= width - wallInsetX - 20) continue;
    for (const hy of holeRows) {
      ctx.fillStyle = '#241509';
      ctx.beginPath();
      ctx.arc(hx, hy, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 220, 180, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(hx, hy + 1, 11, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
    }
  }

  return floorY;
}

function drawSpeechBubble(x: number, y: number, text: string): void {
  const shout = text === text.toUpperCase() && /[A-Z]/.test(text);
  const scale = easeOutBack(speechAge / 0.18);
  const fade = speechTimer < 0.3 ? Math.max(0, speechTimer / 0.3) : 1;

  ctx.save();
  ctx.font = `800 ${shout ? 16 : 14}px system-ui`;
  const boxW = ctx.measureText(text).width + 28;
  const boxH = shout ? 36 : 32;
  const bx = Math.max(12, Math.min(width - boxW - 12, x - boxW / 2));
  const by = Math.max(66, y - boxH - 22);
  const tailX = Math.max(bx + 18, Math.min(bx + boxW - 18, x));
  const anchorX = bx + boxW / 2;
  const anchorY = by + boxH + 16;
  const fill = shout ? '#fef08a' : '#ffffff';

  ctx.globalAlpha = fade;
  ctx.translate(anchorX, anchorY);
  ctx.scale(scale, scale);
  ctx.translate(-anchorX, -anchorY);

  ctx.fillStyle = fill;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.roundRect(bx, by, boxW, boxH, 14);
  ctx.fill();
  ctx.stroke();

  // speech tail pointing down at the character
  ctx.beginPath();
  ctx.moveTo(tailX - 8, by + boxH);
  ctx.lineTo(tailX, by + boxH + 16);
  ctx.lineTo(tailX + 8, by + boxH);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(tailX - 8, by + boxH);
  ctx.lineTo(tailX, by + boxH + 16);
  ctx.lineTo(tailX + 8, by + boxH);
  ctx.stroke();
  ctx.fillStyle = fill;
  ctx.fillRect(tailX - 7, by + boxH - 2, 14, 3);

  ctx.fillStyle = shout ? '#b91c1c' : '#0f172a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, bx + boxW / 2, by + boxH / 2 + 1);
  ctx.restore();
}

function drawBatShape(): void {
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 3;
  ctx.fillStyle = '#d4a15e';
  ctx.beginPath();
  ctx.roundRect(-5, -48, 10, 54, 4);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(-14, -134, 28, 94, 13);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(-6, -2, 12, 12);
}

function drawMalletShape(): void {
  ctx.strokeStyle = '#450a0a';
  ctx.lineWidth = 3;
  ctx.fillStyle = '#b45309';
  ctx.beginPath();
  ctx.roundRect(-6, -150, 12, 140, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.roundRect(-42, -30, 84, 52, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(-34, -24, 68, 8);
}

function drawGloveShape(dir: number): void {
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 3;
  const cuffX = dir > 0 ? -78 : 26;
  ctx.fillRect(cuffX, -20, 52, 40);
  ctx.strokeRect(cuffX, -20, 52, 40);
  ctx.fillStyle = '#ef4444';
  ctx.strokeStyle = '#7f1d1d';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.beginPath();
  ctx.arc(-9, -11, 9, 0, Math.PI * 2);
  ctx.fill();
}

function drawWeaponAnims(dt: number): void {
  for (let i = weaponAnims.length - 1; i >= 0; i--) {
    const w = weaponAnims[i];
    w.life -= dt;
    if (w.life <= 0) {
      weaponAnims.splice(i, 1);
      continue;
    }
    const p = 1 - w.life / w.maxLife;
    ctx.save();
    ctx.globalAlpha = p > 0.75 ? Math.max(0, (1 - p) / 0.25) : 1;

    if (w.weapon === 'bat' || w.weapon === 'chicken') {
      const swing = easeOutCubic(Math.min(1, p / 0.45));
      const startA = -1.4 * w.dir;
      const theta = (-1.4 + 3.1 * swing) * w.dir;
      const px = w.x - w.dir * 100;
      const py = w.y - 14;
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 12;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(px, py, 100, startA - Math.PI / 2, theta - Math.PI / 2, w.dir < 0);
      ctx.stroke();
      ctx.translate(px, py);
      ctx.rotate(theta);
      if (w.weapon === 'bat') {
        drawBatShape();
      } else {
        ctx.font = '56px system-ui';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🐔', 0, -92);
      }
    } else if (w.weapon === 'glove') {
      const reach = p < 0.4 ? easeOutCubic(p / 0.4) : Math.max(0, 1 - (p - 0.4) / 0.6);
      const gx = w.x - w.dir * 230 * (1 - reach);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 4;
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.moveTo(gx - w.dir * 40, w.y + k * 16);
        ctx.lineTo(gx - w.dir * (90 + 40 * reach), w.y + k * 16);
        ctx.stroke();
      }
      ctx.translate(gx, w.y);
      drawGloveShape(w.dir);
    } else {
      const drop = p < 0.4 ? p / 0.4 : 1;
      const yOff = -170 * (1 - drop * drop);
      const tilt = (-0.6 + 0.7 * drop) * w.dir;
      ctx.translate(w.x, w.y + yOff);
      ctx.rotate(tilt);
      drawMalletShape();
    }
    ctx.restore();
  }
}

function drawHeldWeapon(t: number): void {
  const spec = MELEE[activeTool];
  if (!spec || !tipReady || !(pointerInside || pointerDown)) return;

  // swing trail
  if (swingTrail.length > 1) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#ffffff';
    for (let i = 1; i < swingTrail.length; i++) {
      ctx.globalAlpha = (i / swingTrail.length) * 0.5;
      ctx.lineWidth = 4 + i * 1.5;
      ctx.beginPath();
      ctx.moveTo(swingTrail[i - 1].x, swingTrail[i - 1].y);
      ctx.lineTo(swingTrail[i].x, swingTrail[i].y);
      ctx.stroke();
    }
    ctx.restore();
  }

  const gx = pointerX;
  const gy = pointerY;
  ctx.save();
  if (spec.kind === 'pole') {
    const ang = Math.atan2(tip.y - gy, tip.x - gx);
    if (activeTool === 'bat') {
      ctx.translate(gx, gy);
      ctx.rotate(ang + Math.PI / 2);
      const s = spec.length / 136;
      ctx.scale(s, s);
      drawBatShape();
    } else if (activeTool === 'mallet') {
      ctx.translate(tip.x, tip.y);
      ctx.rotate(Math.atan2(gy - tip.y, gx - tip.x) + Math.PI / 2);
      const s = spec.length / 146;
      ctx.scale(s, s);
      drawMalletShape();
    } else {
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(tip.x, tip.y);
      ctx.stroke();
      ctx.translate(tip.x, tip.y);
      ctx.rotate(ang + Math.PI / 2);
      ctx.font = '58px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🐔', 0, 0);
    }
  } else {
    const face = tipSpeed > 6 ? (swingDirX >= 0 ? 1 : -1) : rig.torso.position.x >= gx ? 1 : -1;
    ctx.translate(gx, gy);
    if (activeTool === 'glove') {
      drawGloveShape(face);
    } else {
      ctx.scale(face, 1);
      ctx.font = '64px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🖐️', 0, 0);
    }
  }
  ctx.restore();

  // "Ready to hit" glow once the swing is fast enough
  if (tipSpeed >= spec.minSpeed) {
    ctx.save();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, spec.thick + 10 + Math.sin(t * 0.03) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawChainsaw(t: number): void {
  const face = pointerX < rig.torso.position.x ? 1 : -1;
  ctx.save();
  ctx.translate(pointerX + (Math.random() - 0.5) * 3, pointerY + (Math.random() - 0.5) * 3);
  ctx.scale(face, 1);
  ctx.fillStyle = '#94a3b8';
  ctx.beginPath();
  ctx.roundRect(-74, -9, 74, 18, 9);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  ctx.setLineDash([6, 6]);
  ctx.lineDashOffset = -((t * 0.08) % 12);
  ctx.beginPath();
  ctx.roundRect(-73, -9, 72, 18, 9);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.roundRect(-128, -20, 56, 40, 10);
  ctx.fill();
  ctx.strokeStyle = '#7c2d12';
  ctx.stroke();
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(-110, -22, 14, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawRocketShape(r: RocketEntity, t: number): void {
  const vx = r.body.velocity.x;
  const vy = r.body.velocity.y;
  ctx.save();
  ctx.translate(r.body.position.x, r.body.position.y);
  ctx.rotate(Math.atan2(vy, vx));
  const flick = 10 + Math.sin(t * 0.05) * 4;
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.moveTo(-16, -5);
  ctx.lineTo(-16 - flick, 0);
  ctx.lineTo(-16, 5);
  ctx.fill();
  ctx.fillStyle = '#e5e7eb';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-18, -7, 34, 14, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.moveTo(16, -7);
  ctx.lineTo(28, 0);
  ctx.lineTo(16, 7);
  ctx.fill();
  ctx.fillRect(-18, -12, 8, 5);
  ctx.fillRect(-18, 7, 8, 5);
  ctx.restore();
}

function drawBlackHole(h: BlackHoleEntity): void {
  const grow = Math.min(1, (4 - h.life) / 0.3);
  const shrink = Math.min(1, h.life / 0.4);
  const r = 44 * grow * shrink;
  if (r < 1) return;
  ctx.save();
  ctx.translate(h.x, h.y);
  const g = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 2.6);
  g.addColorStop(0, '#000000');
  g.addColorStop(0.4, '#000000');
  g.addColorStop(0.46, 'rgba(126,34,206,0.9)');
  g.addColorStop(1, 'rgba(88,28,135,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r * 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(216,180,254,0.75)';
  ctx.lineWidth = 3;
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    ctx.ellipse(0, 0, r * (1.25 + k * 0.35), r * (0.4 + k * 0.1), h.phase + k * 1.2, 0, Math.PI * 1.4);
    ctx.stroke();
  }
  ctx.restore();
}

let lastTime = performance.now();

function tick(now: number): void {
  const dt = Math.min(0.033, (now - lastTime) / 1000);
  lastTime = now;

  if (pointerDown) {
    holdCooldown -= dt;
    if (activeTool === 'blaster' && holdCooldown <= 0) {
      fireBlaster(pointerX, pointerY);
      holdCooldown = 0.11;
    } else if (activeTool === 'flame' && holdCooldown <= 0) {
      unlockAchievement('pyro');
      if (holdSoundCd <= 0) {
        sound.playFlame();
        holdSoundCd = 0.18;
      }
      const target = rig.torso.position;
      const angle = Math.atan2(target.y - pointerY, target.x - pointerX);
      for (let i = 0; i < 4; i++) {
        const spread = angle + (Math.random() - 0.5) * 0.35;
        particles.push({
          x: pointerX,
          y: pointerY,
          vx: Math.cos(spread) * 11,
          vy: Math.sin(spread) * 11,
          life: 0.35,
          maxLife: 0.35,
          size: 7 + Math.random() * 6,
          color: Math.random() < 0.5 ? '#f97316' : '#fde047',
          gravity: -0.15,
        });
      }
      if (Math.hypot(target.x - pointerX, target.y - pointerY) < 260) {
        Matter.Body.applyForce(rig.torso, rig.torso.position, {
          x: Math.cos(angle) * 0.015,
          y: -0.025,
        });
        addDamage(8, target.x, target.y, '#f97316');
        burnTimer = Math.max(burnTimer, 2.5);
      }
      holdCooldown = 0.06;
    } else if (activeTool === 'freeze' && holdCooldown <= 0) {
      unlockAchievement('frozen');
      const target = rig.torso.position;
      const angle = Math.atan2(target.y - pointerY, target.x - pointerX);
      for (let i = 0; i < 3; i++) {
        const spread = angle + (Math.random() - 0.5) * 0.3;
        particles.push({
          x: pointerX,
          y: pointerY,
          vx: Math.cos(spread) * 10,
          vy: Math.sin(spread) * 10,
          life: 0.38,
          maxLife: 0.38,
          size: 5 + Math.random() * 4,
          color: '#7dd3fc',
          gravity: 0.04,
        });
      }
      if (Math.hypot(target.x - pointerX, target.y - pointerY) < 260) {
        if (frozenTimer <= 0.1) {
          sayLine('freeze', true);
          sound.playIce();
        }
        frozenTimer = 3.5;
        addDamage(5, target.x, target.y, '#7dd3fc');
      }
      holdCooldown = 0.08;
    } else if (activeTool === 'chainsaw' && holdCooldown <= 0) {
      sound.playChainsaw();
      let cutting = false;
      for (const body of rig.allBodies) {
        if (Math.hypot(body.position.x - pointerX, body.position.y - pointerY) < 75) {
          cutting = true;
          Matter.Body.applyForce(body, body.position, {
            x: (Math.random() - 0.5) * 0.03,
            y: -0.012 - Math.random() * 0.01,
          });
        }
      }
      if (cutting) {
        const faceDir = pointerX < rig.torso.position.x ? 1 : -1;
        for (let i = 0; i < 4; i++) {
          particles.push({
            x: pointerX,
            y: pointerY,
            vx: faceDir * (2 + Math.random() * 7),
            vy: -2 - Math.random() * 5,
            life: 0.3,
            maxLife: 0.3,
            size: 1.5 + Math.random() * 2,
            color: Math.random() < 0.5 ? '#fde047' : '#fb923c',
            gravity: 0.3,
          });
        }
        screenShake = Math.max(screenShake, 4);
        addDamage(6, rig.torso.position.x, rig.torso.position.y, '#f97316', 'chainsaw');
        unlockAchievement('chainsaw');
      }
      holdCooldown = 0.07;
    }
  }

  if (frozenTimer > 0) {
    frozenTimer -= dt;
    for (const b of rig.allBodies) {
      Matter.Body.setVelocity(b, { x: b.velocity.x * 0.88, y: b.velocity.y * 0.88 });
      Matter.Body.setAngularVelocity(b, b.angularVelocity * 0.85);
    }
  }

  // Delayed weapon impacts (swing wind-ups)
  for (let i = timers.length - 1; i >= 0; i--) {
    timers[i].t -= dt;
    if (timers[i].t <= 0) {
      const task = timers.splice(i, 1)[0];
      task.fn();
    }
  }
  holdSoundCd -= dt;
  updateMelee(dt);

  // Homing rockets (cancel gravity so they fly straight)
  for (const r of rockets) {
    const tx = rig.torso.position.x - r.body.position.x;
    const ty = rig.torso.position.y - r.body.position.y;
    const d = Math.max(1, Math.hypot(tx, ty));
    const vx = r.body.velocity.x * 0.94 + (tx / d) * 13 * 0.06;
    const vy = r.body.velocity.y * 0.94 + (ty / d) * 13 * 0.06;
    Matter.Body.setVelocity(r.body, { x: vx, y: vy });
    Matter.Body.applyForce(r.body, r.body.position, {
      x: 0,
      y: -r.body.mass * engine.gravity.y * engine.gravity.scale,
    });
  }

  // Black holes pull the doll in, then spit it back out
  for (let i = blackHoles.length - 1; i >= 0; i--) {
    const h = blackHoles[i];
    h.life -= dt;
    h.phase += dt * 8;
    h.dmgCd -= dt;
    if (h.life <= 0) {
      for (const body of rig.allBodies) {
        const dx = body.position.x - h.x;
        const dy = body.position.y - h.y;
        const dist = Math.max(30, Math.hypot(dx, dy));
        if (dist < 420) {
          Matter.Body.applyForce(body, body.position, {
            x: (dx / dist) * 0.12 * (body.mass / 4),
            y: (dy / dist) * 0.12 * (body.mass / 4) - 0.03,
          });
        }
      }
      rings.push({ x: h.x, y: h.y, life: 0.5, maxLife: 0.5, maxR: 360, color: '#c084fc' });
      spawnParticles(h.x, h.y, 24, '#c084fc', 8, 0.05);
      sound.playBoing();
      blackHoles.splice(i, 1);
      continue;
    }
    let close = false;
    for (const body of rig.allBodies) {
      const dx = h.x - body.position.x;
      const dy = h.y - body.position.y;
      const dist = Math.max(24, Math.hypot(dx, dy));
      if (dist < 420) {
        const pull = (0.022 * (1 - dist / 420) + 0.004) * Math.max(0.6, body.mass / 4);
        Matter.Body.applyForce(body, body.position, {
          x: (dx / dist) * pull - (dy / dist) * pull * 0.5,
          y: (dy / dist) * pull + (dx / dist) * pull * 0.5,
        });
        if (dist < 90) close = true;
      }
    }
    if (close && h.dmgCd <= 0) {
      h.dmgCd = 0.3;
      addDamage(9, rig.torso.position.x, rig.torso.position.y, '#c084fc', 'blackhole');
      unlockAchievement('blackhole');
    }
  }

  // Hit-stop: briefly freeze physics on big hits for that cartoon "crunch"
  if (hitStop > 0) {
    hitStop -= dt;
  } else {
    Matter.Engine.update(engine, dt * 1000);
  }

  if (comboTimer > 0) {
    comboTimer -= dt;
    if (comboTimer <= 0) {
      combo = 1;
      comboEl.textContent = 'x1';
    }
  }
  if (expressionTimer > 0) {
    expressionTimer -= dt;
    if (expressionTimer <= 0) expression = 'idle';
  }
  if (speechTimer > 0) speechTimer -= dt;
  speechAge += dt;
  if (koTimer > 0) koTimer -= dt;
  if (burnTimer > 0) burnTimer -= dt;
  squash = Math.max(0, squash - dt * 1.6);

  // Idle chatter
  idleTimer += dt;
  if (mouseConstraint.body) idleTimer = 0;
  if (idleTimer > 7 && !pointerDown && frozenTimer <= 0 && koTimer <= 0) {
    idleTimer = 0;
    sayLine('idle', true);
  }

  // Big launches get a "boing" and a line
  const torsoSpeed = Math.hypot(rig.torso.velocity.x, rig.torso.velocity.y);
  if (torsoSpeed > 24 && koTimer <= 0 && now - lastLaunchAt > 3500) {
    lastLaunchAt = now;
    sayLine('launch', true);
    sound.playBoing();
  }

  // Smoke and embers while burning
  burnSmokeCd -= dt;
  if (burnTimer > 0 && burnSmokeCd <= 0) {
    burnSmokeCd = 0.07;
    for (const b of [rig.head, rig.torso]) {
      particles.push({
        x: b.position.x + (Math.random() - 0.5) * 30,
        y: b.position.y - 10,
        vx: (Math.random() - 0.5) * 1.2,
        vy: -1.2 - Math.random() * 1.2,
        life: 0.9,
        maxLife: 0.9,
        size: 6 + Math.random() * 5,
        color: burnTimer > 2 && Math.random() < 0.4 ? '#f97316' : '#64748b',
        gravity: -0.01,
      });
    }
    if (Math.random() < 0.03) sayLine('burn');
  }

  // Rockets: smoke trail + explosion
  for (let i = rockets.length - 1; i >= 0; i--) {
    const r = rockets[i];
    r.life -= dt;
    r.trail -= dt;
    const rx = r.body.position.x;
    const ry = r.body.position.y;
    if (r.trail <= 0) {
      r.trail = 0.02;
      for (let k = 0; k < 2; k++) {
        particles.push({
          x: rx - r.body.velocity.x * 1.2,
          y: ry - r.body.velocity.y * 1.2,
          vx: (Math.random() - 0.5) * 1.5,
          vy: (Math.random() - 0.5) * 1.5,
          life: 0.6,
          maxLife: 0.6,
          size: 4 + Math.random() * 4,
          color: k === 0 ? '#cbd5e1' : '#fb923c',
          gravity: -0.01,
        });
      }
    }
    if (r.body.label === 'rocket:spent' || r.life <= 0) {
      Matter.Composite.remove(world, r.body);
      rockets.splice(i, 1);
      explode(rx, ry, 300, 0.22, 90, 'rocket');
    }
  }

  hitFlash = Math.max(0, hitFlash - dt * 3.5);
  nukeFlash = Math.max(0, nukeFlash - dt * 2.2);
  screenShake = Math.max(0, screenShake - dt * 28);

  for (let i = bullets.length - 1; i >= 0; i--) {
    bullets[i].life -= dt;
    if (bullets[i].life <= 0) {
      Matter.Composite.remove(world, bullets[i].body);
      bullets.splice(i, 1);
    }
  }

  for (let i = tornadoes.length - 1; i >= 0; i--) {
    const t = tornadoes[i];
    t.life -= dt;
    t.phase += dt * 12;
    if (t.life <= 0) {
      tornadoes.splice(i, 1);
      continue;
    }
    for (const body of rig.allBodies) {
      const dx = t.x - body.position.x;
      const dy = t.y - body.position.y;
      const dist = Math.max(30, Math.hypot(dx, dy));
      if (dist < 320) {
        Matter.Body.applyForce(body, body.position, {
          x: (dx / dist) * 0.014 - (dy / dist) * 0.012,
          y: (dy / dist) * 0.01 - 0.014,
        });
      }
    }
  }

  for (let i = bombs.length - 1; i >= 0; i--) {
    const b = bombs[i];
    b.fuse -= dt;
    if (b.fuse <= 0) {
      const bx = b.body.position.x;
      const by = b.body.position.y;
      Matter.Composite.remove(world, b.body);
      bombs.splice(i, 1);

      explode(bx, by, 260, 0.16, 60, 'bomb');
    }
  }

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, width, height);

  if (screenShake > 0.2) {
    ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
  }

  const floorY = drawStageBackground();

  // 2.5D floor contact shadow beneath the ragdoll
  const heightRatio = Math.max(0.25, Math.min(1, rig.torso.position.y / Math.max(1, floorY)));
  ctx.save();
  ctx.fillStyle = `rgba(0, 0, 0, ${0.32 * heightRatio})`;
  ctx.beginPath();
  ctx.ellipse(rig.torso.position.x, floorY + 14, 58 * heightRatio, 14 * heightRatio, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Squash-and-stretch wobble on impact
  const sq = squash > 0.01 ? squash * Math.cos(now * 0.03) : 0;
  ctx.save();
  if (sq !== 0) {
    ctx.translate(rig.torso.position.x, rig.torso.position.y);
    ctx.scale(1 + sq, 1 - sq * 0.8);
    ctx.translate(-rig.torso.position.x, -rig.torso.position.y);
  }
  renderRagdoll(ctx, rig, characterImages, expression, hitFlash, frozenTimer > 0 ? 1 : 0);

  // Soot / burn marks that fade out
  if (burnTimer > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.4, burnTimer * 0.18);
    ctx.fillStyle = '#0a0a0a';
    for (const l of rig.limbs) {
      ctx.beginPath();
      ctx.arc(l.body.position.x + 4, l.body.position.y + 4, Math.min(l.width, l.height) * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();

  // K.O. dizzy stars orbiting the head
  if (koTimer > 0) {
    ctx.save();
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 22px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < 4; i++) {
      const a = now * 0.008 + (i * Math.PI) / 2;
      ctx.fillText('★', rig.head.position.x + Math.cos(a) * 44, rig.head.position.y - 62 + Math.sin(a) * 12);
    }
    ctx.restore();
  }

  // 2.5D translucent ice cube overlay when frozen
  if (frozenTimer > 0) {
    ctx.save();
    ctx.translate(rig.torso.position.x, rig.torso.position.y - 14);
    ctx.rotate(rig.torso.angle);
    ctx.fillStyle = 'rgba(125, 211, 252, 0.28)';
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.7)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-64, -96, 128, 192, 14);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  if (speechTimer > 0 && speechText) {
    drawSpeechBubble(rig.head.position.x, rig.head.position.y - 46, speechText);
  }

  // Tornadoes
  for (const t of tornadoes) {
    ctx.save();
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.65)';
    ctx.lineWidth = 3;
    for (let ring = 0; ring < 6; ring++) {
      const r = 18 + ring * 14;
      const ry = t.y + (ring - 3) * 26;
      const rx = t.x + Math.sin(t.phase + ring) * 14;
      ctx.beginPath();
      ctx.ellipse(rx, ry, r, r * 0.32, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Bullets
  for (const bu of bullets) {
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(bu.body.position.x, bu.body.position.y, bu.body.label === 'pellet' ? 3.5 : 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2.5D Shaded Anvils
  for (const anvil of anvils) {
    ctx.save();
    ctx.translate(anvil.position.x, anvil.position.y);
    ctx.rotate(anvil.angle);
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(-34, -22, 68, 44, 6);
    ctx.fill();
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.roundRect(-36, -24, 72, 14, 4);
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-34, -22, 68, 44);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 11px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('1000t', 0, 8);
    ctx.restore();
  }

  // 2.5D Shaded Bombs
  for (const b of bombs) {
    ctx.save();
    ctx.translate(b.body.position.x, b.body.position.y);
    ctx.rotate(b.body.angle);
    const grad = ctx.createRadialGradient(-5, -5, 2, 0, 0, 16);
    grad.addColorStop(0, '#52525b');
    grad.addColorStop(1, Math.floor(b.fuse * 10) % 2 === 0 ? '#18181b' : '#b91c1c');
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#f97316';
    ctx.stroke();
    ctx.restore();
  }

  // Zap beams
  for (let i = zapBeams.length - 1; i >= 0; i--) {
    const z = zapBeams[i];
    z.life -= dt;
    if (z.life <= 0) {
      zapBeams.splice(i, 1);
      continue;
    }
    ctx.save();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(z.x1, z.y1);
    const midX = (z.x1 + z.x2) / 2 + (Math.random() - 0.5) * 32;
    const midY = (z.y1 + z.y2) / 2 + (Math.random() - 0.5) * 32;
    ctx.lineTo(midX, midY);
    ctx.lineTo(z.x2, z.y2);
    ctx.stroke();
    ctx.restore();
  }

  // Weapon swing animations, black holes, rockets, shock rings, chainsaw
  drawWeaponAnims(dt);
  drawHeldWeapon(now);
  for (const h of blackHoles) drawBlackHole(h);
  for (const r of rockets) drawRocketShape(r, now);
  for (let i = rings.length - 1; i >= 0; i--) {
    const ring = rings[i];
    ring.life -= dt;
    if (ring.life <= 0) {
      rings.splice(i, 1);
      continue;
    }
    const p = 1 - ring.life / ring.maxLife;
    ctx.save();
    ctx.globalAlpha = 1 - p;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 6 * (1 - p) + 1;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.maxR * easeOutCubic(p), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  if (pointerDown && activeTool === 'chainsaw') drawChainsaw(now);

  // Particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += p.gravity ?? 0.18;
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    if (p.char) {
      ctx.font = `bold ${Math.round(p.size * 3)}px system-ui`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.char, p.x, p.y);
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Floating damage numbers
  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    const f = floatingTexts[i];
    f.y -= 36 * dt;
    f.life -= dt;
    if (f.life <= 0) {
      floatingTexts.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = Math.max(0, f.life / 0.85);
    ctx.font = '800 18px system-ui';
    ctx.fillStyle = f.color;
    ctx.textAlign = 'center';
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  // Comic-book word pops ("BAM!", "POW!", ...)
  for (let i = comicPops.length - 1; i >= 0; i--) {
    const c = comicPops[i];
    c.life -= dt;
    if (c.life <= 0) {
      comicPops.splice(i, 1);
      continue;
    }
    const age = c.maxLife - c.life;
    const sc = easeOutBack(age / 0.16);
    ctx.save();
    ctx.globalAlpha = c.life < 0.25 ? c.life / 0.25 : 1;
    ctx.translate(Math.max(70, Math.min(width - 70, c.x)), Math.max(90, c.y - age * 30));
    ctx.rotate(c.angle);
    ctx.scale(sc, sc);
    ctx.font = `900 ${Math.round(c.size)}px Impact, "Arial Black", system-ui`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#111827';
    ctx.strokeText(c.text, 0, 0);
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, 0, 0);
    ctx.restore();
  }

  if (nukeFlash > 0.01) {
    ctx.fillStyle = `rgba(255, 255, 255, ${nukeFlash * 0.75})`;
    ctx.fillRect(0, 0, width, height);
  }

  ctx.restore();
  requestAnimationFrame(tick);
}

window.addEventListener('resize', resizeCanvas);

async function init(): Promise<void> {
  if (window.innerWidth <= 820) {
    aboutPanel.classList.add('hidden');
  }
  resizeCanvas();
  spawnRagdoll();
  applyTheme(save.theme);
  updateCoinUI();
  setTool('grab');
  characterImages = await loadDefaultCharacterImages();
  void fetchInit();
  requestAnimationFrame(tick);
}

void init();
