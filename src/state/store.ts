import { create } from 'zustand';
import type { Evaluation, Phase, Recipe, ResultType } from '../types';
import { DEFAULT_RECIPE } from '../types';
import { evaluateRecipe } from '../lib/scoring';
import {
  ACHIEVEMENT_CATALOG,
  DEFAULT_ACHIEVEMENT_PROGRESS,
  detectMilestoneAchievements,
  detectMixAchievements,
  unlockAchievements,
} from '../lib/achievements';
import type { Achievement, AchievementId, AchievementProgress } from '../lib/achievements';
import {
  FAILURE_COMMENTS,
  SUCCESS_COMMENTS,
  SUCCESS_TITLES,
  FAILURE_TITLES,
  EMPTY_CUP_COMMENTS,
  EMPTY_CUP_TITLES,
  EMPTY_CUP_REPLY_THREADS,
  OVEREXPOSED_COMMENTS,
  OVEREXPOSED_TITLES,
  FAILURE_EVENT_COMMENTS,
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
import type { DialogueThread, FailureEvent } from '../data/comments';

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
export type CommentEvent =
  | ResultType
  | FailureEvent
  | 'generic_extra'
  | 'generic_bystander'
  | 'photo_overexposed'
  | 'success_side';

export interface PostComment {
  username: string;
  text: string;
  kind: CommentKind;
  event: CommentEvent;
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

const ACHIEVEMENT_STORAGE_KEY = 'cmix-achievements-v1';

const loadAchievementProgress = (): AchievementProgress => {
  if (typeof window === 'undefined') return { ...DEFAULT_ACHIEVEMENT_PROGRESS };
  try {
    const raw = window.localStorage.getItem(ACHIEVEMENT_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_ACHIEVEMENT_PROGRESS };
    const saved = JSON.parse(raw) as Partial<AchievementProgress>;
    const validIds = new Set<AchievementId>(
      ACHIEVEMENT_CATALOG.map((achievement) => achievement.id),
    );
    const validEndings = new Set<ResultType>([
      'success',
      'muddy_layer',
      'sour_bitter',
      'too_sweet',
      'watery',
      'burnt_medicine',
      'pulp_aquarium',
      'bubble_chaos',
      'pretty_but_bad',
      'coffee_overload',
      'orange_overload',
    ]);
    const unlocked = Object.fromEntries(
      Object.entries(saved.unlocked ?? {}).filter(
        ([id, date]) => validIds.has(id as AchievementId) && typeof date === 'string',
      ),
    ) as AchievementProgress['unlocked'];
    return {
      unlocked,
      endings: [...new Set((saved.endings ?? []).filter((ending) => validEndings.has(ending)))],
      emptyServeAttempts: Math.max(0, Math.min(10, Number(saved.emptyServeAttempts) || 0)),
      totalPosts: Math.max(0, Number(saved.totalPosts) || 0),
    };
  } catch {
    return { ...DEFAULT_ACHIEVEMENT_PROGRESS };
  }
};

const saveAchievementProgress = (progress: AchievementProgress) => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ACHIEVEMENT_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // 隐私模式或存储空间不足时不阻断游戏流程。
  }
};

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
  event: CommentEvent;
  reply?: string;
}

export const detectFailureEvents = (recipe: Recipe, ev: Evaluation): FailureEvent[] => {
  const events: FailureEvent[] = [];
  const liquidTotal =
    recipe.orangeJuice + recipe.espresso + recipe.syrup + recipe.water + recipe.sparkling;

  if (liquidTotal === 0 && recipe.ice === 0) events.push('empty_cup');
  if (recipe.orangeJuice >= 60 && recipe.sparkling >= 40 && recipe.espresso <= 5) {
    events.push('fanta_sea');
  }
  if (recipe.stirred) events.push('stirred_mud');
  if (recipe.pourSpeed === 'violent') events.push('violent_pour');
  if (recipe.ice < 20 && liquidTotal >= 60) events.push('no_ice');
  if (recipe.iceType === 'crushed' && recipe.ice >= 60) events.push('crushed_ice_melt');
  if (recipe.ice >= 90) events.push('ice_overload');
  if (liquidTotal > 360) events.push('overflow');
  if (liquidTotal > 0 && liquidTotal < 80) events.push('underfilled');
  if (recipe.water >= 80 || ev.dilution > 45) events.push('waterlogged');
  if (recipe.sparkling > 120) events.push('soda_volcano');
  if (recipe.pulp === 'lots') events.push('pulp_heavy');
  if (recipe.roast === 'dark' && recipe.extraction === 'over') events.push('burnt_overextract');
  if (recipe.syrup > 15) events.push('syrup_dominant');
  if (
    recipe.orangeType === 'sour' &&
    recipe.roast === 'light' &&
    recipe.syrup < 3
  ) events.push('acid_clash');
  if (recipe.espresso > 65 || (recipe.orangeJuice > 0 && recipe.espresso / recipe.orangeJuice > 0.7)) {
    events.push('coffee_dominant');
  }
  if (recipe.orangeJuice > 200 || (recipe.orangeJuice > 150 && recipe.espresso < 20)) {
    events.push('orange_dominant');
  }
  if (recipe.espresso <= 5 && recipe.orangeJuice > 50) events.push('no_coffee');
  if (recipe.orangeJuice <= 20 && recipe.espresso > 15) events.push('no_orange');
  if (ev.layerScore >= 70 && ev.flavorScore < 50) events.push('beauty_trap');

  return events;
};

