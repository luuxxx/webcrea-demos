// What an instrument really shows of a target, from its aperture and magnification.
// Angles: arcmin for targets, arcsec for detail, degrees for fields.

// span: width of the image file on the sky. frame: degrees shown in the circle, null = the whole field.
// eye: finest detail the eye separates in the eyepiece (arcmin), much coarser in the dark.
export const TARGETS = {
  moon: {
    name: 'The Moon', size: 31, span: 31 * 1.06, frame: null, eye: 2,
    note: 'Each circle is the whole field you would see, with the eyepiece that fits the Moon best.',
    sees: v => v.aperture < 60 ? 'The dark plains and the largest craters'
      : v.aperture < 100 ? 'Craters and mountain ranges'
      : v.aperture < 180 ? 'Smaller craters and long valleys'
      : 'Fine cracks and stepped crater walls',
  },
  saturn: {
    name: 'Saturn', size: 42 / 60, span: 42 / 60 * 1.06, frame: 5, eye: 2,
    note: 'Each circle enlarges the centre of the view. In the real eyepiece Saturn looks smaller, with the same detail. The tilt of its rings changes every year.',
    sees: v => v.power < 25 ? 'A tiny oval, too small to make out the rings'
      : v.aperture < 100 || v.power < 100 ? 'The rings, small but clear'
      : v.aperture < 180 ? 'The rings, with a hint of the dark gap'
      : 'The rings, their dark gap and a cloud band',
  },
  jupiter: {
    name: 'Jupiter', size: 44 / 60, span: 44 / 60 * 1.06, frame: 5, eye: 2,
    note: 'Each circle enlarges the centre of the view. In the real eyepiece Jupiter looks smaller, with the same detail. Its moons are left out.',
    sees: v => v.power < 40 ? 'A tiny bright disc, no cloud bands'
      : v.aperture < 100 ? 'Two dark cloud bands'
      : v.aperture < 180 ? 'Several bands, and the Red Spot on a steady night'
      : 'Uneven edges on the bands, and the Red Spot',
  },
  andromeda: {
    // Photo scale: M32 sits 24.3 arcmin from the core. The faint outer glow around the photo is drawn.
    name: 'Andromeda', size: 180, span: 180, frame: null, eye: 20, faint: true,
    note: 'Each circle is the whole field you would see under a dark sky. Long-exposure photos show spiral arms, but the eye sees only a soft grey glow.',
    sees: v => v.field > 3 ? 'The whole galaxy, as a long soft glow'
      : v.light < .7 ? 'Only the bright centre, and faint'
      : v.aperture < 180 ? 'The bright centre and some of the glow around it'
      : 'A brighter centre, but too close to fit the galaxy',
  },
};

const SEEING = 1; // arcsec of air blur on a steady night

export function view(instrument, target) {
  const { aperture, focal, eyepieces, fixedPower, apparentField = 52 } = instrument;
  // Past twice the aperture in mm, more power only makes a bigger blur.
  const powers = fixedPower ? [fixedPower]
    : eyepieces.map(mm => focal / mm).filter(p => p <= 2 * aperture).sort((a, b) => a - b);
  // Strongest eyepiece that still fits the target, else the widest one.
  const power = powers.findLast(p => target.size / 60 * p <= apparentField) ?? powers[0];
  const frame = target.frame ?? apparentField;

  const detail = Math.hypot(138 / aperture, SEEING) * power / 3600; // Rayleigh limit plus air, as seen (deg)
  const softness = Math.hypot(detail, target.eye / 60);
  const field = apparentField / power;
  // Faint glows dim with the exit pupil; the Moon and planets stay bright.
  const light = target.faint ? Math.min(1, aperture / power / 5) : 1;
  return {
    aperture, power, field, light,
    size: target.span / 60 * power / frame * 100, // image width, % of the circle
    blur: softness / frame * 100 / 2.355,         // gaussian sigma, % of the circle
    // To rank views: how much of a faint glow fits, and how bright; else how many details fit across the target.
    score: target.faint ? Math.min(1, field * 60 / target.size) * light : target.size / 60 * power / softness,
  };
}
