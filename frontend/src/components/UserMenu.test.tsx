import { screen, within } from '@testing-library/react';
import { anOrganization } from '../test/fixtures';
import { fakeServer, renderApp, renderWithApp } from '../test/render';
import { TEST_AUTH_URL } from '../test/session';
import { THEME_STORAGE_KEY } from '../lib/theme';
import { UserMenu } from './UserMenu';

const initials = () => screen.findByRole('button', { name: 'Account menu, Alex Tester' });

async function openMenu() {
  fakeServer({});
  const { user } = renderWithApp(<UserMenu />);
  await user.click(await initials());
  return { user, menu: await screen.findByRole('menu') };
}

const themeItem = (name: string) => screen.getByRole('menuitemradio', { name });

describe('the user menu', () => {
  it('shows the name and email, the theme choices and Sign out', async () => {
    const { menu } = await openMenu();
    expect(menu).toHaveTextContent('Alex Tester');
    expect(menu).toHaveTextContent('alex@tester.example');
    expect(
      within(menu)
        .getAllByRole('menuitemradio')
        .map((item) => item.textContent),
    ).toEqual(['Light', 'Dark', 'System']);
    expect(within(menu).getByRole('menuitem', { name: 'Sign out' })).toBeInTheDocument();
  });

  it('ticks System when nothing has been chosen', async () => {
    await openMenu();
    expect(themeItem('System')).toHaveAttribute('aria-checked', 'true');
    expect(themeItem('Dark')).toHaveAttribute('aria-checked', 'false');
  });

  it('switches the page to the theme chosen, closes, and sends focus back to the initials', async () => {
    const { user } = await openMenu();
    await user.click(themeItem('Dark'));
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(await initials()).toHaveFocus();

    await user.click(await initials());
    expect(themeItem('Dark')).toHaveAttribute('aria-checked', 'true');
  });

  it('works with the keyboard alone', async () => {
    fakeServer({});
    const { user } = renderWithApp(<UserMenu />);
    const button = await initials();
    await user.tab();
    expect(button).toHaveFocus();

    await user.keyboard('{Enter}');
    await screen.findByRole('menu');
    expect(themeItem('Light')).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(themeItem('Dark')).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(button).toHaveFocus();
    expect(document.documentElement).not.toHaveAttribute('data-theme', 'dark');
  });

  it('signs out, forgetting the records and showing the sign-in screen', async () => {
    const { requests } = fakeServer({
      'GET /api/organizations': { body: [anOrganization()] },
      'GET /api/organizations/industries': { body: [] },
      [`POST ${TEST_AUTH_URL}/logout`]: { status: 204 },
    });
    const { user, queryClient } = renderApp('/organizations');
    await screen.findByRole('table', { name: 'Organizations' });
    await user.click(await initials());
    await user.click(await screen.findByRole('menuitem', { name: 'Sign out' }));

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByText("You've signed out.")).toBeVisible();
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
    expect(requests.some((r) => r.path.startsWith('/auth/v1/logout'))).toBe(true);
  });
});
