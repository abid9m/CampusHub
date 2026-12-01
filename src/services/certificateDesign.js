const layouts = ['classic', 'geometric', 'minimal'];

function hslToHex(hue, saturation, lightness) {
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const hueSection = hue / 60;
  const secondary = chroma * (1 - Math.abs((hueSection % 2) - 1));
  const offset = lightness - chroma / 2;
  const rgb = hueSection < 1 ? [chroma, secondary, 0]
    : hueSection < 2 ? [secondary, chroma, 0]
      : hueSection < 3 ? [0, chroma, secondary]
        : hueSection < 4 ? [0, secondary, chroma]
          : hueSection < 5 ? [secondary, 0, chroma]
            : [chroma, 0, secondary];
  return `#${rgb.map((value) => Math.round((value + offset) * 255).toString(16).padStart(2, '0')).join('')}`;
}

function getCertificateDesign(clubId, eventId) {
  const normalizedClubId = Math.max(1, Math.trunc(Number(clubId) || 1));
  const normalizedEventId = Math.max(1, Math.trunc(Number(eventId) || 1));
  const hue = (normalizedClubId * 137.508) % 360;
  return {
    primary: hslToHex(hue, 0.62, 0.3),
    accent: hslToHex((hue + 48) % 360, 0.7, 0.48),
    background: hslToHex(hue, 0.45, 0.975),
    layout: layouts[(normalizedEventId - 1) % layouts.length],
  };
}

module.exports = { getCertificateDesign };