const FAILURE_EVENT_PRIORITY: FailureEvent[] = [
  'empty_cup',
  'fanta_sea',
  'overflow',
  'soda_volcano',
  'stirred_mud',
  'violent_pour',
  'burnt_overextract',
  'syrup_dominant',
  'acid_clash',
  'coffee_dominant',
  'orange_dominant',
  'no_coffee',
  'no_orange',
  'waterlogged',
  'pulp_heavy',
  'no_ice',
  'ice_overload',
  'crushed_ice_melt',
  'underfilled',
  'beauty_trap',
];

const buildComments = (
  ev: Evaluation,
  photoIssue: Post['photoIssue'],
  recipe: Recipe,
): PostComment[] => {
  const result = ev.result;
  const target = 5 + Math.floor(Math.random() * 4); // 5–8 个一级评论
  const liquidTotal =
    recipe.orangeJuice + recipe.espresso + recipe.syrup + recipe.water + recipe.sparkling;
  const completelyEmpty = liquidTotal === 0 && recipe.ice === 0;
  const drafts: CommentDraft[] = [];
  const used = new Set<string>();

  const addStrings = (
    pool: string[],
    count: number,
    kind: CommentKind,
    event: CommentEvent,
  ) => {
    const available = pool.filter((text) => !used.has(text));
    pick(available, count).forEach((text) => {
      used.add(text);
      drafts.push({ text, kind, event });
    });
  };

  const addThread = (
    pool: DialogueThread[],
    kind: CommentKind,
    event: CommentEvent,
  ) => {
    const available = pool.filter(({ text }) => !used.has(text));
    const thread = pick(available, 1)[0];
    if (!thread) return;
    used.add(thread.text);
    drafts.push({ text: thread.text, reply: thread.reply, kind, event });
  };

  if (photoIssue) {
    addStrings(OVEREXPOSED_COMMENTS, 3, 'photo', 'photo_overexposed');
    addStrings(PHOTO_BYSTANDER_COMMENTS, 1, 'bystander', 'photo_overexposed');
    if (Math.random() < 0.72) {
      addThread(PHOTO_REPLY_THREADS, 'photo', 'photo_overexposed');
    }
    addStrings(
      OVEREXPOSED_COMMENTS,
      target - drafts.length,
      'photo',
      'photo_overexposed',
    );
  } else if (completelyEmpty) {
    addStrings(EMPTY_CUP_COMMENTS, 4, 'main', 'empty_cup');
    if (Math.random() < 0.72) addThread(EMPTY_CUP_REPLY_THREADS, 'bystander', 'empty_cup');
    addStrings(EMPTY_CUP_COMMENTS, target - drafts.length, 'main', 'empty_cup');
  } else if (result === 'success') {
    addStrings(SUCCESS_COMMENTS, 3, 'main', 'success');
    addStrings(SUCCESS_SIDE_COMMENTS, 1, 'bystander', 'success_side');
    if (Math.random() < 0.52) addThread(SUCCESS_REPLY_THREADS, 'bystander', 'success_side');
    addStrings(SUCCESS_COMMENTS, target - drafts.length, 'main', 'success');
  } else {
    const failureEvents = detectFailureEvents(recipe, ev).sort(
      (a, b) => FAILURE_EVENT_PRIORITY.indexOf(a) - FAILURE_EVENT_PRIORITY.indexOf(b),
    );
    const selectedEvents = failureEvents.slice(0, 2);

    selectedEvents.forEach((event) => {
      addStrings(FAILURE_EVENT_COMMENTS[event], 1, 'main', event);
    });
    if (drafts.length < 2 && failureEvents.length > 0) {
      const event = failureEvents[0];
      addStrings(FAILURE_EVENT_COMMENTS[event], 2 - drafts.length, 'main', event);
    }
    addStrings(FAILURE_COMMENTS[result], Math.max(1, 3 - drafts.length), 'main', result);
    addStrings(EXTRA_JABS, 1, 'extra', 'generic_extra');

    // 第五个位置在普通路人和逆风楼中楼之间二选一，避免回复链挤掉主事故。
    if (Math.random() < 0.68) {
      addThread(FAILURE_REPLY_THREADS_BY_RESULT[result], 'bystander', result);
    } else {
      addStrings(BYSTANDER_COMMENTS, 1, 'bystander', 'generic_bystander');
    }

    addStrings(FAILURE_COMMENTS[result], target - drafts.length, 'main', result);
    addStrings(EXTRA_JABS, target - drafts.length, 'extra', 'generic_extra');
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
      event: draft.event,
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
  helpOpen: boolean;
  achievementProgress: AchievementProgress;
  achievementQueue: Achievement[];

  set: (patch: Partial<Recipe>) => void;
  setPouring: (k: string | null) => void;
  toggleMute: () => void;
  toggleHelp: () => void;
  /** @deprecated 兼容现有验收脚本 */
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
  dismissAchievement: () => void;
}

const initialAchievementProgress = loadAchievementProgress();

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
  helpOpen: false,
  achievementProgress: initialAchievementProgress,
  achievementQueue: [],

  set: (patch) =>
    set((s) => {
      const recipe = { ...s.recipe, ...patch };
      return { recipe, evaluation: evaluateRecipe(recipe) };
    }),
  setPouring: (k) => set({ pouring: k }),
  toggleMute: () => set((s) => ({ muted: !s.muted })),
  toggleHelp: () => set((s) => ({ helpOpen: !s.helpOpen })),
  dismissHint: () => set({ helpOpen: false }),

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
    const liquidTotal =
      s.recipe.orangeJuice +
      s.recipe.espresso +
      s.recipe.syrup +
      s.recipe.water +
      s.recipe.sparkling;
    const isEmpty = liquidTotal === 0;

    if (isEmpty && !s.achievementProgress.unlocked.air_serve) {
      const attemptedProgress = {
        ...s.achievementProgress,
        emptyServeAttempts: Math.min(10, s.achievementProgress.emptyServeAttempts + 1),
      };
      const unlocked = unlockAchievements(
        attemptedProgress,
        detectMilestoneAchievements(attemptedProgress),
      );
      saveAchievementProgress(unlocked.progress);
      const canServeAir = Boolean(unlocked.progress.unlocked.air_serve);
      set({
        achievementProgress: unlocked.progress,
        achievementQueue: [...s.achievementQueue, ...unlocked.newlyUnlocked],
        ...(canServeAir
          ? { phase: 'serving' as const, locked: true, helpOpen: false }
          : {}),
      });
      return;
    }
    set({ phase: 'serving', locked: true, helpOpen: false });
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
    const comments = buildComments(ev, photoIssue, s.recipe);
    const liquidTotal =
      s.recipe.orangeJuice +
      s.recipe.espresso +
      s.recipe.syrup +
      s.recipe.water +
      s.recipe.sparkling;
    const completelyEmpty = liquidTotal === 0 && s.recipe.ice === 0;
    const progressWithEnding: AchievementProgress = {
      ...s.achievementProgress,
      endings: [...new Set([...s.achievementProgress.endings, ev.result])],
      totalPosts: s.achievementProgress.totalPosts + 1,
    };
    const unlocked = unlockAchievements(progressWithEnding, [
      ...detectMixAchievements(s.recipe, s.photo, ev),
      ...detectMilestoneAchievements(progressWithEnding),
    ]);
    saveAchievementProgress(unlocked.progress);
    const titles = photoIssue
      ? OVEREXPOSED_TITLES
      : completelyEmpty
        ? EMPTY_CUP_TITLES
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
    set({
      post,
      phase: 'sending',
      visibleComments: 0,
      achievementProgress: unlocked.progress,
      achievementQueue: [...s.achievementQueue, ...unlocked.newlyUnlocked],
    });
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
      helpOpen: false,
    }),

  dismissAchievement: () =>
    set((s) => ({ achievementQueue: s.achievementQueue.slice(1) })),
}));
