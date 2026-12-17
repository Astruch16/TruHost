import logoUrl from '@truhost/brand/logo/truhost-logo-night.svg?url';

/**
 * The TruHost logo for dark backgrounds (packages/brand/src/logo/truhost-logo-night.svg: "TruHost" in white and light
 * blue with a soft extruded edge, the U curving round a small bird), as on the sidebar. The bird makes it tall for its
 * width, so it shows at 80px, about 189px wide, which fits the sidebar's 200px. The image's alt carries the name.
 */
export function Logo() {
  return (
    <img
      src={logoUrl}
      alt="TruHost"
      width={189}
      height={80}
      draggable={false}
      className="block h-20 w-auto select-none"
    />
  );
}
