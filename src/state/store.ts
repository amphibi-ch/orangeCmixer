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
  EXTRA_JABS,
  BYSTANDER_COMMENTS,
  FAILURE_REPLY_THREADS_BY_RESULT,
  SUCCESS_SIDE_COMMENTS,
  SUCCESS_REPLY_THREADS,
  PHOTO_BYSTANDER_COMMENTS,
  PHOTO_REPLY_THREADS,
  COMMENTER_USERNAMES,
  USERNAMES,
  LIKES_RANGE,
} from '../data/comments';
import type { DialogueThread } from '../data/comments';

export interface PhotoState {
  light: number; // 灯光方向 -1..1
  exposure: number; // 0.5 - 1.8
  bg: string;
}

export const DEFAULT_PHOTO: PhotoState = {
  light: -0.4,
  exposure: 1,
  bg: '#2a1608',
};

/** @deprecated 兼容旧引用 */
export type PhotoControls = PhotoState;

export type CommentKind = 'main' | 'extra' | 'photo' | 'bystander';

export interface PostComment {
  username: string;
  text: string;
  kind: CommentKind;
  reply?: {
    username: string;
    text: string;
  };
}

export interface Post {
  photo: string;
  title: string;
  username: string;
  likes: number;
  evaluation: Evaluation;
  recipe: Recipe;
  comments: PostComment[];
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

const shuffle = <T,>(arr: T[]): T[] => {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

interface CommentDraft {
  text: string;
  kind: CommentKind;
  reply?: string;
}

const buildComments = (
  result: ResultType,
  photoIssue: Post['photoIssue'],
): PostComment[] => {
  const target = 5 + Math.floor(Math.random() * 4); // 5–8 个一级评论
  const drafts: CommentDraft[] = [];
  const used = new Set<string>();

  const addStrings = (pool: string[], count: number, kind: CommentKind) => {
    const available = pool.filter((text) => !used.has(text));
    pick(available, count).forEach((text) => {
      used.add(text);
      drafts.push({ text, kind });
    });
  };

  const addThread = (pool: DialogueThread[], kind: CommentKind) => {
    const available = pool.filter(({ text }) => !used.has(text));
    const thread = pick(available, 1)[0];
    if (!thread) return;
    used.add(thread.text);
    drafts.push({ text: thread.text, reply: thread.reply, kind });
  };

  if (photoIssue) {
    addStrings(OVEREXPOSED_COMMENTS, 3, 'photo');
    addStrings(PHOTO_BYSTANDER_COMMENTS, 1, 'bystander');
    if (Math.random() < 0.72) addThread(PHOTO_REPLY_THREADS, 'photo');
    addStrings(OVEREXPOSED_COMMENTS, target - drafts.length, 'photo');
  } else if (result === 'success') {
    addStrings(SUCCESS_COMMENTS, 3, 'main');
    addStrings(SUCCESS_SIDE_COMMENTS, 1, 'bystander');
    if (Math.random() < 0.52) addThread(SUCCESS_REPLY_THREADS, 'bystander');
    addStrings(SUCCESS_COMMENTS, target - drafts.length, 'main');
  } else {
    addStrings(FAILURE_COMMENTS[result], 2, 'main');
    addStrings(EXTRA_JABS, 1, 'extra');
    addStrings(BYSTANDER_COMMENTS, 1, 'bystander');
    // 每杯最多一组逆风楼中楼；出现频率够被发现，但不会抢走主事故。
    if (Math.random() < 0.68) addThread(FAILURE_REPLY_THREADS_BY_RESULT[result], 'bystander');
    addStrings(FAILURE_COMMENTS[result], target - drafts.length, 'main');
    addStrings(EXTRA_JABS, target - drafts.length, 'extra');
  }

  const selected = shuffle(drafts).slice(0, target);
  const authors = pick(COMMENTER_USERNAMES, selected.length);

  return selected.map((draft, index) => {
    const username = authors[index];
    const replyAuthorPool = COMMENTER_USERNAMES.filter((name) => name !== username);
    return {
      username,
      text: draft.text,
      kind: draft.kind,
      reply: draft.reply
        ? {
            username: replyAuthorPool[Math.floor(Math.random() * replyAuthorPool.length)],
            text: draft.reply,
          }
        : undefined,
    };
  });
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
    const comments = buildComments(ev.result, photoIssue);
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
