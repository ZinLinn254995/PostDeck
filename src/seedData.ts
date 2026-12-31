import { AppSettings, Project } from './types';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  lang: 'my',
  bubbleSide: 'right',
  bubbleYPercent: 40,
};

export function createSampleProjects(): Project[] {
  const now = Date.now();
  return [
    {
      id: 'proj_sample_1',
      name: 'Morning Coffee Video',
      createdAt: now - 3600_000 * 6,
      updatedAt: now - 120_000,
      items: [
        {
          id: 'item_text_1',
          kind: 'text',
          text: 'မနက်ခင်း ကော်ဖီတစ်ခွက်နဲ့ စိတ်အေးချမ်းစွာ စတင်လိုက်ပါ။ ဒီနေ့ မျှဝေပေးမယ့် အကြောင်းအရာလေးကတော့...',
          createdAt: now - 3600_000 * 5,
          updatedAt: now - 3600_000 * 5,
        },
        {
          id: 'item_img_1',
          kind: 'image',
          label: 'Coffee Shot 1',
          fileName: 'coffee-shot-1.jpg',
          mimeType: 'image/jpeg',
          sizeBytes: 184320,
          staticUrl: '/src/assets/images/reel_coffee_cinematic_1798709940658.jpg',
          createdAt: now - 3600_000 * 4,
          updatedAt: now - 3600_000 * 4,
        },
        {
          id: 'item_text_2',
          kind: 'text',
          text: 'Warm sunlight through window, steam rising from ceramic cup, slow camera push-in, calm morning mood, 9:16 vertical',
          createdAt: now - 3600_000 * 3,
          updatedAt: now - 3600_000 * 3,
        },
      ],
    },
    {
      id: 'proj_sample_2',
      name: 'Desk Setup Notes',
      createdAt: now - 3600_000 * 24,
      updatedAt: now - 3600_000 * 2,
      items: [
        {
          id: 'item_img_2',
          kind: 'image',
          label: 'Minimal Desk',
          fileName: 'desk-minimal.jpg',
          mimeType: 'image/jpeg',
          sizeBytes: 152400,
          staticUrl: '/src/assets/images/reel_desk_minimal_1798709941086.jpg',
          createdAt: now - 3600_000 * 20,
          updatedAt: now - 3600_000 * 20,
        },
        {
          id: 'item_text_3',
          kind: 'text',
          text: 'Minimal clean workspace setup — soft daylight, tidy cables, wooden surface.',
          createdAt: now - 3600_000 * 18,
          updatedAt: now - 3600_000 * 18,
        },
      ],
    },
  ];
}

export function createEmptyProject(name: string): Project {
  const now = Date.now();
  return {
    id: `proj_${now}_${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim() || 'Untitled Project',
    items: [],
    createdAt: now,
    updatedAt: now,
  };
}
