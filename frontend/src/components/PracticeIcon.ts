import createIconSet from '@expo/vector-icons/createIconSet';

/**
 * The four Material Community icons the app uses. The full font has over 7,000 icons and
 * adds 1.3 MB, so assets/fonts/practice-icons.ttf holds only these.
 */
const GLYPHS = {
  meditation: 0xf117b,
  'hand-front-left-outline': 0xf182e,
  'weather-night': 0xf0594,
  'comment-question-outline': 0xf0186,
};

export type PracticeIconName = keyof typeof GLYPHS;

export const PracticeIcon = createIconSet(GLYPHS, 'practice-icons', require('../../assets/fonts/practice-icons.ttf'));
