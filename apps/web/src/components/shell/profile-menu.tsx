import * as Menu from '@radix-ui/react-dropdown-menu';
import { Link } from '@tanstack/react-router';
import { CircleHelp, UserRound, LogOut, Settings } from 'lucide-react';
import { Avatar } from '../ui/avatar';
import { cx } from '../../lib/cx';
import { menuItemStyles, menuSurfaceStyles } from '../../lib/styles';

const itemClass = menuItemStyles;

export function ProfileMenu({
  name,
  initials,
  role,
  email,
  avatarUrl,
  onSignOut,
  onHelp,
}: {
  name: string;
  initials: string;
  role: string;
  email: string;
  avatarUrl?: string | null;
  onSignOut: () => void;
  onHelp?: () => void;
}) {
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={`Account menu for ${name}`}
        data-tour="profile-menu"
        className={cx(
          // Lifted off the page like the cards, with a control's corners (as the property switcher across the header). The
          // photo inside is concentric: 12px less the 4px it sits in from the edge.
          'flex min-h-11 items-center gap-3 rounded-control bg-surface py-1 pr-1 pl-1 shadow-card sm:pr-4',
          'transition-shadow duration-150 hover:shadow-card-hover',
          'data-[state=open]:ring-4 data-[state=open]:ring-sky-deep/10',
        )}
      >
        <Avatar
          url={avatarUrl}
          initials={initials}
          className="size-10 rounded-[calc(var(--radius-control)-4px)]! text-sm"
        />
        <span className="hidden text-left leading-tight sm:block">
          <span className="block font-semibold text-ink">{name}</span>
          <span className="block text-xs text-muted">{role}</span>
        </span>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align="end" sideOffset={8} className={cx(menuSurfaceStyles, 'min-w-56')}>
          <div className="flex items-center gap-3 px-2.5 py-2">
            <Avatar url={avatarUrl} initials={initials} className="size-9 text-xs" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">{name}</p>
              <p className="truncate text-xs text-muted">{email}</p>
            </div>
          </div>
          <Menu.Separator className="my-1 h-px bg-line-soft" />
          <Menu.Item asChild className={itemClass}>
            <Link to="/account">
              <UserRound aria-hidden className="size-4 text-muted" /> Profile
            </Link>
          </Menu.Item>
          <Menu.Item asChild className={itemClass}>
            <Link to="/account/preferences">
              <Settings aria-hidden className="size-4 text-muted" /> Settings
            </Link>
          </Menu.Item>
          {onHelp && (
            <Menu.Item className={itemClass} onSelect={onHelp}>
              <CircleHelp aria-hidden className="size-4 text-muted" /> Help
            </Menu.Item>
          )}
          <Menu.Item className={itemClass} onSelect={onSignOut}>
            <LogOut aria-hidden className="size-4 text-muted" /> Log out
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
