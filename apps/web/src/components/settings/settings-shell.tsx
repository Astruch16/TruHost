import type { ReactNode } from 'react';
import { useRouterState } from '@tanstack/react-router';
import type { Me } from '@truhost/shared';
import { cx } from '../../lib/cx';
import { useStepDirection } from '../../lib/motion';
import { activeNavPath, usesOwnerPortal } from '../../lib/nav';
import { SETTINGS_SECTIONS } from '../../lib/settings-sections';
import { ContactTruHostCard } from '../owner-portal/contact-card';
import { AnimatedHeight } from '../ui/animated-height';
import { PageHeader } from '../ui/page-header';
import { AvatarCard } from './avatar-card';
import { SettingsNav } from './settings-nav';
import { AvatarCardSkeleton } from '../skeletons/cleaner-skeletons';

/**
 * The Settings page around its open section: the profile banner (photo, name, role, email, and their guide) across
 * the top of every section, then the section nav in a card beside the section (above it on phones). Owners also get
 * their way to write to TruHost, under the nav (after the section on phones). Switching sections is smooth: the new
 * one slides in from the side it moved towards (later sections from the right) and the height glides between them.
 */
export function SettingsShell({
  me,
  preview,
  children,
}: {
  /** Undefined while it loads: the banner's outline shows. */
  me: Me | undefined;
  /** Dev preview only (SettingsNav). */
  preview?: { active: string; onPick: (to: string) => void };
  children: ReactNode;
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const active = preview?.active ?? activeNavPath(SETTINGS_SECTIONS, pathname) ?? pathname;
  const direction = useStepDirection(String(SETTINGS_SECTIONS.findIndex((s) => s.to === active)));
  return (
    <>
      <PageHeader title="Settings" description="Your profile, how you sign in, and how TruHost works for you." />
      <div className="flex flex-col gap-6">
        {me ? <AvatarCard me={me} /> : <AvatarCardSkeleton />}
        <div className="grid grid-cols-1 gap-6 @4xl/content:grid-cols-[16rem_minmax(0,1fr)] @4xl/content:gap-8">
          {/* On phones the column dissolves (`contents`), so the contact card can follow the section instead of
              sitting between the nav and it. */}
          <div className="contents @4xl/content:sticky @4xl/content:top-6 @4xl/content:flex @4xl/content:min-w-0 @4xl/content:flex-col @4xl/content:gap-6 @4xl/content:self-start">
            <SettingsNav preview={preview} />
            {me && usesOwnerPortal(me) && <ContactTruHostCard className="order-last @4xl/content:order-none" />}
          </div>
          <AnimatedHeight className="max-w-4xl min-w-0">
            <div
              key={active}
              data-section={active}
              className={cx(
                'flex flex-col gap-6',
                direction > 0 && 'animate-slide-from-right',
                direction < 0 && 'animate-slide-from-left',
              )}
            >
              {children}
            </div>
          </AnimatedHeight>
        </div>
      </div>
    </>
  );
}
