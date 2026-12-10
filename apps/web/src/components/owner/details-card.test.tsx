import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Property } from '@truhost/shared';
import { PropertyDetailsPanel } from './details-card';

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
  checkInTime: '15:00',
  checkOutTime: '11:00',
  airbnbUrl: 'https://www.airbnb.ca/rooms/1',
  vrboUrl: null,
  bookingComUrl: null,
  provincialRegistrationNumber: 'H123456789',
  businessLicenceNumber: null,
} as unknown as Property;

const value = (label: string) => screen.getByText(label, { selector: 'dt' }).nextElementSibling;
const icon = (label: string) =>
  screen.getByText(label, { selector: 'dt' }).closest('div.toy-hover-target')?.querySelector('[data-toy-icon]');

describe('PropertyDetailsPanel (owner)', () => {
  it('shows the address and stay times as 3D-icon tiles, with the rest tucked away', () => {
    render(<PropertyDetailsPanel property={property} />);
    expect(value('Address')).toHaveTextContent('1 Sample StChilliwack, BC V2P 1A1');
    expect(icon('Address')).toHaveAttribute('data-toy-icon', 'details/address');
    expect(screen.getByRole('link', { name: /Open in Maps/ })).toHaveAttribute(
      'href',
      expect.stringContaining('1%20Sample%20St'),
    );
    expect(value('Check-in / out')).toHaveTextContent('In 3 PM · Out 11 AM');
    expect(icon('Check-in / out')).toHaveAttribute('data-toy-icon', 'details/check-in-out');
    expect(screen.queryByText('Layout')).not.toBeInTheDocument();
    expect(screen.queryByText('Ground-floor suite.')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Show All Details/ })).toHaveAttribute('aria-expanded', 'false');
  });

  it('opens every detail, grouped, and closes again', async () => {
    const user = userEvent.setup();
    render(<PropertyDetailsPanel property={property} />);
    await user.click(screen.getByRole('button', { name: /Show All Details/ }));

    expect(screen.getByRole('button', { name: /Show Fewer Details/ })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Ground-floor suite.')).toBeInTheDocument();
    expect(value('Layout')).toHaveTextContent('2 bedrooms · 1.5 baths · sleeps 4');
    const licences = screen.getByRole('region', { name: 'Listings & Licences' });
    expect(within(licences).getByRole('link', { name: /Airbnb/ })).toHaveAttribute(
      'href',
      'https://www.airbnb.ca/rooms/1',
    );
    expect(value('BC STR registration')).toHaveTextContent('H123456789');
    expect(value('Business licence')).toHaveTextContent('Not set');
    expect(icon('BC STR registration')).toHaveAttribute('data-toy-icon', 'details/str-registration');
    // Owners get no admin fields, so no Cleaning group.
    expect(screen.queryByRole('region', { name: 'Cleaning' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Show Fewer Details/ }));
    expect(screen.queryByText('Layout')).not.toBeInTheDocument();
  });

  it('shows the cleaning fee and cleaner pay when the API sends them (an admin who owns it)', async () => {
    const user = userEvent.setup();
    render(
      <PropertyDetailsPanel
        property={{ ...property, standardCleaningFeeCents: 9500, defaultCleanerPayCents: 7000 } as Property}
      />,
    );
    await user.click(screen.getByRole('button', { name: /Show All Details/ }));
    expect(value('Cleaning fee')).toHaveTextContent('$95.00 charged to guests');
    expect(value('Cleaner pay')).toHaveTextContent('$70.00 per clean');
  });
});
