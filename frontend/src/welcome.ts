const pexels = (id: number) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=1080`;

/** The three screens a new visitor sees before signing in. `position` keeps the subject in view when cropped. */
export const SLIDES = [
  {
    key: 'calm',
    image: pexels(13849283),
    position: { left: '82%', top: '50%' } as const,
    title: 'Calm your mind',
    body: 'A few quiet minutes a day can ease stress and help you meet each day with a steady heart.',
  },
  {
    key: 'focus',
    image: 'https://images.unsplash.com/photo-1544592218-b546f7b9ddb4?auto=format&w=1080&q=80',
    position: { left: '62%', top: '50%' } as const,
    title: 'Sharpen your focus',
    body: 'Coming back to the breath, again and again, trains you to stay with what truly matters.',
  },
  {
    key: 'rest',
    image: 'https://images.unsplash.com/photo-1608900203293-ebc770fac3f9?auto=format&w=1080&q=80',
    position: { left: '50%', top: '50%' } as const,
    title: 'Rest and look within',
    body: 'Letting go of the day helps you settle into sleep, and brings you closer to your true self.',
  },
];
