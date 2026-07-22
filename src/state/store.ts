import { create } from 'zustand';
import type { Evaluation, Phase, Recipe, ResultType } from '../types';
import { DEFAULT_RECIPE } from '../types';
import { evaluateRecipe } from '../lib/scoring';
import {
  FAILURE_COMMENTS,
  SUCCESS_COMMENTS,
  SUCCESS_TITLES,
  FAILURE_TITLES,
  OVEREXPOSED_COMMENTS,
  OVEREXPOSED_TITLES,
  USERNAMES,
  LIKES_RANGE,
} from '../data/comments';

export interface PhotoState {
  light: number; // 灯光方向 -1..1
  exposure: number; // 0.5 - 1.8
  bg: string;
}

export const DEFAULT_PHOTO: PhotoState = {
  light: -0.4,
  exposure: 1,
  bg: '#101a46',
};

/** @deprecated 兼容旧引用 */
export type PhotoControls = PhotoState;

export interface Post {
  photo: string;
  title: string;
  username: string;
  likes: number;
  evaluation: Evaluation;
  recipe: Recipe;
  comments: string[];
  photoIssue: 'overexposed' | null;
}

const pick = <T,>(arr: T[], n: number): T[] => {
  const copy = [...arr];
  const out: T[] = [];
  while (copy.length && out.length < n) {
    out.push(copy.splice(Math.floor(Math.random() * copy.length), 1)[0]);
  }
  return out;
};

const randomChaosRecipe = (): Recipe => {
  const r = (max: number) => Math.round(Math.random() * max);
  const oneOf = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
  return {
    orangeJuice: r(240),
    espresso: r(100),
    syrup: r(25),
    water: r(120),
    sparkling: r(180),
    ice: r(100),
    iceType: oneOf(['cube', 'crushed'] as const),
    pulp: oneOf(['none', 'little', 'lots'] as const),
    roast: oneOf(['light', 'medium', 'dark'] as const),
    extraction: oneOf(['normal', 'over'] as const),
    pourSpeed: oneOf(['slow', 'normal', 'violent'] as const),
    stirred: Math.random() > 0.5,
    coffeeLast: Math.random() > 0.5,
    orangeType: oneOf(['sweet', 'sour'] as const),
  };
};

interface Store {
  phase: Phase;
  locked: boolean; // 关键动画锁：快速点击不打断
  recipe: Recipe;
  evaluation: Evaluation;
  pouring: string | null; // 正在倒入的原料 key（驱动 3D 倒液动画）
  muted: boolean;
  reducedMotion: boolean;
  photo: PhotoControls;
  post: Post | null;
  visibleComments: number;
  hint: boolean; // 首开引导

  set: (patch: Partial<Recipe>) => void;
  setPouring: (k: string | null) => void;
  toggleMute: () => void;
  dismissHint: () => void;
  reset: () => void;
  randomChaos: () => void;
  serve: () => void;
  enterPhoto: () => void;
  setPhoto: (patch: Partial<PhotoControls>) => void;
  shutterDone: (photoDataUrl: string) => void;
  sendingDone: () => void;
  addComment: () => void;
  remix: () => void;
  finishRemix: () => void;
  startShutter: () => void;
}

export const useStore = create<Store>((set, get) => ({
  phase: 'mixing',
  locked: false,
  recipe: { ...DEFAULT_RECIPE },
  evaluation: evaluateRecipe(DEFAULT_RECIPE),
  pouring: null,
  muted: false,
  reducedMotion:
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  photo: { ...DEFAULT_PHOTO },
  post: null,
  visibleComments: 0,
  hint: true,

  set: (patch) =>
    set((s) => {
      const recipe = { ...s.recipe, ...patch };
      return { recipe, evaluation: evaluateRecipe(recipe) };
    }),
  setPouring: (k) => set({ pouring: k }),
  toggleMute: () => set((s) => ({ muted: !s.muted })),
  dismissHint: () => set({ hint: false }),

  reset: () =>
    set({
      recipe: { ...DEFAULT_RECIPE },
      evaluation: evaluateRecipe(DEFAULT_RECIPE),
      pouring: null,
    }),

  randomChaos: () => {
    const recipe = randomChaosRecipe();
    set({ recipe, evaluation: evaluateRecipe(recipe), pouring: null });
  },

  serve: () => {
    const s = get();
    if (s.locked || s.phase !== 'mixing') return;
    set({ phase: 'serving', locked: true });
  },
  enterPhoto: () => set({ phase: 'photo', locked: false }),

  setPhoto: (patch) => set((s) => ({ photo: { ...s.photo, ...patch } })),

  startShutter: () => {
    const s = get();
    if (s.locked || s.phase !== 'photo') return;
    set({ phase: 'shutter', locked: true });
  },

  shutterDone: (photoDataUrl) => {
    const s = get();
    const ev = s.evaluation;
    const photoIssue = s.photo.exposure >= 1.55 ? 'overexposed' : null;
    const pool = photoIssue
      ? OVEREXPOSED_COMMENTS
      : ev.result === 'success'
        ? SUCCESS_COMMENTS
        : FAILURE_COMMENTS[ev.result as Exclude<ResultType, 'success'>];
    const comments = pick(pool, 5 + Math.floor(Math.random() * 4)); // 5-8 条
    const titles = photoIssue
      ? OVEREXPOSED_TITLES
      : ev.result === 'success'
        ? SUCCESS_TITLES
        : FAILURE_TITLES;
    const post: Post = {
      photo: photoDataUrl,
      title: titles[Math.floor(Math.random() * titles.length)],
      username: USERNAMES[Math.floor(Math.random() * USERNAMES.length)],
      likes:
        LIKES_RANGE[0] + Math.floor(Math.random() * (LIKES_RANGE[1] - LIKES_RANGE[0])),
      evaluation: ev,
      recipe: { ...s.recipe },
      comments,
      photoIssue,
    };
    set({ post, phase: 'sending', visibleComments: 0 });
  },

  sendingDone: () => set({ phase: 'posting' }),
  addComment: () =>
    set((s) => ({
      visibleComments: Math.min(s.visibleComments + 1, s.post?.comments.length ?? 0),
      phase: 'comments',
    })),

  remix: () => {
    const s = get();
    if (s.locked) return;
    set({ phase: 'remix', locked: true });
  },
  finishRemix: () =>
    set({
      phase: 'mixing',
      locked: false,
      post: null,
      visibleComments: 0,
      recipe: { ...DEFAULT_RECIPE },
      evaluation: evaluateRecipe(DEFAULT_RECIPE),
      pouring: null,
      photo: { ...DEFAULT_PHOTO },
    }),
}));
