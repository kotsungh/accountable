import { anOrganization } from '../../test/fixtures';
import { addedByName, addedByText } from './AddedBy';

// Midday, so the dates read the same in every time zone the tests might run in.
const now = new Date(2027, 0, 20, 15, 0);
const added = { created_at: '2027-01-12T12:00:00Z', updated_at: '2027-01-12T12:00:00Z' };

function line(fields: Parameters<typeof anOrganization>[0]) {
  return addedByText(anOrganization({ ...added, ...fields }), now);
}

describe('who added a record', () => {
  it('names who added it, and when', () => {
    expect(line({ created_by_name: 'Maria Lopez', updated_by_name: null })).toBe(
      'Added by Maria Lopez on Jan 12, 2027',
    );
  });

  it('names who last changed it, with a recent time', () => {
    const twoHoursAgo = new Date(2027, 0, 20, 13, 0).toISOString();
    expect(
      line({
        created_by_name: 'Maria Lopez',
        updated_by_name: 'Sam Okafor',
        updated_at: twoHoursAgo,
      }),
    ).toBe('Added by Maria Lopez on Jan 12, 2027. Last changed by Sam Okafor 2 hours ago');
  });

  it.each([
    [new Date(2027, 0, 20, 14, 59, 40), 'just now'],
    [new Date(2027, 0, 19, 11, 0), 'yesterday'],
    [new Date(2027, 0, 14, 11, 0), 'on Jan 14'],
  ])('reads a change at %s as "%s"', (at, when) => {
    expect(line({ updated_by_name: 'Sam Okafor', updated_at: at.toISOString() })).toMatch(
      new RegExp(`Last changed by Sam Okafor ${when}$`),
    );
  });

  it('says a record from the sample data came with it', () => {
    expect(line({ created_by_name: null, updated_by_name: null })).toBe(
      'Added with the sample data on Jan 12, 2027',
    );
  });

  it('still names who changed a sample record', () => {
    expect(
      line({
        created_by_name: null,
        updated_by_name: 'Sam Okafor',
        updated_at: new Date(2027, 0, 19, 11, 0).toISOString(),
      }),
    ).toBe('Added with the sample data on Jan 12, 2027. Last changed by Sam Okafor yesterday');
  });

  it('names who added an entry, or "Sample data"', () => {
    expect(addedByName(anOrganization({ created_by_name: 'Maria Lopez' }))).toBe('Maria Lopez');
    expect(addedByName(anOrganization({ created_by_name: null }))).toBe('Sample data');
  });
});
