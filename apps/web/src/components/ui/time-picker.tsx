import { useState, type KeyboardEvent, type ReactNode } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { ChevronDown } from 'lucide-react';
import { cx } from '../../lib/cx';
import { useFieldContext } from '../../lib/field-context';
import { controlStyles, menuSurfaceStyles } from '../../lib/styles';
import { clockLabel, clockParts, clockValue, minuteChoices, type ClockParts } from '../../lib/times';
import type { ToyIconName } from '../../lib/toy-icons';
import { Button } from './button';
import { ToyIcon } from './toy-icon';

const HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

/**
 * Time field with our own panel (native time pickers can't be styled and look different in every browser). The button
 * shows the 3D clock and the time ("4:00 PM"); the panel shows it large beside an AM/PM switch, the hours as a grid and
 * the quarter hours (plus the current minute, if it's another). Each pick changes the value straight away; Done (or
 * Escape, or a click outside) closes it. Hours, minutes and AM/PM are radio groups: arrow keys move and pick. Inside a
 * <Field> it picks up the label, description and error wiring.
 */
export function TimePicker({
  value,
  onChange,
  title,
  icon = 'details/check-in-out',
  disabled,
  'aria-label': ariaLabel,
}: {
  /** "HH:MM", 24-hour. */
  value: string;
  onChange: (value: string) => void;
  /** Shown above the time in the panel, e.g. "Check-In". */
  title?: string;
  icon?: ToyIconName;
  disabled?: boolean;
  'aria-label'?: string;
}) {
  const field = useFieldContext();
  const [open, setOpen] = useState(false);
  const parts = clockParts(value);
  const set = (change: Partial<ClockParts>) => onChange(clockValue({ ...parts, ...change }));
  const [time, meridiem] = clockLabel(value).split(' ') as [string, string];

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        id={field?.id}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-describedby={field?.describedBy}
        aria-invalid={field?.invalid || undefined}
        aria-haspopup="dialog"
        className={cx(
          controlStyles,
          'group flex items-center gap-2.5 pl-2.5 text-left data-[state=open]:border-blue-deep data-[state=open]:ring-3 data-[state=open]:ring-blue-tint',
        )}
      >
        <ToyIcon name={icon} size={26} tile={false} className="shrink-0 mix-blend-multiply" />
        <span className="figure min-w-0 flex-1 truncate">{clockLabel(value)}</span>
        <ChevronDown
          aria-hidden
          className="size-4 shrink-0 text-muted transition-transform duration-200 group-data-[state=open]:rotate-180"
        />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={8}
          collisionPadding={16}
          aria-label={title ? `${title} time` : 'Choose a time'}
          className={cx(menuSurfaceStyles, 'w-[18.5rem] p-0 focus:outline-none')}
        >
          <div className="flex items-center gap-3 border-b border-line-soft bg-gradient-to-b from-sky-tint/55 to-transparent px-4 pt-4 pb-3.5">
            <ToyIcon name={icon} size={30} motion="none" />
            <div className="min-w-0 flex-1">
              {title && <p className="text-xs font-semibold tracking-wide text-muted uppercase">{title}</p>}
              <p aria-live="polite" className="figure text-[1.75rem] leading-tight font-semibold text-ink">
                {time}
                <span className="sr-only"> {meridiem}</span>
              </p>
            </div>
            <RadioGroup label="AM or PM" className="flex rounded-full bg-line-soft p-0.5">
              {[false, true].map((pm) => (
                <Choice
                  key={String(pm)}
                  checked={parts.pm === pm}
                  onPick={() => set({ pm })}
                  className="h-8 rounded-full px-3 text-xs font-bold"
                  checkedClassName="bg-surface text-ink shadow-[0_1px_3px_rgba(26,29,33,0.18)]"
                  uncheckedClassName="text-muted hover:text-ink"
                >
                  {pm ? 'PM' : 'AM'}
                </Choice>
              ))}
            </RadioGroup>
          </div>

          <div className="flex flex-col gap-3 px-3.5 py-3.5">
            <section>
              <p className="mb-1.5 pl-0.5 text-xs font-semibold tracking-wide text-muted uppercase">Hour</p>
              <RadioGroup label="Hour" className="grid grid-cols-4 gap-1.5">
                {HOURS.map((hour) => (
                  <Choice
                    key={hour}
                    checked={parts.hour === hour}
                    onPick={() => set({ hour })}
                    className="figure h-10 rounded-control-sm text-sm font-semibold"
                  >
                    {hour}
                  </Choice>
                ))}
              </RadioGroup>
            </section>
            <section>
              <p className="mb-1.5 pl-0.5 text-xs font-semibold tracking-wide text-muted uppercase">Minute</p>
              <RadioGroup label="Minute" className="flex gap-1.5">
                {minuteChoices(parts.minute).map((minute) => (
                  <Choice
                    key={minute}
                    checked={parts.minute === minute}
                    onPick={() => set({ minute })}
                    className="figure h-10 flex-1 rounded-control-sm text-sm font-semibold"
                  >
                    :{String(minute).padStart(2, '0')}
                  </Choice>
                ))}
              </RadioGroup>
            </section>
          </div>

          <div className="flex justify-end border-t border-line-soft px-3.5 py-2.5">
            <Button size="sm" onClick={() => setOpen(false)}>
              Done
            </Button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** A row or grid of <Choice>s: one tab stop, arrow keys move to (and pick) the previous or next choice. */
function RadioGroup({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    const radios = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role=radio]')];
    const at = radios.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0) return;
    e.preventDefault();
    const next = radios[(at + step + radios.length) % radios.length]!;
    next.focus();
    next.click();
  };
  return (
    <div role="radiogroup" aria-label={label} onKeyDown={onKeyDown} className={className}>
      {children}
    </div>
  );
}

function Choice({
  checked,
  onPick,
  className,
  checkedClassName = 'bg-primary text-white shadow-[0_4px_12px_-4px_rgba(13,58,92,0.55)] hover:bg-primary-hover',
  uncheckedClassName = 'bg-line-soft/60 text-ink hover:bg-sky-tint',
  children,
}: {
  checked: boolean;
  onPick: () => void;
  className?: string;
  checkedClassName?: string;
  uncheckedClassName?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      tabIndex={checked ? 0 : -1}
      onClick={onPick}
      className={cx(
        'grid place-items-center transition-colors duration-100 outline-none focus-visible:ring-2 focus-visible:ring-sky-deep',
        className,
        checked ? checkedClassName : uncheckedClassName,
      )}
    >
      {children}
    </button>
  );
}
