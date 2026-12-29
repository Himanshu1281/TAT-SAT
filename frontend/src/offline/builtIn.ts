import { SHORE, FOCUS, GRATITUDE, REST, THIRD_EYE, GURUJI_IMAGE } from './media';

// The same list as on the server, so that a session practised offline is counted correctly.
// It is only used until the phone has loaded the server's own list once.
const MEDITATIONS = [
  { id: 'e73fd135-f29d-4f21-9ba1-cedde10a52a0', title: 'Inner Peace Meditation', duration_minutes: 10, category: 'sleep', cover: SHORE, bell_default: 300 },
  { id: '7bd68f05-9199-496e-9c0e-db88b199d1a7', title: 'Body Scan', duration_minutes: 15, category: 'sleep', cover: FOCUS, bell_default: 900 },
  { id: 'a3ada4f6-15d8-4ca4-8cd2-472fecd8e5fd', title: 'Gratitude Meditation', duration_minutes: 8, category: 'focus', cover: GRATITUDE, bell_default: 0 },
  { id: 'f56af740-902e-4fd6-a9bc-420f4d7275d0', title: 'Shanti Breath', duration_minutes: 12, category: 'peace', cover: REST, bell_default: 300 },
  { id: 'b838fdac-650d-4e16-8204-8cd7540f2961', title: 'Morning Awakening', duration_minutes: 10, category: 'focus', cover: GURUJI_IMAGE, bell_default: 300 },
  { id: '71fe169d-7e3f-45e0-bd6b-26a1f1162edc', title: 'Third Eye Focus', duration_minutes: 20, category: 'focus', cover: THIRD_EYE, bell_default: 900 },
];

const FILES = 'https://customer-assets-39nsmqrw.emergentagent.net/job_mantra-connect-3/artifacts';
const MUSIC = [
  { id: 'd78bf5ff-c4ec-4bd4-864d-7e918b553f82', title: 'Call From Within', url: `${FILES}/gq6t50ik_call%20from%20within.mp3` },
  { id: 'cccf141d-340f-48b0-bbbe-c23084d0aaea', title: 'By The Waves', url: `${FILES}/9dxrbva1_By%20The%20Waves.mp3`, cover: SHORE },
  { id: 'ecb524b4-9684-41d6-a8c3-f2a10d912268', title: 'By The Waterfall', url: `${FILES}/c97asdsy_By%20The%20Waterfall.mp3`, cover: FOCUS },
  { id: '027fd10f-714b-4299-944d-818e873dd95e', title: 'Birds in Nature', url: `${FILES}/d8fs5rkn_Birds%20in%20Nature.mp3`, cover: GRATITUDE },
];

export function builtIn(path: string): any {
  if (path === '/meditations') return MEDITATIONS;
  if (path === '/music') return MUSIC;
  return null;
}
