import { cx } from './cx';

export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger' | 'danger-solid';
export type ButtonSize = 'sm' | 'md';

/**
 * Button classes, shared by <Button> and by router <Link>s that should look like buttons.
 * Motion is limited to color/border/shadow transitions on state change. The primary button is white with a blue
 * border and fills with a faded blue and lifts 1px on hover (styles.css: btn-primary).
 */
export function buttonStyles({
  variant = 'primary',
  size = 'md',
  block = false,
}: { variant?: ButtonVariant; size?: ButtonSize; block?: boolean } = {}) {
  return cx(
    'inline-flex shrink-0 select-none items-center justify-center gap-2 font-sans font-semibold whitespace-nowrap',
    variant !== 'primary' && 'transition-[background-color,border-color,color,box-shadow]',
    'focus-visible:outline-2 focus-visible:outline-offset-2',
    'disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50',
    size === 'md' ? 'min-h-11 rounded-control px-4 text-sm' : 'min-h-9 rounded-control-sm px-3 text-sm',
    block && 'w-full',
    // White with a blue border; a faded blue fill and a 1px lift on hover.
    variant === 'primary' && 'btn-primary focus-visible:outline-primary',
    variant === 'secondary' &&
      'border border-line bg-surface text-ink hover:border-ink/30 hover:bg-ground focus-visible:outline-sky-deep',
    variant === 'quiet' && 'text-muted hover:bg-ink/5 hover:text-ink focus-visible:outline-sky-deep',
    variant === 'danger' &&
      'border border-danger-line bg-surface text-danger-deep hover:bg-danger-tint focus-visible:outline-danger-deep',
    // Final confirmation of a destructive action (inside ConfirmDialog only).
    variant === 'danger-solid' &&
      'bg-danger-deep text-white hover:bg-danger-deep/90 focus-visible:outline-danger-deep disabled:hover:bg-danger-deep',
  );
}

/** Shared look for text inputs and selects. */
export const controlStyles = cx(
  'min-h-11 w-full rounded-control border border-line bg-surface px-3.5 text-base text-ink sm:text-sm',
  'placeholder:text-muted/70 transition-[border-color,box-shadow]',
  'hover:border-ink/25 focus-visible:border-sky-deep focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-sky-tint',
  'disabled:cursor-not-allowed disabled:bg-ground disabled:text-muted',
  'aria-invalid:border-danger-deep aria-invalid:focus-visible:ring-danger-tint',
);

export type PillTone = 'dark' | 'blue' | 'lavender' | 'sky' | 'amber' | 'rose' | 'neutral' | 'danger';

export interface PillLook {
  /** sm: the tight spots (a step's "Now", a room's "Before"). */
  size?: 'md' | 'sm';
  /** On the deep blue (a hero): frosted white, the tone only in the dot. */
  glass?: boolean;
  /** No dot: the tone is the pill's outline and the colour of its label (a damage report's status and severity). */
  outline?: boolean;
}

/** An outlined pill's ring and label, per tone. */
const PILL_OUTLINE: Record<PillTone, string> = {
  dark: 'text-ink ring-ink',
  blue: 'text-blue-deep ring-blue-mid',
  lavender: 'text-lavender-deep ring-lavender-mid',
  sky: 'text-sky-deep ring-sky-mid',
  amber: 'text-amber-deep ring-amber-mid',
  rose: 'text-rose-deep ring-rose-mid',
  neutral: 'text-muted ring-muted/50',
  danger: 'text-danger-deep ring-danger-mid',
};

/** Each tone's accent, on white and on the deep blue: the dot, and the icon in its place. */
const PILL_ACCENT: Record<PillTone, { dot: string; icon: string; glassDot: string; glassIcon: string }> = {
  dark: { dot: 'bg-amber-light', icon: 'text-amber-light', glassDot: 'bg-amber-light', glassIcon: 'text-amber-light' },
  blue: { dot: 'bg-blue-mid', icon: 'text-blue-mid', glassDot: 'bg-blue-tint', glassIcon: 'text-blue-tint' },
  lavender: {
    dot: 'bg-lavender-mid',
    icon: 'text-lavender-mid',
    glassDot: 'bg-lavender-tint',
    glassIcon: 'text-lavender-tint',
  },
  sky: { dot: 'bg-sky-mid', icon: 'text-sky-mid', glassDot: 'bg-sky-light', glassIcon: 'text-sky-light' },
  amber: { dot: 'bg-amber-mid', icon: 'text-amber-mid', glassDot: 'bg-amber-light', glassIcon: 'text-amber-light' },
  rose: { dot: 'bg-rose-mid', icon: 'text-rose-mid', glassDot: 'bg-rose-tint', glassIcon: 'text-rose-tint' },
  neutral: { dot: 'bg-muted/40', icon: 'text-muted', glassDot: 'bg-white/55', glassIcon: 'text-white/70' },
  danger: {
    dot: 'bg-danger-mid',
    icon: 'text-danger-mid',
    glassDot: 'bg-danger-light',
    glassIcon: 'text-danger-light',
  },
};

