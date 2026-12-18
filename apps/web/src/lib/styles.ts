import type { CSSProperties } from 'react';
import { cx } from './cx';

export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger' | 'danger-outline' | 'danger-solid';
export type ButtonSize = 'sm' | 'md';

/**
 * Button classes, shared by <Button> and by router <Link>s that should look like buttons.
 * Every variant moves the same way: it lifts 1px on hover and settles back, a little deeper, when pressed (styles.css:
 * btn-primary for the primary, which fills with a faded blue; btn-motion for the rest, each with its own colours), and
 * has a little depth that moves with it (btn-depth; btn-depth-hover for the quiet one).
 */
export function buttonStyles({
  variant = 'primary',
  size = 'md',
  block = false,
}: { variant?: ButtonVariant; size?: ButtonSize; block?: boolean } = {}) {
  return cx(
    'relative inline-flex shrink-0 select-none items-center justify-center gap-2 font-sans font-semibold whitespace-nowrap',
    // The primary's lift and press, for every other variant (the primary has its own, with its fill).
    variant !== 'primary' && 'btn-motion',
    // A little depth: a small shadow that grows on hover and flattens when pressed. The quiet button shows it only on
    // hover, so at rest it still reads as text.
    variant === 'quiet' ? 'btn-depth-hover' : 'btn-depth',
    'focus-visible:outline-2 focus-visible:outline-offset-2',
    'disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50',
    size === 'md' ? 'min-h-11 rounded-control px-4 text-sm' : 'min-h-9 rounded-control-sm px-3 text-sm',
    block && 'w-full',
    // White with a blue border; a faded blue fill and a 1px lift on hover.
    variant === 'primary' && 'btn-primary focus-visible:outline-primary',
    variant === 'secondary' &&
      'border border-line bg-surface text-ink hover:border-ink/30 hover:bg-ground active:not-disabled:border-ink/40 active:not-disabled:bg-line-soft focus-visible:outline-sky-deep',
    variant === 'quiet' &&
      'text-muted hover:bg-ink/5 hover:text-ink active:not-disabled:bg-ink/10 active:not-disabled:text-ink focus-visible:outline-sky-deep',
    variant === 'danger' &&
      'border border-danger-line bg-surface text-danger-deep hover:bg-danger-tint active:not-disabled:bg-danger-line/50 focus-visible:outline-danger-deep',
    // A small destructive action in a list (e.g. Remove access): red border and text, with the same light red fill on
    // hover as the danger button.
    variant === 'danger-outline' &&
      'border border-danger-mid bg-surface text-danger-deep hover:bg-danger-tint active:not-disabled:bg-danger-line/50 focus-visible:outline-danger-deep disabled:hover:bg-surface',
    // Final confirmation of a destructive action (inside ConfirmDialog only).
    variant === 'danger-solid' &&
      'bg-danger-deep text-white hover:bg-danger-deep/90 active:not-disabled:bg-danger-deep focus-visible:outline-danger-deep disabled:hover:bg-danger-deep',
  );
}

/**
 * A card's text link (See All, Full Calendar, Your Schedule), for Card's `link`: bold blue text whose underline draws
 * in on hover, with a trailing arrow that nudges forward (styles.css: link-underline-inner, link-arrow). Put the label
 * in CardLinkLabel. Also for the same kind of link at the foot of a list.
 */
export const cardLinkStyles =
  'link-arrow inline-flex items-center gap-1 whitespace-nowrap text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-deep';

/**
 * Shared look for text inputs, selects and the date, month and time pickers. Hovering eases in a blue edge, a faint
 * blue wash and a soft halo (a lighter version of the focus ring), so a field answers the pointer before it's clicked.
 */
