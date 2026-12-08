export type ToolType =
  | 'grab'
  | 'slap'
  | 'blaster'
  | 'bomb'
  | 'anvil'
  | 'zap'
  | 'flame'
  | 'freeze'
  | 'tornado'
  | 'nuke'
  | 'chicken'
  | 'bat'
  | 'glove'
  | 'mallet'
  | 'shotgun'
  | 'chainsaw'
  | 'rocket'
  | 'blackhole';

export type StageTheme = 'cardboard' | 'dark' | 'dojo' | 'space';

export interface ToolDef {
  id: ToolType;
  name: string;
  icon: string;
  cost: number;
  holdable?: boolean;
}

export const TOOLS: ToolDef[] = [
  { id: 'grab', name: 'Grab', icon: '🖐️', cost: 0 },
  { id: 'slap', name: 'Slap', icon: '💥', cost: 0 },
  { id: 'blaster', name: 'Blaster', icon: '🔫', cost: 0, holdable: true },
  { id: 'bomb', name: 'Bomb', icon: '💣', cost: 0 },
  { id: 'chicken', name: 'Chicken', icon: '🐔', cost: 20 },
  { id: 'bat', name: 'Bat', icon: '🏏', cost: 30 },
  { id: 'anvil', name: 'Anvil', icon: '🪨', cost: 50 },
  { id: 'glove', name: 'Glove', icon: '🥊', cost: 60 },
  { id: 'mallet', name: 'Mallet', icon: '🔨', cost: 80 },
  { id: 'zap', name: 'Zap', icon: '⚡', cost: 100 },
  { id: 'shotgun', name: 'Shotgun', icon: '🎯', cost: 120 },
  { id: 'flame', name: 'Flame', icon: '🔥', cost: 150, holdable: true },
  { id: 'chainsaw', name: 'Chainsaw', icon: '⚙️', cost: 180, holdable: true },
  { id: 'freeze', name: 'Freeze', icon: '❄️', cost: 200, holdable: true },
  { id: 'tornado', name: 'Tornado', icon: '🌪️', cost: 250 },
  { id: 'rocket', name: 'Rocket', icon: '🚀', cost: 300 },
  { id: 'blackhole', name: 'Black Hole', icon: '🕳️', cost: 350 },
  { id: 'nuke', name: 'Nuke', icon: '☢️', cost: 400 },
];

export interface ThemeDef {
  id: StageTheme;
  name: string;
  icon: string;
  gravityY: number;
}

export const THEMES: ThemeDef[] = [
  { id: 'cardboard', name: 'Cardboard Box', icon: '📦', gravityY: 1.15 },
  { id: 'dark', name: 'Reddit Dark', icon: '🌙', gravityY: 1.15 },
  { id: 'dojo', name: 'Dojo', icon: '🏯', gravityY: 1.15 },
  { id: 'space', name: 'Low-G Space', icon: '🚀', gravityY: 0.25 },
];

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  reward: number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first_hit', title: 'First Stitch Loose', desc: 'Land your first hit', reward: 25 },
  { id: 'combo_10', title: 'Combo Maniac', desc: 'Reach a x10 combo', reward: 60 },
  { id: 'first_ko', title: 'K.O. Champion', desc: 'Knock out the doll once', reward: 75 },
  { id: 'pyro', title: 'Hot Topic', desc: 'Use the Flamethrower', reward: 40 },
  { id: 'frozen', title: 'Cold Shoulder', desc: 'Freeze the doll', reward: 40 },
  { id: 'nuked', title: 'Front Page Blast', desc: 'Detonate a Nuke', reward: 100 },
  { id: 'home_run', title: 'Home Run!', desc: 'Whack the doll with the Bat', reward: 50 },
  { id: 'fowl_play', title: 'Fowl Play', desc: 'Smack the doll with the Rubber Chicken', reward: 30 },
  { id: 'chainsaw', title: 'Stuffing Massacre', desc: 'Cut the doll with the Chainsaw', reward: 70 },
  { id: 'rocketeer', title: 'Houston, We Have Contact', desc: 'Blow up the doll with a Rocket', reward: 60 },
  { id: 'blackhole', title: 'Event Horizon', desc: 'Get the doll sucked into a Black Hole', reward: 80 },
];

export const HIT_QUIPS = [
  'Ouch, my stitches!',
  'Is that a downvote?!',
  'Right in the karma!',
  'I am literally stuffed!',
  'Mod abuse!!',
  'Watch the button eyes!',
  'Careful, I am burlap!',
  'Oof! My upvote!',
  'Tis but a scratch!',
  'Why OP, why?!',
];

export const KO_QUIPS = [
  'NEED... MORE... TAPE...',
  'UNSTUFFED!!',
  'REPOSTING MYSELF...',
  'CRITICAL KARMA LOSS!',
];

export const FREEZE_QUIPS = [
  'Brrr! Cold takes!',
  'I am an ice-Snoo!',
  'Frozen like my feed!',
];

/** Comic-book impact words shown as big "BAM!" pops, per weapon. */
export const POP_WORDS: Record<string, string> = {
  slap: 'SLAP!',
  zap: 'ZZZAP!',
  bat: 'HOME RUN!',
  glove: 'PUNCH!',
  mallet: 'BONK!',
  chicken: 'SQUEAK!',
  shotgun: 'BLAM!',
  chainsaw: 'BRRRR!',
  rocket: 'BOOM!',
  bomb: 'BOOM!',
  nuke: 'KA-BOOOM!',
  anvil: 'CLANG!',
  blackhole: 'CRUNCH!',
  flame: 'SIZZLE!',
  freeze: 'BRRR!',
};

