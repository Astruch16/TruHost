import logoUrl from '../../assets/brand/truhost-logo-night.svg?url';

/**
 * The TruHost logo for dark backgrounds (assets/brand/truhost-logo-night.svg: the house mark and "TruHost", white and
 * light blue, with a soft extruded edge) over the "Vacation rental management" line, as on the sidebar. The image's
 * alt carries the name.
 */
export function Logo() {
  return (
    <div className="leading-none">
      <img src={logoUrl} alt="TruHost" width={183} height={44} draggable={false} className="h-11 w-auto select-none" />
      <p className="mt-2 text-[0.6rem] leading-[1.35] font-semibold tracking-[0.16em] text-sidebar-muted/85 uppercase">
        Vacation rental management
      </p>
    </div>
  );
}
