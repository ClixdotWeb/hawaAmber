// Banner limits and image sizes — shared by the admin (hints, checks) and the API (limit). No server imports here.
// Sizes match how the storefront shows them (styles/globals.css):
//   hero desktop: full width at 3 : 1 · hero mobile (≤760px wide): 16 : 9 · promo card: 1 : 1
export const MAX_HERO_BANNERS = 3;

export const BANNER_IMAGE_SPECS = {
  heroDesktop: { w: 1920, h: 640, minW: 1440, ratio: '3:1', label: 'Desktop image', note: 'Wide 3:1, shown on computers and tablets. Keep products and text away from the far left and right edges.' },
  heroMobile: { w: 1280, h: 720, minW: 960, ratio: '16:9', label: 'Mobile image', note: '16:9, shown on phones. Without one, the desktop image is cropped to fit.' },
  promo: { w: 1200, h: 1200, minW: 800, label: 'Image', note: 'Square, shown beside the promo text on desktop.' },
};

/** Warning text when an uploaded image is too small or the wrong shape for its slot, else ''. */
export function sizeWarning(spec, width, height) {
  if (!spec || !width || !height) return '';
  const want = spec.w / spec.h;
  const got = width / height;
  const problems = [];
  if (width < spec.minW) problems.push('too small, so it may look blurry');
  if (Math.abs(got - want) / want > 0.15) problems.push('a different shape, so parts will be cropped');
  return problems.length ? `This image is ${width} × ${height} px: ${problems.join(', and ')}. Recommended: ${spec.w} × ${spec.h} px.` : '';
}
