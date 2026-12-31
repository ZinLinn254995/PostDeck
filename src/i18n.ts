import { LangCode, PostStatus, CaptureSlot } from './types';

export interface Translations {
  appName: string;
  navFeed: string;
  navReady: string;
  navVault: string;
  navApk: string;
  navSettings: string;
  overlayOpen: string;
  overlayShelf: string;
  newPost: string;
  searchPlaceholder: string;
  allStatuses: string;
  statusDrafts: string;
  statusLabels: Record<PostStatus, string>;
  filterAll: string;
  tabPostKit: string;
  tabScriptPrompts: string;
  tabMedia: string;
  tabChecklist: string;
  slotLabels: Record<CaptureSlot, string>;
  modeSave: string;
  modePost: string;
  pasteFromClipboard: string;
  saveToPost: string;
  copyText: string;
  copied: string;
  copyImage: string;
  shareMedia: string;
  pinTopOrDownload: string;
  pinTopLabel: string;
  downloadLabel: string;
  safeZone: string;
  seeMore: string;
  seeLess: string;
  firstCommentLabel: string;
  uploadMediaHint: string;
  addMedia: string;
  addPrompt: string;
  imagePrompt: string;
  videoPrompt: string;
  markReady: string;
  markPosted: string;
  deletePost: string;
  confirmDelete: string;
  cancel: string;
  confirm: string;
  duplicatePost: string;
  emptyPostsTitle: string;
  emptyPostsDesc: string;
  emptyMediaTitle: string;
  emptyMediaDesc: string;
  backToQueue: string;
  setCover: string;
  coverLabel: string;
  voiceoverNotes: string;
  targetPlatforms: string;
  postedCheck: string;
  addCheckItem: string;
  activePostLabel: string;
  switchPost: string;
  dropMediaOverlay: string;
  overlayOpacity: string;
  dockLeft: string;
  dockRight: string;
  collapseToEdge: string;
  launchNativeOverlay: string;
  nativeOverlayNote: string;
  webOverlayHint: string;
  settingsAppearance: string;
  settingsThemeDark: string;
  settingsThemeLight: string;
  settingsLanguage: string;
  settingsProfile: string;
  settingsCreatorName: string;
  settingsCreatorHandle: string;
  settingsBackup: string;
  exportBackup: string;
  importBackup: string;
  resetDemo: string;
  storageUsed: string;
  apkTitle: string;
  apkSubtitle: string;
  apkStep1Title: string;
  apkStep1Desc: string;
  apkStep2Title: string;
  apkStep2Desc: string;
  apkStep3Title: string;
  apkStep3Desc: string;
  noPreviewMedia: string;
  dragHint: string;
  quickCreateTitle: string;
  createBtn: string;
}

