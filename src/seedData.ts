import { AppSettings, SimulationPost } from './types';

export const AVATAR_ASSET = '/src/assets/images/avatar_creator_studio_1798709940598.jpg';
export const COFFEE_1_ASSET = '/src/assets/images/reel_coffee_cinematic_1798709940658.jpg';
export const COFFEE_2_ASSET = '/src/assets/images/reel_coffee_scene2_1798709940335.jpg';
export const DESK_ASSET = '/src/assets/images/reel_desk_minimal_1798709941086.jpg';
export const TEA_STALL_ASSET = '/src/assets/images/post_street_neon_1798709940689.jpg';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  lang: 'my',
  overlaySide: 'right',
  overlayOpacity: 0.94,
  overlayEdgeY: 42,
  profile: {
    name: 'Mya Studio',
    handle: '@myastudio.mm',
    avatarUrl: AVATAR_ASSET,
  },
};

export function createEmptyPost(title = 'Untitled Draft'): SimulationPost {
  const now = Date.now();
  const id = `post_${now}_${Math.random().toString(36).slice(2, 7)}`;
  return {
    id,
    title,
    hook: '',
    caption: '',
    hashtags: '',
    firstComment: '',
    script: '',
    voiceoverNotes: '',
    status: 'idea',
    aspectRatio: '9:16',
    activePreviewPlatform: 'tiktok',
    platforms: {
      tiktok: { enabled: true, posted: false, postUrl: '' },
      facebook: { enabled: true, posted: false, postUrl: '' },
      youtube: { enabled: true, posted: false, postUrl: '' },
    },
    media: [],
    prompts: [],
    checklist: [
      { id: `${id}_c1`, label: '9:16 framing & safe zone check', done: false },
      { id: `${id}_c2`, label: 'Myanmar / English subtitles synced', done: false },
      { id: `${id}_c3`, label: 'Cover frame selected', done: false },
      { id: `${id}_c4`, label: 'Audio / copyright check', done: false },
    ],
    createdAt: now,
    updatedAt: now,
  };
}

