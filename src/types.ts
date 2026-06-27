export type RenderMode = 'crossfade' | 'discrete';

export type EasingName = 'linear' | 'easeIn' | 'easeOut' | 'easeInOut' | 'expoOut';

export interface Field {
  images: string[];
}

export interface Point {
  x: number;
  y: number;
}

export interface FieldConfig {
  radius: number;
  mode: RenderMode;
  easing: EasingName;
  smoothing: number;
  invert: boolean;
  gap: number;
}

export type LayoutFn = (index: number, total: number, cols: number) => Point;
