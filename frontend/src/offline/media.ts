import { Asset } from 'expo-asset';

export const SHORE = 'https://images.pexels.com/photos/13849283/pexels-photo-13849283.jpeg';
export const GRATITUDE = 'https://images.pexels.com/photos/10205915/pexels-photo-10205915.jpeg';
export const THIRD_EYE = 'https://images.pexels.com/photos/10255271/pexels-photo-10255271.jpeg';
export const FOCUS = 'https://images.unsplash.com/photo-1544592218-b546f7b9ddb4';
export const REST = 'https://images.unsplash.com/photo-1608900203293-ebc770fac3f9';
export const GURUJI_IMAGE = 'https://customer-assets.emergentagent.com/job_mantra-connect-3/artifacts/y2tp1enp_GurujiSundar.jpeg';

// The server names its photos and sounds by web address. These ones ship inside the app.
const PHOTOS: Record<string, number> = {
  [SHORE]: require('../../assets/photos/shore.jpg'),
  [GRATITUDE]: require('../../assets/photos/gratitude.jpg'),
  [THIRD_EYE]: require('../../assets/photos/third_eye.jpg'),
  [FOCUS]: require('../../assets/photos/focus.jpg'),
  [REST]: require('../../assets/photos/rest.jpg'),
  [GURUJI_IMAGE]: require('../../assets/photos/guruji.jpg'),
};
const SOUNDS: Record<string, number> = {
  'gq6t50ik_call%20from%20within.mp3': require('../../assets/sounds/call_from_within.mp3'),
  '9dxrbva1_By%20The%20Waves.mp3': require('../../assets/sounds/waves.mp3'),
  'c97asdsy_By%20The%20Waterfall.mp3': require('../../assets/sounds/waterfall.mp3'),
  'd8fs5rkn_Birds%20in%20Nature.mp3': require('../../assets/sounds/birds.mp3'),
};

/** Source for an Image: the copy in the app if there is one, otherwise the web address. */
export function photo(url?: string | null) {
  if (!url) return undefined;
  return PHOTOS[url.split('?')[0]] ?? { uri: url };
}

/** Address the player can open: a file on the phone for the app's own sounds. */
export async function soundUri(url: string): Promise<string> {
  const own = SOUNDS[url.split('/').pop() || ''];
  if (!own) return url;
  const asset = Asset.fromModule(own);
  await asset.downloadAsync(); // copies it out of the app; needs no internet
  return asset.localUri || asset.uri;
}
