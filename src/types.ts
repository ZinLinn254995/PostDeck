export type LangCode = 'my' | 'en';
export type ThemeMode = 'light' | 'dark';
export type ItemKind = 'text' | 'image' | 'video';

export interface ProjectItem {
  id: string;
  kind: ItemKind;
  text?: string;
  label?: string;
  fileName?: string;
  mimeType?: string;
  sizeBytes?: number;
  hasBlob?: boolean;
  staticUrl?: string;
  createdAt: number;
  updatedAt: number;
}

export interface Project {
  id: string;
  name: string;
  items: ProjectItem[];
  createdAt: number;
  updatedAt: number;
}

export interface AppSettings {
  theme: ThemeMode;
  lang: LangCode;
  bubbleSide: 'left' | 'right';
  bubbleYPercent: number;
}

export type AppViewMode = 'bubble' | 'dialog' | 'full';
