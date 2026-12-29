import { FOCUS, REST, SHORE } from '@/src/offline/media';

/** The three screens a new visitor sees before signing in. `position` keeps the subject in view when cropped. */
export const SLIDES = [
  {
    key: 'calm',
    image: SHORE,
    position: { left: '82%', top: '50%' } as const,
    title: 'Calm your mind',
    body: 'A few quiet minutes a day can ease stress and help you meet each day with a steady heart.',
  },
  {
    key: 'focus',
    image: FOCUS,
    position: { left: '62%', top: '50%' } as const,
    title: 'Sharpen your focus',
    body: 'Coming back to the breath, again and again, trains you to stay with what truly matters.',
  },
  {
    key: 'rest',
    image: REST,
    position: { left: '50%', top: '50%' } as const,
    title: 'Rest and look within',
    body: 'Letting go of the day helps you settle into sleep, and brings you closer to your true self.',
  },
];
