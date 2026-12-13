import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Field } from './field';
import { TimePicker } from './time-picker';

function Controlled({ initial, onChange }: { initial: string; onChange?: (v: string) => void }) {
  const [value, setValue] = useState(initial);
  return (
    <Field label="Check-In">
      <TimePicker
        title="Check-In"
        value={value}
        onChange={(v) => {
          setValue(v);
          onChange?.(v);
        }}
      />
    </Field>
  );
}

describe('TimePicker', () => {
  it('shows the time with the 3D clock and is labelled by its field', () => {
    render(<Controlled initial="16:00" />);
    const button = screen.getByRole('button', { name: /Check-In/ });
    expect(button).toHaveTextContent('4:00 PM');
    expect(button.querySelector('[data-toy-icon="details/check-in-out"]')).not.toBeNull();
  });

  it('picks the hour, minute and AM/PM, then closes on Done', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<Controlled initial="16:00" onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: /Check-In/ }));
    const panel = screen.getByRole('dialog', { name: 'Check-In time' });
    expect(within(panel).getByRole('radio', { name: '4' })).toHaveAttribute('aria-checked', 'true');
    expect(within(panel).getByRole('radio', { name: 'PM' })).toHaveAttribute('aria-checked', 'true');

    await user.click(within(panel).getByRole('radio', { name: '3' }));
    expect(onChange).toHaveBeenLastCalledWith('15:00');
    await user.click(within(panel).getByRole('radio', { name: ':30' }));
    expect(onChange).toHaveBeenLastCalledWith('15:30');
    await user.click(within(panel).getByRole('radio', { name: 'AM' }));
    expect(onChange).toHaveBeenLastCalledWith('03:30');
    expect(screen.getByRole('button', { name: /Check-In/ })).toHaveTextContent('3:30 AM');

    await user.click(within(panel).getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('moves through a group with the arrow keys', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<Controlled initial="11:00" onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: /Check-In/ }));
    within(screen.getByRole('radiogroup', { name: 'Hour' }))
      .getByRole('radio', { name: '11' })
      .focus();
    await user.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenLastCalledWith('00:00');
    expect(screen.getByRole('radio', { name: '12' })).toHaveFocus();
  });

  it('keeps an odd minute among the choices', async () => {
    const user = userEvent.setup();
    render(<Controlled initial="10:05" />);
    await user.click(screen.getByRole('button', { name: /Check-In/ }));
    const minutes = within(screen.getByRole('radiogroup', { name: 'Minute' })).getAllByRole('radio');
    expect(minutes.map((m) => m.textContent)).toEqual([':00', ':05', ':15', ':30', ':45']);
    expect(screen.getByRole('radio', { name: ':05' })).toHaveAttribute('aria-checked', 'true');
  });
});
