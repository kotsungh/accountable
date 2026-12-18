import {
  contactDeleteMessage,
  dealDeleteMessage,
  organizationDeleteMessage,
} from './deleteMessages';

describe('the delete messages', () => {
  it('says what deleting an organization does', () => {
    expect(
      organizationDeleteMessage({
        name: 'Harbour Logistics',
        deal_count: 3,
        activity_count: 14,
        contact_count: 5,
      }),
    ).toBe(
      'Delete Harbour Logistics? This also deletes its 3 deals and their 14 activities. Its 5 contacts stay, with no organization.',
    );
  });

  it('says what deleting a contact does, with "them" and "their"', () => {
    expect(contactDeleteMessage({ name: 'Maria Lopez', activity_count: 6, deal_count: 2 })).toBe(
      'Delete Maria Lopez? This also deletes the 6 activities logged on them. Their 2 deals stay, with no main contact.',
    );
  });

  it('says what deleting a deal does', () => {
    expect(
      dealDeleteMessage({ name: 'Harbour Logistics support renewal', activity_count: 8 }),
    ).toBe(
      'Delete Harbour Logistics support renewal? This also deletes its 8 activities, including its changes of stage.',
    );
  });

  it('leaves out parts with a count of zero', () => {
    expect(
      organizationDeleteMessage({
        name: 'Empty Co',
        deal_count: 0,
        activity_count: 0,
        contact_count: 0,
      }),
    ).toBe('Delete Empty Co?');
    expect(
      organizationDeleteMessage({ name: 'A', deal_count: 2, activity_count: 0, contact_count: 0 }),
    ).toBe('Delete A? This also deletes its 2 deals.');
    expect(
      organizationDeleteMessage({ name: 'A', deal_count: 0, activity_count: 0, contact_count: 3 }),
    ).toBe('Delete A? Its 3 contacts stay, with no organization.');
    expect(contactDeleteMessage({ name: 'Sam', activity_count: 0, deal_count: 1 })).toBe(
      'Delete Sam? Their 1 deal stays, with no main contact.',
    );
    expect(contactDeleteMessage({ name: 'Sam', activity_count: 0, deal_count: 0 })).toBe(
      'Delete Sam?',
    );
    expect(dealDeleteMessage({ name: 'Pilot', activity_count: 0 })).toBe('Delete Pilot?');
  });

  it('uses one and many correctly', () => {
    expect(
      organizationDeleteMessage({ name: 'A', deal_count: 1, activity_count: 1, contact_count: 1 }),
    ).toBe(
      'Delete A? This also deletes its 1 deal and its 1 activity. Its 1 contact stays, with no organization.',
    );
    expect(contactDeleteMessage({ name: 'Sam', activity_count: 1, deal_count: 0 })).toBe(
      'Delete Sam? This also deletes the 1 activity logged on them.',
    );
  });
});
