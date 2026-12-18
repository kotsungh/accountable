import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ColumnDef } from '@tanstack/react-table';
import { DataTable } from './DataTable';

type Person = { id: number; name: string; title: string; deals: number };

const columns: ColumnDef<Person>[] = [
  { id: 'name', accessorKey: 'name', header: 'Name', meta: { isName: true } },
  { id: 'title', accessorKey: 'title', header: 'Job title' },
  { id: 'deals', accessorKey: 'deals', header: 'Deals', meta: { numeric: true } },
];

const people: Person[] = Array.from({ length: 120 }, (_, i) => ({
  id: i + 1,
  name: `Person ${String(i + 1).padStart(3, '0')}`,
  title: i % 2 ? 'Buyer' : 'Director',
  deals: (i * 7) % 13,
}));

function renderTable(data: Person[] = people) {
  render(
    <DataTable
      data={data}
      columns={columns}
      noun="contacts"
      label="Contacts"
      getRowId={(p) => String(p.id)}
      searchFields={[(p) => p.name, (p) => p.title]}
    />,
  );
  return userEvent.setup();
}

const firstCells = () =>
  within(screen.getByRole('table'))
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent);

describe('DataTable', () => {
  it('starts sorted by name, A to Z', () => {
    renderTable();
    expect(firstCells()[0]).toBe('Person 001');
    expect(screen.getByRole('columnheader', { name: /Name/ })).toHaveAttribute(
      'aria-sort',
      'ascending',
    );
    expect(screen.getByRole('columnheader', { name: /Job title/ })).toHaveAttribute(
      'aria-sort',
      'none',
    );
  });

  it('sorts when a heading is clicked, and reverses on the next click', async () => {
    const user = renderTable();
    await user.click(screen.getByRole('button', { name: /Name/ }));
    expect(firstCells()[0]).toBe('Person 120');
    expect(screen.getByRole('columnheader', { name: /Name/ })).toHaveAttribute(
      'aria-sort',
      'descending',
    );

    await user.click(screen.getByRole('button', { name: /Deals/ }));
    expect(screen.getByRole('columnheader', { name: /Deals/ })).toHaveAttribute(
      'aria-sort',
      'ascending',
    );
    expect(screen.getByRole('columnheader', { name: /Name/ })).toHaveAttribute('aria-sort', 'none');
    const deals = within(screen.getByRole('table'))
      .getAllByRole('row')
      .slice(1)
      .map((r) => Number(within(r).getAllByRole('cell')[2].textContent));
    expect(deals).toEqual([...deals].sort((a, b) => a - b));

    await user.click(screen.getByRole('button', { name: /Deals/ }));
    expect(screen.getByRole('columnheader', { name: /Deals/ })).toHaveAttribute(
      'aria-sort',
      'descending',
    );
  });

  it('sorts from the keyboard', async () => {
    const user = renderTable();
    screen.getByRole('button', { name: /Name/ }).focus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('columnheader', { name: /Name/ })).toHaveAttribute(
      'aria-sort',
      'descending',
    );
  });

  it('shows 50 rows a page, with Next and Previous', async () => {
    const user = renderTable();
    expect(firstCells()).toHaveLength(50);
    expect(screen.getByText('Showing 1–50 of 120')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Showing 51–100 of 120')).toBeInTheDocument();
    expect(firstCells()[0]).toBe('Person 051');

    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Showing 101–120 of 120')).toBeInTheDocument();
    expect(firstCells()).toHaveLength(20);
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Previous' }));
    expect(screen.getByText('Showing 51–100 of 120')).toBeInTheDocument();
  });

  it('searches the chosen columns and goes back to the first page', async () => {
    const user = renderTable();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.type(screen.getByRole('searchbox', { name: 'Search contacts' }), 'BUYER');
    expect(screen.getByText('Showing 1–50 of 60')).toBeInTheDocument();
    expect(firstCells()[0]).toBe('Person 002');
  });

  it('says when nothing matches', async () => {
    const user = renderTable();
    await user.type(screen.getByRole('searchbox', { name: 'Search contacts' }), 'acme');
    expect(screen.getByText('No contacts match "acme".')).toBeInTheDocument();
  });

  it('says when there are no rows at all', () => {
    renderTable([]);
    expect(screen.getByText('No contacts yet.')).toBeInTheDocument();
  });
});
