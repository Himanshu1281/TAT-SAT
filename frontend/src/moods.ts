import { tints } from './theme';

export const MOODS = [
  { key: 'happy', label: 'Happy', emoji: '😊', tint: tints.brandBorder, color: '#FFBA3D' },
  { key: 'calm', label: 'Calm', emoji: '😌', tint: tints.green, color: '#00BB84' },
  { key: 'grateful', label: 'Grateful', emoji: '🙏', tint: tints.violet, color: '#7861FF' },
  { key: 'reflective', label: 'Reflective', emoji: '🪔', tint: tints.rose, color: '#F79009' },
  { key: 'blessed', label: 'Blessed', emoji: '✨', tint: tints.grey, color: '#98A2B3' },
];

export const moodFor = (key?: string | null) => MOODS.find((m) => m.key === key);
