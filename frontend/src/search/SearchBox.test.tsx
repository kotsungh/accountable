import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router';
import { fakeServer, renderWithApp, type FakeReply } from '../test/render';
import type { SearchResults } from './api';
import { SEARCH_PAUSE_MS, SearchBox } from './SearchBox';

const results: SearchResults = {
  organizations: {
    total: 1,
    matches: [{ id: 1, name: 'Harbour Logistics', industry: 'Logistics' }],
  },
  contacts: {
    total: 12,
    matches: [
      {
        id: 10,
        name: 'Maria Harbison',
        job_title: 'Head of procurement',
        organization_name: 'Harbour Logistics',
      },
      { id: 11, name: 'Sam Hart', job_title: null, organization_name: null },
    ],
  },
  deals: {
    total: 1,
    matches: [
      {
        id: 100,
        name: 'Harbour renewal',
        organization_name: 'Harbour Logistics',
        stage: 'proposal',
      },
    ],
  },
};

const none: SearchResults = {
  organizations: { total: 0, matches: [] },
  contacts: { total: 0, matches: [] },
  deals: { total: 0, matches: [] },
};

function ShowAddress() {
  return <p data-testid="address">{useLocation().pathname}</p>;
}

function searchServer(reply: FakeReply = { body: results }) {
  return fakeServer({ 'GET /api/search': reply });
}

function renderBox() {
  renderWithApp(
    <>
      <SearchBox />
      <button type="button">Elsewhere</button>
      <label>
        Notes
        <input />
      </label>
      <ShowAddress />
    </>,
  );
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  const box = screen.getByRole('combobox', { name: 'Search organizations, contacts and deals' });
  return { user, box };
}

/** Types into the box, then lets the pause pass so the search is sent. */
async function search(user: ReturnType<typeof userEvent.setup>, box: HTMLElement, text: string) {
  await user.type(box, text);
  await act(() => vi.advanceTimersByTimeAsync(SEARCH_PAUSE_MS));
}

const list = () => screen.findByRole('listbox', { name: 'Search results' });
const address = () => screen.getByTestId('address').textContent;

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('the search box', () => {
  it('searches nothing before the second character', async () => {
    const { requests } = searchServer();
    const { user, box } = renderBox();
    await search(user, box, ' h ');
    expect(requests).toHaveLength(0);
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(screen.queryByText('Searching…')).toBeNull();
  });

  it('waits for the pause, then sends one search for the text', async () => {
    const { requests } = searchServer();
    const { user, box } = renderBox();
    await user.type(box, 'harb');
    expect(screen.getByText('Searching…')).toBeInTheDocument();
    expect(requests).toHaveLength(0);
    await act(() => vi.advanceTimersByTimeAsync(SEARCH_PAUSE_MS));
    await list();
    expect(requests.map((r) => r.path)).toEqual(['/api/search?q=harb']);
  });

  it('shows the groups with their counts, the matching text in semibold, and second lines', async () => {
    searchServer();
    const { user, box } = renderBox();
    await search(user, box, 'HAR');
    const listbox = await list();
    expect(within(listbox).getAllByRole('group')).toHaveLength(3);
    expect(within(listbox).getByRole('group', { name: 'Organizations, 1' })).toBeInTheDocument();
    const contacts = within(listbox).getByRole('group', { name: 'Contacts, 12' });
    expect(within(listbox).getByRole('group', { name: 'Deals, 1' })).toBeInTheDocument();
    const maria = within(contacts).getByRole('option', { name: /Maria Harbison/ });
    expect(maria).toHaveTextContent('Head of procurement · Harbour Logistics');
    expect(maria.querySelector('strong')).toHaveTextContent('Har');
    expect(within(contacts).getByRole('option', { name: /Sam Hart/ })).not.toHaveTextContent('·');
    expect(screen.getByRole('option', { name: /Harbour renewal/ })).toHaveTextContent(
      'Harbour Logistics · Proposal',
    );
    expect(screen.getByRole('status')).toHaveTextContent('14 matches');
  });

  it('leaves out a group with no matches', async () => {
    searchServer({ body: { ...none, deals: results.deals } });
    const { user, box } = renderBox();
    await search(user, box, 'renewal');
    const listbox = await list();
    expect(within(listbox).getAllByRole('group')).toHaveLength(1);
    expect(screen.getByRole('status')).toHaveTextContent('1 match');
  });

  it('says when nothing matches', async () => {
    searchServer({ body: none });
    const { user, box } = renderBox();
    await search(user, box, 'acme');
    expect(
      await screen.findByText('No organizations, contacts or deals match "acme".'),
    ).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('No matches');
  });

  it('says when the search fails', async () => {
    searchServer({ status: 500, body: { detail: 'Something broke' } });
    const { user, box } = renderBox();
    await search(user, box, 'acme');
    const failed = "Search isn't working right now. Try again.";
    expect(await screen.findByText(failed, { selector: 'p' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(failed);
  });

  it('opens the chosen match with the arrow keys and Enter, and empties the box', async () => {
    searchServer();
    const { user, box } = renderBox();
    await search(user, box, 'har');
    await list();
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{ArrowUp}');
    const maria = screen.getByRole('option', { name: /Maria Harbison/ });
    expect(maria).toHaveAttribute('aria-selected', 'true');
    expect(box).toHaveAttribute('aria-activedescendant', maria.id);
    await user.keyboard('{Enter}');
    expect(address()).toBe('/contacts/10');
    expect(box).toHaveValue('');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('wraps from the first match up to the last', async () => {
    searchServer();
    const { user, box } = renderBox();
    await search(user, box, 'har');
    await list();
    await user.keyboard('{ArrowUp}');
    expect(screen.getByRole('option', { name: /Harbour renewal/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('opens a match with a click', async () => {
    searchServer();
    const { user, box } = renderBox();
    await search(user, box, 'har');
    await user.click(within(await list()).getByRole('option', { name: /Harbour renewal/ }));
    expect(address()).toBe('/deals/100');
    expect(box).toHaveValue('');
  });

  it('closes the list with Escape, then empties the box with a second Escape', async () => {
    searchServer();
    const { user, box } = renderBox();
    await search(user, box, 'har');
    await list();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(box).toHaveValue('har');
    await user.keyboard('{Escape}');
    expect(box).toHaveValue('');
  });

  it('closes the list on a click elsewhere, and keeps the text', async () => {
    searchServer();
    const { user, box } = renderBox();
    await search(user, box, 'har');
    await list();
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(box).toHaveValue('har');
  });

  it('is reached with "/" from outside a text field, and only from there', async () => {
    searchServer();
    const { user, box } = renderBox();
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
    await user.keyboard('/');
    expect(box).toHaveFocus();
    expect(box).toHaveValue('');

    const notes = screen.getByRole('textbox', { name: 'Notes' });
    await user.click(notes);
    await user.keyboard('/');
    expect(notes).toHaveFocus();
    expect(notes).toHaveValue('/');
  });
});