/**
 * A pill: quiet by design. White, a grey hairline and ink text, with the tone carried only by the dot (or icon) before
 * the label, so a row of them reads calm and the colour still sorts them at a glance. Danger keeps its text red;
 * dark (the urgent "Out" and a few top-level labels) is the one solid pill; glass is frosted, on the deep blue.
 */
export const pillStyles = (tone: PillTone, { size = 'md', glass = false, outline = false }: PillLook = {}) =>
  cx(
    'inline-flex items-center rounded-full font-sans whitespace-nowrap ring-inset',
    outline ? 'font-semibold ring-[1.5px]' : 'font-medium ring-1',
    size === 'md' ? 'gap-1.5 py-[3px] text-xs leading-4' : 'gap-1 py-px text-[11px] leading-4',
    // With no dot, the label sits evenly between the ends.
    outline ? (size === 'md' ? 'px-2.5' : 'px-2') : size === 'md' ? 'pr-2.5 pl-2' : 'pr-2 pl-1.5',
    glass
      ? 'bg-white/10 text-white ring-white/20'
      : outline
        ? cx('bg-surface', PILL_OUTLINE[tone])
        : tone === 'dark'
          ? 'bg-ink text-white ring-ink'
          : cx(
              'bg-surface shadow-[0_1px_1px_rgb(16_20_18/0.04)]',
              tone === 'danger'
                ? 'text-danger-deep ring-danger-line'
                : tone === 'neutral'
                  ? 'text-muted ring-line'
                  : 'text-ink ring-line',
            ),
  );

/** The dot before a pill's label: the tone's colour (a light one, on glass or dark). */
export const pillDotStyles = (tone: PillTone, glass = false) =>
  cx('size-1.5 shrink-0 rounded-full', glass ? PILL_ACCENT[tone].glassDot : PILL_ACCENT[tone].dot);

/** An icon in place of the dot takes the same colour. */
export const pillIconStyles = (tone: PillTone, glass = false) =>
  glass ? PILL_ACCENT[tone].glassIcon : PILL_ACCENT[tone].icon;

/**
 * Shared look for every dropdown surface (selects, profile menu, property switcher, notifications): rounded
 * panel, soft shadow, enter/exit animation. Motion is disabled under prefers-reduced-motion (styles.css).
 */
/**
 * Content showing the previous month while the next one loads: dimmed (no skeleton, no jump), back to full strength
 * when the new figures arrive. Pair with aria-busy.
 */
export const updatingStyles = (updating: boolean) =>
  cx('transition-opacity duration-200', updating && 'pointer-events-none opacity-55');

/**
 * A page while it switches to another property: the current figures stay, softly dimmed, and the next ones fade in
 * (a gentler, slower change than `updatingStyles`, since the whole page changes).
 */
export const switchingStyles = (switching: boolean) =>
  cx('transition-opacity duration-300 ease-out motion-reduce:transition-none', switching && 'opacity-60');

export const menuSurfaceStyles = cx(
  'z-50 overflow-hidden rounded-inner border border-line bg-surface p-1.5',
  'shadow-[0_16px_40px_-16px_rgba(26,29,33,0.28)]',
  'data-[state=open]:animate-pop-in data-[state=closed]:animate-pop-out',
);

/** One row in a dropdown: rounded, with a faint sky tint that fades in on hover or keyboard highlight. */
export const menuItemStyles = cx(
  'relative flex min-h-10 w-full items-center gap-2.5 rounded-control-sm px-3 text-left text-sm text-ink outline-none select-none',
  'transition-[background-color,color] duration-150 ease-out',
  'hover:bg-sky-tint/60 hover:text-sky-deep focus-visible:bg-sky-tint/60 focus-visible:text-sky-deep',
  'data-[highlighted]:bg-sky-tint/60 data-[highlighted]:text-sky-deep',
  'data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
);

/**
 * The glossy sheen over a stay bar or its swatch (the month calendar, Next 7 days and their keys): lighter at the top,
 * a touch darker at the bottom, so it reads as a soft raised pill. Goes on an absolutely placed span inside it.
 */
export const sheenStyles =
  'pointer-events-none absolute inset-0 bg-linear-to-b from-white/60 via-white/0 via-50% to-black/[0.07]';