export const GENERIC_POPS = ['POW!', 'BAM!', 'WHACK!', 'THWACK!', 'OOF!', 'BIFF!'];

export const POP_COLORS = ['#fde047', '#fb923c', '#f87171', '#4ade80', '#38bdf8', '#e879f9'];

/**
 * Kick-the-Buddy style dialogue. Keys are weapon ids plus situations:
 * hit, impact, grab, launch, nearKo, idle, combo, burn, freeze, ko.
 * ALL-CAPS lines are drawn as big "shouting" bubbles.
 */
export const DIALOGUES: Record<string, string[]> = {
  hit: [
    'Ouch!',
    'Hey, that hurt!',
    'Why are you doing this?!',
    'Stop it, please!',
    'My stitches!',
    'Is that a downvote?!',
    'Right in the karma!',
    'Mod abuse!!',
    'Careful, I am burlap!',
    'Why OP, why?!',
    'What did I ever do to you?!',
  ],
  impact: ['Oof!', 'Ow, the floor!', 'Gravity is a jerk!', 'I felt that in my stuffing!', 'Ouchie!'],
  grab: ['Put me down!', 'Let go!', 'Hey, hands off the burlap!', 'Whoa whoa whoa!', 'What are you doing?!'],
  launch: [
    'I can see my house from here!',
    'I believe I can fly!',
    'Weeeee!',
    'Aaaaaah!',
    'Tell my mom I love her!',
    'Is this what a repost feels like?!',
  ],
  nearKo: [
    'I... cannot take much more...',
    'I see a light...',
    'Please... mercy...',
    'Everything is spinning...',
    'Tell the mods... I tried...',
  ],
  idle: [
    'Hello? Anyone there?',
    'Are you gonna hit me or what?',
    'Boooored...',
    'I am just standing here...',
    'Come on, do something!',
    'Did you fall asleep?',
  ],
  combo: ['Combo breaker!', 'Okay okay, you win!', 'Make it stop!!', 'Is this a speedrun?!', 'You are on a roll, huh?'],
  burn: ['I smell toast...', 'Am I smoking?', 'Is something burning?', 'Pssst, I am on fire!'],
  freeze: ['Brrr! Cold takes!', 'I am an ice-Snoo!', 'Frozen like my feed!', 'Can\'t... feel... my stuffing...'],
  ko: ['NEED... MORE... TAPE...', 'UNSTUFFED!!', 'REPOSTING MYSELF...', 'CRITICAL KARMA LOSS!', 'SEE YOU IN THE COMMENTS...', 'I AM SEEING STARS!'],

  slap: ['Not the face!', 'Ow! My cheek!', 'Who slapped me?!', 'That stings!', 'Did you just slap me?!'],
  blaster: ['Ow ow ow ow!', 'Stop shooting me!', 'I have a family!', 'Pew pew yourself!', 'Those are not toys!'],
  bomb: ['Is that a bomb?!', 'Oh no no no...', 'Tick tock... BOOM!', 'I smell gunpowder!', 'Was that necessary?!'],
  anvil: ['Acme called, they want it back!', 'That one had my name on it!', 'Ow, my everything!', 'Where did THAT come from?!'],
  zap: ['I can see my bones!', 'Zzzap! My hair!', 'I feel so... charged!', 'Static shock!'],
  flame: ["I'm on fire!", 'Hot hot hot!', 'Not the fluff!', 'Medium rare!', 'Somebody call 911!'],
  tornado: ['Wheeeeee!', 'I am not in Kansas anymore!', 'Put me down!', 'I am gonna be sick!', 'Spinning spinning!'],
  nuke: ['That was overkill!', 'I regret everything!', 'Front page of the crater!', 'Now THAT was loud!'],
  bat: ['Home run!', 'Not the face!', 'I see stars!', 'Foul ball!', 'Ow, my stuffing!'],
  glove: ['Not the face!', 'You punch like a mod!', 'Ring the bell!', 'Ow, right in the chin!', 'Low blow!'],
  mallet: ['BONK! I saw stars!', 'My head is flat!', 'I am a pancake!', 'Ow, my skull!', 'Do I look shorter?'],
  chicken: ['Seriously? A chicken?', 'This is humiliating!', 'Bok bok... ow?', 'Is that a rubber chicken?!', 'Squeak!'],
  shotgun: ['Swiss cheese!', 'I have more holes now!', 'That is a LOT of pellets!', 'Not the stuffing!'],
  chainsaw: ['Not the stuffing!!', 'Chainsaw?! Seriously?!', 'Mommy!', 'My stuffing is flying out!', 'Eeek, it tickles!'],
  rocket: ['Incoming!', 'Houston, we have a problem!', 'Was that a rocket?!', 'That one had my name on it!'],
  blackhole: ['I am being compressed!', 'Spaghettification!', 'It is pulling me in!', 'Everything is stretching!'],
};

let lastLine = '';

export function pickLine(key: string): string {
  const list = DIALOGUES[key] ?? DIALOGUES.hit;
  let line = list[Math.floor(Math.random() * list.length)];
  if (list.length > 1 && line === lastLine) {
    line = list[(list.indexOf(line) + 1) % list.length];
  }
  lastLine = line;
  return line;
}