export function createSeedPosts(): SimulationPost[] {
  const now = Date.now();
  return [
    {
      id: 'seed_coffee_reel',
      title: 'Iced Espresso Pour — Moody Reel',
      hook: 'မနက်ခင်း ကော်ဖီတစ်ခွက်ကို Cinematic အရသာပြောင်းရိုက်နည်း',
      caption:
        'မနက်ခင်း ကော်ဖီတစ်ခွက်ကို Cinematic အရသာပြောင်းရိုက်နည်း။ Side lighting တစ်ခုတည်းနဲ့ 120fps slow pour ကို ရိုက်ကြည့်ပါ — ရိုးရိုးကော်ဖီခွက်ကနေ Commercial shot တစ်ခုလို ချက်ချင်းပြောင်းသွားမယ်။',
      hashtags: '#coffeevideography #aiworkflow #cinematicreels #myanmarcreator #espresso',
      firstComment: 'ဒီ shot တွေအတွက် သုံးထားတဲ့ AI Image & Video prompt တွေကို လိုချင်ရင် "PROMPT" လို့ comment ခဲ့ပေးပါ။',
      script:
        '[0:00 - 0:03] Hook: Close-up ice cracking + espresso splash.\nVO: "မနက်ခင်း ကော်ဖီတစ်ခွက်ကို Commercial ကြော်ငြာလို ရိုက်ချင်လား?"\n\n[0:03 - 0:09] Scene 2: Beans falling into matte black grinder.\nVO: "ပထမဆုံး အလင်းကို ဘေးတိုက် 45° ပဲထားပါ။"\n\n[0:09 - 0:15] Scene 3: Warm steam curling in amber rim light + CTA.\nVO: "Prompt နဲ့ camera angle ကို comment မှာ ယူလိုက်ပါ။"',
      voiceoverNotes: 'Calm natural tone · Subtle ice & espresso pour SFX at -12dB · Warm amber LUT.',
      status: 'ready',
      aspectRatio: '9:16',
      activePreviewPlatform: 'tiktok',
      platforms: {
        tiktok: { enabled: true, posted: false, postUrl: '' },
        facebook: { enabled: true, posted: false, postUrl: '' },
        youtube: { enabled: true, posted: false, postUrl: '', customTitle: 'Cinematic Iced Espresso in 15 Seconds' },
      },
      media: [
        {
          id: 'seed_media_coffee_1',
          kind: 'image',
          label: 'Cover · Espresso Pour',
          fileName: 'espresso_pour_scene01.jpg',
          mimeType: 'image/jpeg',
          sizeBytes: 412000,
          staticUrl: COFFEE_1_ASSET,
          hasBlob: false,
          isCover: true,
          createdAt: now - 1000 * 60 * 140,
        },
        {
          id: 'seed_media_coffee_2',
          kind: 'image',
          label: 'Scene 02 · Grinder Beans',
          fileName: 'coffee_beans_scene02.jpg',
          mimeType: 'image/jpeg',
          sizeBytes: 384000,
          staticUrl: COFFEE_2_ASSET,
          hasBlob: false,
          isCover: false,
          createdAt: now - 1000 * 60 * 110,
        },
      ],
      prompts: [
        {
          id: 'pr_coffee_1',
          kind: 'image',
          tool: 'Midjourney / Flux',
          sceneLabel: 'Scene 01',
          text: 'Vertical 9:16 commercial shot of hot espresso pouring slowly into a clear ribbed glass over clear ice on a dark walnut counter, warm amber side light, curling steam, shallow depth of field, 35mm film grain --ar 9:16',
          createdAt: now - 1000 * 60 * 160,
        },
        {
          id: 'pr_coffee_2',
          kind: 'video',
          tool: 'Veo / Kling',
          sceneLabel: 'Scene 01 Motion',
          text: 'Slow-motion 120fps camera push-in as dark espresso cascades over crystal ice cubes inside ribbed glass, steam drifting softly upward, warm tungsten café background bokeh, steady tripod framing',
          createdAt: now - 1000 * 60 * 120,
        },
      ],
      checklist: [
        { id: 'ck_c1', label: '9:16 framing & TikTok safe zone', done: true },
        { id: 'ck_c2', label: 'Subtitles timed to beat', done: true },
        { id: 'ck_c3', label: 'Cover frame selected', done: true },
        { id: 'ck_c4', label: 'Background music cleared', done: false },
      ],
      createdAt: now - 1000 * 60 * 240,
      updatedAt: now - 1000 * 60 * 35,
    },
    {
      id: 'seed_tablet_workflow',
      title: 'My Tablet AI Video Workflow',
      hook: 'ဖုန်းနဲ့ Tablet ပေါ်မှာပဲ AI Script → Video → Post တစ်စုတည်း စီမံနည်း',
      caption:
        'AI မှာ script ရေးလိုက်၊ ပုံထုတ်လိုက်၊ video ထုတ်လိုက်နဲ့ ဖိုင်တွေပျောက်တတ်လား? Tablet split-screen နဲ့ Simulation Post draft ထဲ ကြိုစုထားပြီး တင်ခါနီး တစ်ချက်ချင်း အမြန်ပြန်ယူသုံးတဲ့ workflow ကို မျှဝေပေးလိုက်ပါတယ်။',
      hashtags: '#contentcreator #tabletworkflow #videoediting #aitools #productivity',
      firstComment: 'Tablet editing setup အသေးစိတ်နဲ့ shortcut တွေကို နောက် video မှာ ထပ်ရှင်းပြပေးပါမယ်။',
      script:
        '[0:00 - 0:04] Show cluttered gallery vs clean PostDeck queue.\nVO: "AI video တစ်ပုဒ်ထုတ်တိုင်း script နဲ့ prompt တွေ လိုက်ရှာနေရလား?"\n\n[0:04 - 0:12] Show Tablet Split View + Overlay Shelf saving script/prompt.\nVO: "PostDeck Overlay Shelf လေးနဲ့ စာ၊ ပုံ၊ video အကုန် Simulation Post တစ်ခုတည်းထဲ သိမ်းထားလိုက်ပါ။"\n\n[0:12 - 0:20] Show Post preview across TikTok, Facebook, YouTube.\nVO: "တင်ခါနီးကျရင် POST mode ပြောင်းပြီး လက်တစ်ချက်နဲ့ ကူးတင်ရုံပါပဲ။"',
      voiceoverNotes: 'Bright, crisp tutorial pacing. Highlight Overlay Shelf toggle with zoom crop.',
      status: 'editing',
      aspectRatio: '9:16',
      activePreviewPlatform: 'youtube',
      platforms: {
        tiktok: { enabled: true, posted: false, postUrl: '' },
        facebook: { enabled: true, posted: false, postUrl: '' },
        youtube: { enabled: true, posted: false, postUrl: '', customTitle: 'Organize AI Video Scripts & Clips on a Tablet' },
      },
      media: [
        {
          id: 'seed_media_desk_1',
          kind: 'image',
          label: 'Cover · Tablet Setup',
          fileName: 'tablet_creator_desk.jpg',
          mimeType: 'image/jpeg',
          sizeBytes: 368000,
          staticUrl: DESK_ASSET,
          hasBlob: false,
          isCover: true,
          createdAt: now - 1000 * 60 * 320,
        },
      ],
      prompts: [
        {
          id: 'pr_desk_1',
          kind: 'image',
          tool: 'Midjourney / Flux',
          sceneLabel: 'B-Roll Cover',
          text: 'Vertical overhead shot of dark minimalist creator desk at twilight, matte tablet showing color-coded editing timeline next to compact mirrorless camera and warm desk lamp, dark slate stone surface, moody studio aesthetic',
          createdAt: now - 1000 * 60 * 300,
        },
      ],
      checklist: [
        { id: 'ck_d1', label: 'Screen recording blurred personal info', done: true },
        { id: 'ck_d2', label: 'YouTube Shorts title under 60 chars', done: true },
        { id: 'ck_d3', label: 'Export final 1080x1920 60fps MP4', done: false },
      ],
      createdAt: now - 1000 * 60 * 600,
      updatedAt: now - 1000 * 60 * 145,
    },
    {
      id: 'seed_tea_stall',
      title: 'Evening Tea Stall Stories — Ep.04',
      hook: 'ညနေခင်း မြို့ထဲက လက်ဖက်ရည်ဆိုင်လေးတွေရဲ့ အသံနဲ့ အလင်း',
      caption:
        'အလုပ်ပြန်ချိန်တိုင်း မီးသီးဝါလေးတွေအောက်က ရေနွေးအိုးအငွေ့တွေကို ငေးကြည့်ရတာ တကယ့်ကို စိတ်အေးစေတယ်။ ဒီနေ့တော့ documentary colour tone လေးနဲ့ မှတ်တမ်းတင်ထားတဲ့ ညနေခင်းတစ်ခုပါ။',
      hashtags: '#yangon #streetphotography #documentary #facebookreels #storytelling',
      firstComment: 'သင်အကြိုက်ဆုံး ညနေခင်း လက်ဖက်ရည်ဆိုင်လေးကို comment မှာ မျှဝေသွားပေးပါဦး။',
      script:
        '[0:00 - 0:04] Natural street ambience + boiling kettle steam.\nVO: "မြို့ကြီးတစ်မြို့ရဲ့ စိတ်အအေးဆုံးအချိန်က..."\n\n[0:04 - 0:14] Tungsten bulbs flickering at blue hour + pouring tea.\nVO: "မီးသီးဝါလေးတွေ လင်းလာပြီး ရေနွေးအိုးအငွေ့ တက်လာချိန်ပါပဲ။"',
      voiceoverNotes: 'Keep natural ambient tea-cup clink & street audio underneath warm slow narration.',
      status: 'generating',
      aspectRatio: '4:5',
      activePreviewPlatform: 'facebook',
      platforms: {
        tiktok: { enabled: true, posted: false, postUrl: '' },
        facebook: { enabled: true, posted: false, postUrl: '' },
        youtube: { enabled: false, posted: false, postUrl: '' },
      },
      media: [
        {
          id: 'seed_media_tea_1',
          kind: 'image',
          label: 'Frame 01 · Tea Stall',
          fileName: 'evening_tea_stall.jpg',
          mimeType: 'image/jpeg',
          sizeBytes: 448000,
          staticUrl: TEA_STALL_ASSET,
          hasBlob: false,
          isCover: true,
          createdAt: now - 1000 * 60 * 900,
        },
      ],
      prompts: [
        {
          id: 'pr_tea_1',
          kind: 'video',
          tool: 'Runway / Kling',
          sceneLabel: 'Atmospheric Loop',
          text: 'Subtle handheld documentary shot of an evening street tea stall under glowing warm tungsten bulbs, steam curling slowly from a brass kettle, twilight blue hour shadows in background, gentle organic motion, 35mm lens',
          createdAt: now - 1000 * 60 * 880,
        },
      ],
      checklist: [
        { id: 'ck_t1', label: 'Generate 2nd B-roll clip (pouring tea)', done: false },
        { id: 'ck_t2', label: 'Color match warm tungsten highlights', done: true },
        { id: 'ck_t3', label: 'Verify Facebook 4:5 crop', done: false },
      ],
      createdAt: now - 1000 * 60 * 1440,
      updatedAt: now - 1000 * 60 * 500,
    },
  ];
}
