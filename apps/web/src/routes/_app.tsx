import { useEffect, useState } from 'react';
import { createFileRoute, Navigate, Outlet, useMatchRoute, useNavigate, useParams } from '@tanstack/react-router';
import { useAuth, useUser } from '@clerk/react';
import { useQuery } from '@tanstack/react-query';
import { AuthButton, AuthCard, AuthLink } from '../components/auth/auth-card';
import { AppShell } from '../components/shell/app-shell';
import { OnboardingHost } from '../components/onboarding/onboarding-host';
import { NotAvailable } from '../components/shell/not-available';
import { LiveNotificationsBell } from '../components/shell/notifications-bell';
import { PortalLoading } from '../components/shell/portal-loading';
import { AuthFrame } from '../components/shell/auth-frame';
import { ErrorAlert } from '../components/ui/alert';
import { useApi } from '../lib/api-context';
import { GuideContext } from '../lib/guide-context';
import { guideFromApi } from '../lib/guides';
import { propertyPath } from '../lib/access';
import { initials, navItems, portalLabel, roleLabel, usesOwnerPortal } from '../lib/nav';
import { accountLoadFailure, FAILURE_TEXT } from '../lib/account-load';
import { applyMotion, PreferencesContext } from '../lib/preferences';
import { useLeavePortal } from '../lib/portal-entry';
import { useAdminPropertyLooks } from '../lib/property-looks';
import { queries } from '../lib/queries';
import { readStoredScope, ScopeContext, storeScope } from '../lib/scope';

/** Everything behind sign-in. Our API (not Clerk) decides who the user is and what they see. */
export const Route = createFileRoute('/_app')({
  pendingMs: 0, // first visit: show the portal outline straight away, never a blank screen
  component: AppLayout,
  // Unknown addresses inside the portal: inside the shell, with the way home.
  notFoundComponent: () => <NotAvailable />,
});

function AppLayout() {
  const { isLoaded, isSignedIn } = useAuth();
  if (!isLoaded) return <PortalLoading />;
  if (!isSignedIn) return <Navigate to="/sign-in/$" params={{ _splat: '' }} />;
  return <SignedInShell />;
}

