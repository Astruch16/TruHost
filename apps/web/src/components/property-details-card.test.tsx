import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Property } from '@truhost/shared';
import { PropertyDetailsCard } from './property-details-card';

const property = {
  description: 'Ground-floor suite.',
  addressLine1: '1 Sample St',
  addressLine2: null,
  city: 'Chilliwack',
  province: 'BC',
  postalCode: 'V2P 1A1',
  bedrooms: 2,
  bathrooms: 1,
  halfBathrooms: 1,
  maxGuests: 4,
  checkInTime: '16:00',
  checkOutTime: '11:00',
  airbnbUrl: 'https://www.airbnb.ca/rooms/1',
  vrboUrl: null,
  bookingComUrl: null,
  provincialRegistrationNumber: 'H123456789',
  businessLicenceNumber: null,
  standardCleaningFeeCents: 9500,
  defaultCleanerPayCents: 7000,
} as unknown as Property;

describe('PropertyDetailsCard', () => {
  it('groups the details under titled sections, each a labelled value', () => {
    render(<PropertyDetailsCard property={property} onEdit={() => undefined} />);
    const group = (name: string) => screen.getByRole('region', { name });
    const value = (region: HTMLElement, label: string) =>
      within(region).getByText(label, { selector: 'dt' }).nextElementSibling;

    expect(screen.getByText('Ground-floor suite.')).toBeInTheDocument();
    const home = group('The Property');
    expect(value(home, 'Address')).toHaveTextContent('1 Sample StChilliwack, BC V2P 1A1');
    expect(value(home, 'Layout')).toHaveTextContent('2 bedrooms · 1.5 baths · sleeps 4');
    expect(value(home, 'Check-in / out')).toHaveTextContent('In 16:00 · Out 11:00');

    const licences = group('Listings & Licences');
    expect(within(licences).getByRole('link', { name: /Airbnb/ })).toHaveAttribute(
      'href',
      'https://www.airbnb.ca/rooms/1',
    );
    expect(value(licences, 'BC STR registration')).toHaveTextContent('H123456789');
    expect(value(licences, 'Business licence')).toHaveTextContent('Not set');

    const cleaning = group('Cleaning');
    expect(value(cleaning, 'Cleaning fee')).toHaveTextContent('$95.00 charged to guests');
    expect(value(cleaning, 'Cleaner pay')).toHaveTextContent('$70.00 per clean');
  });

  it('marks each detail with its 3D icon', () => {
    render(<PropertyDetailsCard property={property} onEdit={() => undefined} />);
    const icon = (label: string) =>
      screen.getByText(label, { selector: 'dt' }).closest('div.toy-hover-target')?.querySelector('[data-toy-icon]');
    expect(icon('Address')).toHaveAttribute('data-toy-icon', 'details/address');
    expect(icon('Layout')).toHaveAttribute('data-toy-icon', 'details/layout');
    expect(icon('Check-in / out')).toHaveAttribute('data-toy-icon', 'details/check-in-out');
    expect(icon('Listings')).toHaveAttribute('data-toy-icon', 'details/listings');
    expect(icon('BC STR registration')).toHaveAttribute('data-toy-icon', 'details/str-registration');
    expect(icon('Business licence')).toHaveAttribute('data-toy-icon', 'details/business-licence');
    expect(icon('Cleaning fee')).toHaveAttribute('data-toy-icon', 'details/cleaning-fee');
    expect(icon('Cleaner pay')).toHaveAttribute('data-toy-icon', 'details/cleaner-pay');
  });

  it('leaves out Cleaning when the money fields are not sent', () => {
    const rest = { ...property, standardCleaningFeeCents: undefined, defaultCleanerPayCents: undefined };
    render(<PropertyDetailsCard property={rest} onEdit={() => undefined} />);
    expect(screen.queryByRole('region', { name: 'Cleaning' })).not.toBeInTheDocument();
  });

  it('opens the editor from a primary Edit details button', async () => {
    const onEdit = vi.fn();
    render(<PropertyDetailsCard property={property} onEdit={onEdit} />);
    const edit = screen.getByRole('button', { name: 'Edit Details' });
    expect(edit).toHaveClass('btn-primary');
    await userEvent.click(edit);
    expect(onEdit).toHaveBeenCalledOnce();
  });

  it('shows the owner’s name when it is sent (Not set when empty), and leaves the tile out when it is not', () => {
    const { unmount } = render(
      <PropertyDetailsCard property={{ ...property, ownerName: 'Pat Example' }} onEdit={() => undefined} />,
    );
    const owner = screen.getByText('Owner', { selector: 'dt' });
    expect(owner.nextElementSibling).toHaveTextContent('Pat Example');
    expect(within(screen.getByRole('region', { name: 'The Property' })).getByText('Owner')).toBe(owner);
    unmount();

    const { unmount: again } = render(
      <PropertyDetailsCard property={{ ...property, ownerName: null }} onEdit={() => undefined} />,
    );
    expect(screen.getByText('Owner', { selector: 'dt' }).nextElementSibling).toHaveTextContent('Not set');
    again();

    render(<PropertyDetailsCard property={property} onEdit={() => undefined} />);
    expect(screen.queryByText('Owner', { selector: 'dt' })).not.toBeInTheDocument();
  });

  it('sets labels in bold ink and group headings in bold caps', () => {
    render(<PropertyDetailsCard property={property} onEdit={() => undefined} />);
    expect(screen.getByText('Address', { selector: 'dt' })).toHaveClass('text-sm', 'font-bold', 'text-ink');
    expect(screen.getByRole('heading', { name: 'The Property' })).toHaveClass('font-bold', 'uppercase');
  });

  it('puts the plan, when given, under a Management heading', () => {
    render(<PropertyDetailsCard property={property} onEdit={() => undefined} plan={<div>Plan tile</div>} />);
    expect(within(screen.getByRole('region', { name: 'Management' })).getByText('Plan tile')).toBeInTheDocument();
  });

  it('has no Management group without a plan', () => {
    render(<PropertyDetailsCard property={property} onEdit={() => undefined} />);
    expect(screen.queryByRole('region', { name: 'Management' })).not.toBeInTheDocument();
  });
});
