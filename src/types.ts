export type PlatformId = 'tiktok' | 'facebook' | 'youtube';

export type PostStatus =
  | 'idea'
  | 'scripting'
  | 'generating'
  | 'editing'
  | 'ready'
  | 'posted';

export type MediaKind = 'image' | 'video';

export type CaptureSlot =
  | 'title'
  | 'hook'
  | 'caption'
  | 'hashtags'
  | 'firstComment'
  | 'script'
  | 'imagePrompt'
  | 'videoPrompt';

export interface MediaItem {
  id: string;
  kind: MediaKind;
  label: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  durationSec?: number;
  /** Built-in static asset path for seeded sample items */
  staticUrl?: string;
  /** True when binary blob is persisted in IndexedDB under mediaBlobs[id] */
  hasBlob: boolean;
  isCover?: boolean;
  createdAt: number;
}

export interface PromptItem {
  id: string;
  kind: 'image' | 'video';
  tool: string;
  sceneLabel: string;
  text: string;
  createdAt: number;
}

export interface ChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface PlatformState {
  enabled: boolean;
  posted: boolean;
  postedAt?: number;
  postUrl: string;
  customTitle?: string;
}

export interface SimulationPost {
  id: string;
  title: string;
  hook: string;
  caption: string;
  hashtags: string;
  firstComment: string;
  script: string;
  voiceoverNotes: string;
  status: PostStatus;
  aspectRatio: '9:16' | '4:5' | '1:1';
  activePreviewPlatform: PlatformId;
  platforms: Record<PlatformId, PlatformState>;
  media: MediaItem[];
  prompts: PromptItem[];
  checklist: ChecklistItem[];
  createdAt: number;
  updatedAt: number;
}

export type OverlayViewMode = 'hidden' | 'edge' | 'shelf' | 'switcher';
export type OverlayPurpose = 'save' | 'post';
export type NavView = 'feed' | 'ready' | 'vault' | 'apk' | 'settings';
export type LangCode = 'my' | 'en';
export type ThemeMode = 'dark' | 'light';

export interface CreatorProfile {
  name: string;
  handle: string;
  avatarUrl: string;
}

export interface AppSettings {
  theme: ThemeMode;
  lang: LangCode;
  overlaySide: 'left' | 'right';
  overlayOpacity: number; // 0.6 to 1.0
  overlayEdgeY: number; // percentage from top (15..80)
  profile: CreatorProfile;
}