function SignedInShell() {
  const api = useApi();
  const leavePortal = useLeavePortal();
  const { user: clerkUser } = useUser();
  const navigate = useNavigate();
  const me = useQuery(queries.me(api));
  const ownerPortal = me.data ? usesOwnerPortal(me.data) : false;
  const properties = useQuery({ ...queries.properties(api), enabled: me.isSuccess && !ownerPortal });
  // Admins: each property's tint by the order properties were created, archived ones included, as on its cards, so
  // archiving one doesn't re-tint the rest.
  const looks = useAdminPropertyLooks([], { enabled: me.data?.staffRole === 'ADMIN' });
  // Owners switch between the properties they own (the owner portal's own list).
  const ownedProperties = useQuery({ ...queries.ownerProperties(api), enabled: ownerPortal });
  const matchRoute = useMatchRoute();
  const { propertyId: routePropertyId } = useParams({ strict: false });
  const [scope, setScopeState] = useState(readStoredScope);
  const [helpOpen, setHelpOpen] = useState(false);
  const setScope = (id: string | null) => {
    setScopeState(id);
    storeScope(id);
  };
  const handleSignOut = () => void leavePortal();
  const signedInAs = clerkUser?.primaryEmailAddress?.emailAddress ?? null;
  const motion = me.data?.motion ?? 'SYSTEM';
  useEffect(() => applyMotion(motion), [motion]);

  if (me.isPending) return <PortalLoading onRetry={() => void me.refetch()} />;
  if (me.error) {
    const failure = accountLoadFailure(me.error);
    const text = FAILURE_TEXT[failure];
    const signedInLine = signedInAs && (
      <p className="text-center text-sm text-muted">
        Signed in as <strong className="text-ink">{signedInAs}</strong>
      </p>
    );
    return (
      <AuthFrame>
        <AuthCard title={text.title} subtitle={text.subtitle}>
          {signedInLine}
          {failure === 'other' && <ErrorAlert error={me.error} />}
          {failure === 'notInvited' || failure === 'sessionEnded' ? (
            <AuthButton type="button" onClick={handleSignOut}>
              {failure === 'sessionEnded' ? 'Sign In Again' : 'Sign Out'}
            </AuthButton>
          ) : (
            // Temporary: try again first; signing out is still there.
            <>
              <AuthButton type="button" loading={me.isFetching} onClick={() => void me.refetch()}>
                Try Again
              </AuthButton>
              <div className="flex justify-center">
                <AuthLink onClick={handleSignOut}>Sign Out</AuthLink>
              </div>
            </>
          )}
        </AuthCard>
      </AuthFrame>
    );
  }

  const user = me.data;
  const isAdmin = user.staffRole === 'ADMIN';
  const list: { id: string; name: string; city: string; province: string; photoUrl: string | null }[] = ownerPortal
    ? (ownedProperties.data?.items ?? []).map((p) => ({ ...p, photoUrl: p.photo?.thumbUrl ?? null }))
    : (properties.data?.items ?? []).map((p) => ({
        ...p,
        photoUrl: p.coverPhoto?.thumbUrl ?? null,
        rank: user.staffRole === 'ADMIN' && looks.ready ? looks.rank(p.id) : undefined,
      }));
  const known = (id: string | null | undefined): id is string => !!id && list.some((p) => p.id === id);

  // Admins: the switcher narrows the admin pages (null = all properties); on a property's own page it follows it.
  // Owners and cleaners: the switcher takes them to that property's page.
  const adminScope = known(routePropertyId) ? routePropertyId : known(scope) ? scope : null;
  const memberSelected = [routePropertyId, scope].find(known) ?? list[0]?.id ?? null;
  // Owners: the pages follow the switcher, with "All properties" (null) when they own more than one.
  const ownerSelected = known(scope) ? scope : list.length === 1 ? list[0]!.id : null;
  const selectedId = isAdmin ? adminScope : ownerPortal ? ownerSelected : memberSelected;

  const selectProperty = (id: string | null) => {
    setScope(id);
    if (ownerPortal) return;
    if (!isAdmin) {
      // The owner page for properties they own, the cleaner page for ones they clean.
      const to = id ? propertyPath(user, id) : null;
      if (id && to) void navigate({ to, params: { propertyId: id } });
      return;
    }
    if (matchRoute({ to: '/admin/properties/$propertyId' })) {
      void (id
        ? navigate({ to: '/admin/properties/$propertyId', params: { propertyId: id } })
        : navigate({ to: '/admin/properties' }));
    }
  };

  return (
    <AppShell
      nav={navItems(user)}
      portal={portalLabel(user)}
      user={{
        name: `${user.firstName} ${user.lastName}`,
        initials: initials(user.firstName, user.lastName),
        role: roleLabel(user),
        email: user.email,
        avatarUrl: user.avatar?.url ?? null,
      }}
      properties={list}
      selectedPropertyId={selectedId}
      onSelectProperty={selectProperty}
      allowAllProperties={isAdmin || (ownerPortal && list.length > 1)}
      tabs={ownerPortal}
      // Admins and owners are told when supplies run low; cleaners get no notifications.
      notifications={
        isAdmin || user.memberships.some((m) => m.role === 'OWNER') ? (
          <LiveNotificationsBell
            me={user}
            ownerScope={ownerPortal ? { selected: selectedId, select: setScope } : undefined}
          />
        ) : null
      }
      onSignOut={handleSignOut}
      onHelp={() => setHelpOpen(true)}
    >
      <OnboardingHost me={user} helpOpen={helpOpen} onHelpOpenChange={setHelpOpen} />
      <ScopeContext.Provider value={{ propertyId: selectedId, setPropertyId: setScope }}>
        <GuideContext.Provider value={guideFromApi(user.guide)}>
          <PreferencesContext.Provider value={{ weekStartsOn: user.weekStartsOn, motion: user.motion }}>
            <Outlet />
          </PreferencesContext.Provider>
        </GuideContext.Provider>
      </ScopeContext.Provider>
    </AppShell>
  );
}