export const controlStyles = cx(
  'min-h-11 w-full rounded-control border border-line bg-surface px-3.5 text-base text-ink sm:text-sm',
  'placeholder:text-muted/70 transition-[border-color,box-shadow,background-color] duration-200 ease-out',
  'hover:not-disabled:border-sky-mid/60 hover:not-disabled:bg-sky-tint/25 hover:not-disabled:ring-3 hover:not-disabled:ring-sky-tint/60',
  'focus-visible:border-sky-deep focus-visible:bg-surface focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-sky-tint',
  'disabled:cursor-not-allowed disabled:bg-ground disabled:text-muted',
  'aria-invalid:border-danger-deep aria-invalid:hover:not-disabled:border-danger-deep aria-invalid:hover:not-disabled:bg-surface',
  'aria-invalid:hover:not-disabled:ring-danger-tint/60 aria-invalid:focus-visible:ring-danger-tint',
);

/**
 * A choice shown as a card in a dialog (how bad the damage is, why the time off, which way an adjustment goes): picked,
 * it's outlined in blue on a light blue fill; otherwise it hovers like a form field.
 */
export const choiceCardStyles = (picked: boolean) =>
  cx(
    'rounded-inner border text-left transition-[border-color,box-shadow,background-color] duration-200 ease-out',
    picked
      ? 'border-primary bg-sky-tint/40 ring-1 ring-primary'
      : 'border-line bg-surface hover:not-disabled:border-sky-mid/60 hover:not-disabled:bg-sky-tint/25 hover:not-disabled:ring-3 hover:not-disabled:ring-sky-tint/60',
  );

export type PillTone = 'dark' | 'blue' | 'lavender' | 'sky' | 'amber' | 'rose' | 'neutral' | 'danger';

export interface PillLook {
  /** sm: the tight spots (a step's "Now", a room's "Before"). */
  size?: 'md' | 'sm';
  /** On the deep blue (a hero): frosted white, the tone in a light outline. */
  glass?: boolean;
  /** A plain label with no tone to show (a property's layout): a grey hairline and grey text. */
  plain?: boolean;
}

/**
 * Each tone on white and on the deep blue: the outline, the label, and the accent (an icon before the label, and the
 * ring a live pill sends out).
 */
const PILL_TONE: Record<
  PillTone,
  { ring: string; text: string; accent: string; glassRing: string; glassAccent: string }
> = {
  dark: {
    ring: 'ring-amber-light',
    text: 'text-white',
    accent: 'text-amber-light',
    glassRing: 'ring-amber-light',
    glassAccent: 'text-amber-light',
  },
  blue: {
    ring: 'ring-blue-mid',
    text: 'text-blue-deep',
    accent: 'text-blue-mid',
    glassRing: 'ring-blue-tint',
    glassAccent: 'text-blue-tint',
  },
  lavender: {
    ring: 'ring-lavender-mid',
    text: 'text-lavender-deep',
    accent: 'text-lavender-mid',
    glassRing: 'ring-lavender-tint',
    glassAccent: 'text-lavender-tint',
  },
  sky: {
    ring: 'ring-sky-mid',
    text: 'text-sky-deep',
    accent: 'text-sky-mid',
    glassRing: 'ring-sky-light',
    glassAccent: 'text-sky-light',
  },
  amber: {
    ring: 'ring-amber-mid',
    text: 'text-amber-deep',
    accent: 'text-amber-mid',
    glassRing: 'ring-amber-light',
    glassAccent: 'text-amber-light',
  },
  rose: {
    ring: 'ring-rose-mid',
    text: 'text-rose-deep',
    accent: 'text-rose-mid',
    glassRing: 'ring-rose-tint',
    glassAccent: 'text-rose-tint',
  },
  neutral: {
    ring: 'ring-muted/50',
    text: 'text-muted',
    accent: 'text-muted',
    glassRing: 'ring-white/55',
    glassAccent: 'text-white/70',
  },
  danger: {
    ring: 'ring-danger-mid',
    text: 'text-danger-deep',
    accent: 'text-danger-mid',
    glassRing: 'ring-danger-light',
    glassAccent: 'text-danger-light',
  },
};