const my: Translations = {
  appName: 'PostDeck',
  navFeed: 'Simulation Feed',
  navReady: 'Ready to Post',
  navVault: 'Media Vault',
  navApk: 'APK & Overlay',
  navSettings: 'Settings',
  overlayOpen: 'Overlay Shelf',
  overlayShelf: 'Overlay Shelf',
  newPost: 'Post အသစ်',
  searchPlaceholder: 'Title, script, hashtag ရှာရန်...',
  allStatuses: 'အားလုံး',
  statusDrafts: 'Draft',
  statusLabels: {
    idea: 'Idea',
    scripting: 'Scripting',
    generating: 'Generating',
    editing: 'Editing',
    ready: 'Ready',
    posted: 'Posted',
  },
  filterAll: 'All',
  tabPostKit: 'Post Kit',
  tabScriptPrompts: 'Script & Prompts',
  tabMedia: 'Media',
  tabChecklist: 'Checklist',
  slotLabels: {
    title: 'Title',
    hook: 'Hook (အဖွင့်စာ)',
    caption: 'Caption',
    hashtags: 'Hashtags',
    firstComment: 'First Comment',
    script: 'Script',
    imagePrompt: 'Image Prompt',
    videoPrompt: 'Video Prompt',
  },
  modeSave: 'SAVE',
  modePost: 'POST',
  pasteFromClipboard: 'Clipboard ကူးထည့်',
  saveToPost: 'Post ထဲသိမ်းမယ်',
  copyText: 'Copy',
  copied: 'ကူးပြီး',
  copyImage: 'Copy ပုံ',
  shareMedia: 'Share',
  pinTopOrDownload: 'Save / Top',
  pinTopLabel: 'Top #1',
  downloadLabel: 'Save',
  safeZone: 'Safe Zone',
  seeMore: 'See more',
  seeLess: 'Less',
  firstCommentLabel: 'Pinned / First Comment',
  uploadMediaHint: 'ပုံ သို့မဟုတ် Video များကို ဒီနေရာသို့ ဆွဲထည့်ပါ သို့မဟုတ် နှိပ်ပြီး ရွေးပါ',
  addMedia: 'ပုံ / Video ထည့်',
  addPrompt: 'Prompt အသစ်ထည့်',
  imagePrompt: 'Image Prompt',
  videoPrompt: 'Video Prompt',
  markReady: 'Ready မှတ်မယ်',
  markPosted: 'Posted မှတ်မယ်',
  deletePost: 'ဖျက်မယ်',
  confirmDelete: 'ဒီ Simulation Post ကို ဖျက်မှာ သေချာလား?',
  cancel: 'မလုပ်တော့ပါ',
  confirm: 'ဖျက်မယ်',
  duplicatePost: 'Duplicate',
  emptyPostsTitle: 'Simulation Post မရှိသေးပါ',
  emptyPostsDesc: 'Overlay Shelf (SAVE) သို့မဟုတ် Post အသစ်ခလုတ်ကို နှိပ်ပြီး စာ/ပုံ/Video စုဆောင်းပါ။',
  emptyMediaTitle: 'Media Vault ထဲ ပုံ/Video မရှိသေးပါ',
  emptyMediaDesc: 'Simulation Post တစ်ခုထဲမှာ ပုံ/Video upload လုပ်ရင် ဒီနေရာမှာ တစုတစည်း ပေါ်လာမယ်။',
  backToQueue: 'စာရင်းသို့',
  setCover: 'Cover ထား',
  coverLabel: 'Cover',
  voiceoverNotes: 'Voiceover / Editing မှတ်စု',
  targetPlatforms: 'တင်မည့် Platform များ',
  postedCheck: 'တင်ပြီးပြီ',
  addCheckItem: 'Checklist ထပ်ထည့်...',
  activePostLabel: 'Active Post',
  switchPost: 'ပြောင်းမယ်',
  dropMediaOverlay: 'ပုံ/Video ဒီထဲဆွဲချ သို့မဟုတ် နှိပ်ထည့်',
  overlayOpacity: 'Opacity',
  dockLeft: 'ဘယ်ကပ်',
  dockRight: 'ညာကပ်',
  collapseToEdge: 'ဘေးသို့ကပ်ထား',
  launchNativeOverlay: 'Android Floating Overlay ဖွင့်မယ်',
  nativeOverlayNote: 'APK ထဲကနေ Display over other apps ခွင့်ပြုထားရင် AI / TikTok / FB အပေါ်မှာ အမြဲပေါ်နေမယ်။',
  webOverlayHint: 'Tablet/Desktop မှာ Tile တွေကို Drag & Drop ဆွဲထည့် သို့မဟုတ် 1-Tap Copy လုပ်သုံးနိုင်ပါတယ်။',
  settingsAppearance: 'အပြင်အဆင်',
  settingsThemeDark: 'Dark Studio',
  settingsThemeLight: 'Light',
  settingsLanguage: 'ဘာသာစကား',
  settingsProfile: 'Creator Page အချက်အလက်',
  settingsCreatorName: 'Page / Channel နာမည်',
  settingsCreatorHandle: 'Handle (@username)',
  settingsBackup: 'Backup & Data',
  exportBackup: 'JSON Backup ထုတ်မယ်',
  importBackup: 'Backup ပြန်သွင်းမယ်',
  resetDemo: 'Sample Data ပြန်တင်',
  storageUsed: 'သိမ်းထားသော Media',
  apkTitle: 'GitHub Actions APK & Native Overlay',
  apkSubtitle: 'ဒီ Project ကို GitHub ပေါ် Push လိုက်တာနဲ့ Android APK အလိုအလျောက် Build ပြီး Download ဆွဲ Install တင်နိုင်ပါတယ်။',
  apkStep1Title: '01. GitHub Repository သို့ Push လုပ်ပါ',
  apkStep1Desc: 'ဒီ Project ထဲမှာ /android-app (Kotlin + OverlayShelfService) နဲ့ .github/workflows/build-apk.yml အသင့်ပါပြီးသားဖြစ်ပါတယ်။',
  apkStep2Title: '02. GitHub Actions → Artifacts မှ APK ဒေါင်းပါ',
  apkStep2Desc: 'main branch ကို Push လိုက်တိုင်း Actions က Web Studio ကို compile လုပ်ပြီး Gradle နဲ့ PostDeck-debug.apk ထုတ်ပေးပါမယ်။',
  apkStep3Title: '03. ဖုန်း/Tablet မှာ Display over other apps ဖွင့်ပါ',
  apkStep3Desc: 'APK Install ပြီးရင် Settings > Display over other apps ခွင့်ပြုလိုက်တာနဲ့ AI apps / TikTok / FB / YT အပေါ်ကနေ SAVE ⇄ POST သုံးလို့ရပါပြီ။',
  noPreviewMedia: 'ပုံ သို့မဟုတ် Video ထည့်ရန်',
  dragHint: '1-Tap Copy · Drag to paste',
  quickCreateTitle: 'Quick Post နာမည်...',
  createBtn: 'ဖန်တီးမယ်',
};

