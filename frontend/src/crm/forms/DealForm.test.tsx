import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DealForm } from './DealForm';
import type { DealInput } from '../api';

const organizations = [
  { id: 1, name: 'Harbour Logistics' },
  { id: 2, name: 'Kestrel Pharmacies' },
];
const contacts = [
  { id: 10, name: 'Maria Lopez', organization_id: 1, job_title: 'Head of procurement' },
  { id: 11, name: 'Aisha Karim', organization_id: 2, job_title: 'COO' },
];

function renderForm(props: Partial<Parameters<typeof DealForm>[0]> = {}) {
  const onSubmit = vi.fn<(values: DealInput) => Promise<void>>().mockResolvedValue();
  render(
    <DealForm
      organizations={organizations}
      contacts={contacts}
      onSubmit={onSubmit}
      onCancel={() => {}}
      today={new Date(2026, 11, 16)}
      {...props}
    />,
  );
  return { user: userEvent.setup(), onSubmit };
}

const stage = () => screen.getByLabelText('Stage');
const probability = () => screen.getByLabelText('Probability %');

async function chooseOrganization(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(screen.getByLabelText(/Organization/));
  await user.click(await screen.findByRole('option', { name }));
}

describe('DealForm', () => {
  it('fills in the probability from the stage', async () => {
    const { user } = renderForm();
    expect(probability()).toHaveValue(10);
    await user.selectOptions(stage(), 'proposal');
    expect(probability()).toHaveValue(50);
    await user.selectOptions(stage(), 'negotiation');
    expect(probability()).toHaveValue(75);
  });

  it('locks the probability at Won and Lost', async () => {
    const { user } = renderForm();
    await user.selectOptions(stage(), 'won');
    expect(probability()).toHaveValue(100);
    expect(probability()).toHaveAttribute('readonly');
    await user.selectOptions(stage(), 'lost');
    expect(probability()).toHaveValue(0);
    expect(probability()).toHaveAttribute('readonly');
    await user.selectOptions(stage(), 'qualified');
    expect(probability()).not.toHaveAttribute('readonly');
  });

  it('shows the lost reason only at Lost', async () => {
    const { user } = renderForm();
    expect(screen.queryByLabelText('Lost reason')).not.toBeInTheDocument();
    await user.selectOptions(stage(), 'lost');
    expect(screen.getByLabelText('Lost reason')).toBeInTheDocument();
    await user.selectOptions(stage(), 'won');
    expect(screen.queryByLabelText('Lost reason')).not.toBeInTheDocument();
  });

  it('stops a save without a name or an organization', async () => {
    const { user, onSubmit } = renderForm();
    await user.type(screen.getByLabelText(/Value in US dollars/), '5000');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter a name')).toBeInTheDocument();
    expect(screen.getByText('Choose an organization', { selector: '.field__error' })).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/^Name/)).toHaveAttribute('aria-invalid', 'true');
  });

  it('saves a deal without a main contact, sending whole dollars as cents', async () => {
    const { user, onSubmit } = renderForm();
    await user.type(screen.getByLabelText(/^Name/), 'Fleet licences');
    await chooseOrganization(user, 'Harbour Logistics');
    await user.type(screen.getByLabelText(/Value in US dollars/), '48000');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][0]).toEqual({
      name: 'Fleet licences',
      organization_id: 1,
      contact_id: null,
      stage: 'new',
      value_cents: 4_800_000,
      probability: 10,
      close_date: '2027-01-15',
      lost_reason: null,
      notes: null,
    });
  });

  it('saves when Enter is pressed in a single-line field', async () => {
    const { user, onSubmit } = renderForm({ defaults: { organization_id: 2 } });
    await user.type(screen.getByLabelText(/Value in US dollars/), '1500');
    await user.type(screen.getByLabelText(/^Name/), 'Pilot{Enter}');
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ organization_id: 2, value_cents: 150_000 });
  });

  it('refuses parts of a dollar and negative values', async () => {
    const { user, onSubmit } = renderForm({ defaults: { organization_id: 1 } });
    await user.type(screen.getByLabelText(/^Name/), 'Pilot');
    await user.type(screen.getByLabelText(/Value in US dollars/), '12.5');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter the value in whole US dollars')).toBeInTheDocument();
    await user.clear(screen.getByLabelText(/Value in US dollars/));
    await user.type(screen.getByLabelText(/Value in US dollars/), '-5');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter a value of $0 or more')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('sends the lost reason and no probability for a lost deal', async () => {
    const { user, onSubmit } = renderForm({ defaults: { organization_id: 1, stage: 'lost' } });
    await user.type(screen.getByLabelText(/^Name/), 'Pilot');
    await user.type(screen.getByLabelText(/Value in US dollars/), '9000');
    await user.type(screen.getByLabelText('Lost reason'), 'Chose a cheaper supplier');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ stage: 'lost', probability: null, lost_reason: 'Chose a cheaper supplier', value_cents: 900_000 });
  });

  it('lists the contacts at the chosen organization first', async () => {
    const { user } = renderForm({ defaults: { organization_id: 2 } });
    await user.click(screen.getByLabelText('Main contact'));
    const options = within(await screen.findByRole('listbox')).getAllByRole('option');
    expect(options.map((o) => o.textContent)).toEqual(['No main contact', 'Aisha KarimCOO', 'Maria LopezHead of procurement']);
  });
});
