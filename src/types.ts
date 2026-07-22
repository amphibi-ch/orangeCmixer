export type Phase =
  | 'mixing'
  | 'serving'
  | 'photo'
  | 'shutter'
  | 'sending'
  | 'posting'
  | 'comments'
  | 'remix';

export type Pulp = 'none' | 'little' | 'lots';
export type Roast = 'light' | 'medium' | 'dark';
export type Extraction = 'normal' | 'over';
export type PourSpeed = 'slow' | 'normal' | 'violent';
export type IceType = 'cube' | 'crushed';
export type OrangeType = 'sweet' | 'sour';

export interface Recipe {
  orangeJuice: number; // ml, 0-240
  espresso: number; // ml, 0-100
  syrup: number; // ml, 0-25
  water: number; // ml, 0-120
  sparkling: number; // ml, 0-180
  ice: number; // 0-100 %
  iceType: IceType;
  pulp: Pulp;
  roast: Roast;
  extraction: Extraction;
  pourSpeed: PourSpeed;
  stirred: boolean;
  coffeeLast: boolean;
  orangeType: OrangeType;
}

export type ResultType =
  | 'success'
  | 'muddy_layer'
  | 'sour_bitter'
  | 'too_sweet'
  | 'watery'
  | 'burnt_medicine'
  | 'pulp_aquarium'
  | 'bubble_chaos'
  | 'pretty_but_bad'
  | 'coffee_overload'
  | 'orange_overload';

export interface Scores {
  layerScore: number;
  flavorScore: number;
  visualScore: number;
  sweetness: number;
  acidity: number;
  bitterness: number;
  dilution: number;
  chaos: number;
}

export interface Evaluation extends Scores {
  result: ResultType;
  success: boolean;
}

export const DEFAULT_RECIPE: Recipe = {
  orangeJuice: 0,
  espresso: 0,
  syrup: 0,
  water: 0,
  sparkling: 0,
  ice: 0,
  iceType: 'cube',
  pulp: 'none',
  roast: 'medium',
  extraction: 'normal',
  pourSpeed: 'normal',
  stirred: false,
  coffeeLast: true,
  orangeType: 'sweet',
};

export const LIMITS = {
  orangeJuice: 240,
  espresso: 100,
  syrup: 25,
  water: 120,
  sparkling: 180,
  ice: 100,
} as const;