const en: Translations = {
  appName: 'PostDeck',
  navFeed: 'Simulation Feed',
  navReady: 'Ready to Post',
  navVault: 'Media Vault',
  navApk: 'APK & Overlay',
  navSettings: 'Settings',
  overlayOpen: 'Overlay Shelf',
  overlayShelf: 'Overlay Shelf',
  newPost: 'New Post',
  searchPlaceholder: 'Search titles, scripts, hashtags...',
  allStatuses: 'All',
  statusDrafts: 'Drafts',
  statusLabels: {
    idea: 'Idea',
    scripting: 'Scripting',
    generating: 'Generating',
    editing: 'Editing',
    ready: 'Ready',
    posted: 'Posted',
  },
  filterAll: 'All',
  tabPostKit: 'Post Kit',
  tabScriptPrompts: 'Script & Prompts',
  tabMedia: 'Media',
  tabChecklist: 'Checklist',
  slotLabels: {
    title: 'Title',
    hook: 'Hook',
    caption: 'Caption',
    hashtags: 'Hashtags',
    firstComment: 'First Comment',
    script: 'Script',
    imagePrompt: 'Image Prompt',
    videoPrompt: 'Video Prompt',
  },
  modeSave: 'SAVE',
  modePost: 'POST',
  pasteFromClipboard: 'Paste Clipboard',
  saveToPost: 'Save to Post',
  copyText: 'Copy',
  copied: 'Copied',
  copyImage: 'Copy Img',
  shareMedia: 'Share',
  pinTopOrDownload: 'Save / Top',
  pinTopLabel: 'Top #1',
  downloadLabel: 'Save',
  safeZone: 'Safe Zone',
  seeMore: 'See more',
  seeLess: 'Less',
  firstCommentLabel: 'Pinned / First Comment',
  uploadMediaHint: 'Drop images or videos here, or tap to browse files',
  addMedia: 'Add Media',
  addPrompt: 'Add Prompt',
  imagePrompt: 'Image Prompt',
  videoPrompt: 'Video Prompt',
  markReady: 'Mark Ready',
  markPosted: 'Mark Posted',
  deletePost: 'Delete',
  confirmDelete: 'Delete this Simulation Post and its attached media?',
  cancel: 'Cancel',
  confirm: 'Delete',
  duplicatePost: 'Duplicate',
  emptyPostsTitle: 'No Simulation Posts yet',
  emptyPostsDesc: 'Use the Overlay Shelf (SAVE) or tap New Post to gather scripts, prompts, images, and videos.',
  emptyMediaTitle: 'No media in your vault yet',
  emptyMediaDesc: 'Images and videos added to any Simulation Post appear here together.',
  backToQueue: 'Back to Queue',
  setCover: 'Set Cover',
  coverLabel: 'Cover',
  voiceoverNotes: 'Voiceover & Editing Notes',
  targetPlatforms: 'Target Platforms',
  postedCheck: 'Posted',
  addCheckItem: 'Add checklist item...',
  activePostLabel: 'Active Post',
  switchPost: 'Switch',
  dropMediaOverlay: 'Drop image/video here or tap',
  overlayOpacity: 'Opacity',
  dockLeft: 'Dock Left',
  dockRight: 'Dock Right',
  collapseToEdge: 'Collapse to edge',
  launchNativeOverlay: 'Open Android Floating Overlay',
  nativeOverlayNote: 'Grant Display over other apps inside the APK to keep this shelf floating above AI, TikTok, Facebook, and YouTube.',
  webOverlayHint: 'On tablet or desktop, drag tiles directly into text fields or use 1-tap copy.',
  settingsAppearance: 'Appearance',
  settingsThemeDark: 'Dark Studio',
  settingsThemeLight: 'Light',
  settingsLanguage: 'Language',
  settingsProfile: 'Creator Page Profile',
  settingsCreatorName: 'Page / Channel Name',
  settingsCreatorHandle: 'Handle (@username)',
  settingsBackup: 'Backup & Data',
  exportBackup: 'Export JSON Backup',
  importBackup: 'Import Backup',
  resetDemo: 'Restore Samples',
  storageUsed: 'Stored Media Size',
  apkTitle: 'GitHub Actions APK & Native Overlay',
  apkSubtitle: 'Push this repository to GitHub to automatically build an installable Android APK with the native Overlay Shelf.',
  apkStep1Title: '01. Push to your GitHub repository',
  apkStep1Desc: 'Includes /android-app (Kotlin + OverlayShelfService + Share receiver) and .github/workflows/build-apk.yml.',
  apkStep2Title: '02. Download APK from Actions Artifacts',
  apkStep2Desc: 'Every push to main compiles the web studio and builds PostDeck-debug.apk via Gradle.',
  apkStep3Title: '03. Enable Display over other apps',
  apkStep3Desc: 'After installing on phone or tablet, grant overlay permission to float SAVE / POST above AI and social apps.',
  noPreviewMedia: 'Add an image or video',
  dragHint: '1-Tap Copy · Drag to paste',
  quickCreateTitle: 'Quick post title...',
  createBtn: 'Create',
};

export function getTranslations(lang: LangCode): Translations {
  return lang === 'my' ? my : en;
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.floor((Date.now() - timestamp) / 1000);
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(timestamp).toLocaleDateString();
}
