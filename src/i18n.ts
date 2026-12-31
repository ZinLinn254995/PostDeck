import { LangCode } from './types';

export interface Translations {
  appName: string;
  projects: string;
  newProject: string;
  projectNamePlaceholder: string;
  create: string;
  rename: string;
  save: string;
  cancel: string;
  delete: string;
  confirmDeleteProject: string;
  switchProject: string;
  done: string;
  notePlaceholder: string;
  paste: string;
  addNote: string;
  addMedia: string;
  dropHint: string;
  copy: string;
  copied: string;
  replace: string;
  replaced: string;
  edit: string;
  undo: string;
  share: string;
  saveToGallery: string;
  expandFull: string;
  toBubble: string;
  settings: string;
  appearance: string;
  light: string;
  dark: string;
  language: string;
  overlayPermission: string;
  openOverlaySettings: string;
  openAppSettings: string;
  overlayGranted: string;
  overlayNeeded: string;
  overlayPreviewNote: string;
  backup: string;
  exportJson: string;
  importJson: string;
  emptyProjectsTitle: string;
  emptyProjectsDesc: string;
  emptyItemsDesc: string;
  clipboardEmpty: string;
  moveUp: string;
  moveDown: string;
  itemDeleted: string;
  close: string;
  minimize: string;
}

const my: Translations = {
  appName: 'PostDeck',
  projects: 'Projects',
  newProject: 'Project အသစ်',
  projectNamePlaceholder: 'Project နာမည်...',
  create: 'ဖန်တီးမယ်',
  rename: 'နာမည်ပြောင်း',
  save: 'သိမ်းမယ်',
  cancel: 'မလုပ်တော့ပါ',
  delete: 'ဖျက်မယ်',
  confirmDeleteProject: 'ဒီ Project နဲ့ အထဲက မှတ်ထားတာအားလုံး ဖျက်မှာ သေချာလား?',
  switchProject: 'ပြောင်းမယ်',
  done: 'ပြီးပြီ',
  notePlaceholder: 'မှတ်ချင်တဲ့စာ ရိုက်ထည့်ပါ သို့မဟုတ် Paste နှိပ်ပါ...',
  paste: 'Paste',
  addNote: 'Text ထည့်မယ်',
  addMedia: 'ပုံ / Video ထည့်',
  dropHint: 'ပုံ/Video ကို ဒီထဲဆွဲထည့်လို့လည်းရပါတယ်',
  copy: 'Copy',
  copied: 'ကူးပြီး',
  replace: 'Replace',
  replaced: 'အစားထိုးပြီး',
  edit: 'ပြင်မယ်',
  undo: 'ပြန်ယူ',
  share: 'Share',
  saveToGallery: 'သိမ်းမယ်',
  expandFull: 'Fullscreen ချဲ့မယ်',
  toBubble: 'Bubble',
  settings: 'Settings',
  appearance: 'အပြင်အဆင်',
  light: 'Light',
  dark: 'Dark',
  language: 'ဘာသာစကား',
  overlayPermission: 'Display over other apps',
  openOverlaySettings: 'Overlay Permission ဖွင့်မယ်',
  openAppSettings: 'App Permission Settings',
  overlayGranted: 'ခွင့်ပြုပြီး',
  overlayNeeded: 'ခွင့်ပြုချက်လိုအပ်',
  overlayPreviewNote: 'APK ထဲမှာ Display over other apps ခွင့်ပြုထားရင် App ဖွင့်တာနဲ့ ဒီ Bubble Dialog အတိုင်း အခြား app အပေါ်မှာ တိုက်ရိုက်ပေါ်ပါမယ်။',
  backup: 'Backup',
  exportJson: 'Export JSON',
  importJson: 'Import JSON',
  emptyProjectsTitle: 'Project မရှိသေးပါ',
  emptyProjectsDesc: 'Project အသစ်တစ်ခု ဖန်တီးပြီး Text, ပုံ နဲ့ Video တွေကို တစုတစည်း မှတ်ထားနိုင်ပါတယ်။',
  emptyItemsDesc: 'အပေါ်ကနေ စာရိုက်ထည့်ပါ သို့မဟုတ် ပုံ / Video ထည့်ပါ။',
  clipboardEmpty: 'Clipboard ထဲမှာ စာမရှိပါ',
  moveUp: 'အပေါ်တင်',
  moveDown: 'အောက်ချ',
  itemDeleted: 'ဖျက်လိုက်ပါပြီ',
  close: 'ပိတ်မယ်',
  minimize: 'Bubble သို့ခေါက်',
};

const en: Translations = {
  appName: 'PostDeck',
  projects: 'Projects',
  newProject: 'New Project',
  projectNamePlaceholder: 'Project name...',
  create: 'Create',
  rename: 'Rename',
  save: 'Save',
  cancel: 'Cancel',
  delete: 'Delete',
  confirmDeleteProject: 'Delete this project and everything inside it?',
  switchProject: 'Switch',
  done: 'Done',
  notePlaceholder: 'Type a note or tap Paste from clipboard...',
  paste: 'Paste',
  addNote: 'Add Text',
  addMedia: 'Add Image / Video',
  dropHint: 'Or drag & drop images/videos here',
  copy: 'Copy',
  copied: 'Copied',
  replace: 'Replace',
  replaced: 'Replaced',
  edit: 'Edit',
  undo: 'Undo',
  share: 'Share',
  saveToGallery: 'Save',
  expandFull: 'Fullscreen',
  toBubble: 'Bubble',
  settings: 'Settings',
  appearance: 'Appearance',
  light: 'Light',
  dark: 'Dark',
  language: 'Language',
  overlayPermission: 'Display over other apps',
  openOverlaySettings: 'Open Overlay Settings',
  openAppSettings: 'App Permission Settings',
  overlayGranted: 'Allowed',
  overlayNeeded: 'Permission Needed',
  overlayPreviewNote: 'Inside the Android APK, granting Display over other apps opens this exact React Dialog directly over other apps.',
  backup: 'Backup',
  exportJson: 'Export JSON',
  importJson: 'Import JSON',
  emptyProjectsTitle: 'No projects yet',
  emptyProjectsDesc: 'Create a project to keep your text notes, images, and videos together.',
  emptyItemsDesc: 'Add a text note or upload an image/video above.',
  clipboardEmpty: 'Clipboard is empty',
  moveUp: 'Move up',
  moveDown: 'Move down',
  itemDeleted: 'Item deleted',
  close: 'Close',
  minimize: 'Minimize to Bubble',
};

export function getTranslations(lang: LangCode): Translations {
  return lang === 'my' ? my : en;
}

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.floor((Date.now() - timestamp) / 1000);
  if (diffSec < 60) return 'now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 30) return `${diffDays}d`;
  return new Date(timestamp).toLocaleDateString();
}