/**
 * A pill: white, with the tone as its outline and the colour of its label (no dot), so a row of them still sorts by
 * colour at a glance. Dark (the urgent "Out" and a few top-level labels) is the one solid pill, outlined in gold;
 * glass is frosted, on the deep blue, with a light outline; plain is a grey hairline label with no tone.
 */
export const pillStyles = (tone: PillTone, { size = 'md', glass = false, plain = false }: PillLook = {}) =>
  cx(
    'inline-flex items-center rounded-full font-sans whitespace-nowrap ring-inset',
    size === 'md' ? 'gap-1.5 px-2.5 py-[3px] text-xs leading-4' : 'gap-1 px-2 py-px text-[11px] leading-4',
    plain ? 'font-medium ring-1' : 'font-semibold ring-[1.5px]',
    glass
      ? cx('bg-white/10 text-white', plain ? 'ring-white/20' : PILL_TONE[tone].glassRing)
      : plain
        ? 'bg-surface text-muted ring-line'
        : cx(tone === 'dark' ? 'bg-ink' : 'bg-surface', PILL_TONE[tone].text, PILL_TONE[tone].ring),
  );

/** The tone's accent: an icon before a pill's label, and the ring a live pill sends out (a light one on glass). */
export const pillAccentStyles = (tone: PillTone, glass = false) =>
  glass ? PILL_TONE[tone].glassAccent : PILL_TONE[tone].accent;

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
 * The glossy sheen over a stay bar or its swatch (the month calendar and its key): lighter at the top,
 * a touch darker at the bottom, so it reads as a soft raised pill. Goes on an absolutely placed span inside it.
 */
export const sheenStyles =
  'pointer-events-none absolute inset-0 bg-linear-to-b from-white/60 via-white/0 via-50% to-black/[0.07]';

/**
 * Today's date as a glossy blue bead (the cleaner's week board and month calendar): the primary blue lit from the
 * top, a darker rim and a soft blue shadow under it. Put a rounded sheenStyles span inside for the gloss.
 */
export const todayBeadStyles =
  'relative border border-[color-mix(in_srgb,var(--color-primary)_68%,black)] bg-linear-to-b from-[color-mix(in_srgb,var(--color-primary)_78%,white)] to-primary text-primary-ink shadow-[0_3px_8px_-2px_color-mix(in_srgb,var(--color-primary)_65%,transparent)]';

/**
 * A date's number inside its circle, centred by eye: proportional figures (a tabular 1 is padded on the left, which
 * pushes "12" off to the right) and the line trimmed to the digits' height, so they sit in the middle, not high.
 */
export const dayNumberStyles = 'relative [font-variant-numeric:proportional-nums] [text-box:trim-both_cap_alphabetic]';

/**
 * A chart bar drawn like the calendar's stay pills, in a figure's colour: a light tint of it, outlined a shade darker,
 * with a soft shadow in it. Give the bar a border and a sheenStyles span inside (the dashboard's month bars, the
 * owner's net revenue by month).
 */
export const tintedBarStyle = (color: string): CSSProperties => ({
  background: `color-mix(in srgb, ${color} 30%, var(--color-surface))`,
  borderColor: `color-mix(in srgb, ${color} 65%, transparent)`,
  boxShadow: `0 2px 6px -1px color-mix(in srgb, ${color} 40%, transparent)`,
});

/**
 * The nights strips' colours (the dashboard's Nights Booked card, the owner's Month at a Glance): booked nights blue,
 * open ones grey, nights that couldn't be sold paler still. Nights still to come mix the blue halfway to the grey.
 */
export const NIGHT_COLORS = {
  booked: '#5F8FCB',
  upcoming: 'color-mix(in srgb, #5F8FCB 50%, #E3E4E1)',
  open: '#E3E4E1',
  unavailable: '#F1F2EE',
} as const;
