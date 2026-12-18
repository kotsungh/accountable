import type { DeleteImpact } from './types';

function count(n: number, one: string, many: string): string {
  return `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
}

/** "Delete Harbour Logistics? This also deletes its 3 deals and their 14 activities. Its 5 contacts stay, with no organization." */
export function organizationDeleteMessage(impact: DeleteImpact): string {
  const deals = impact.deal_count ?? 0;
  const activities = impact.activity_count;
  const contacts = impact.contact_count ?? 0;
  const parts = [`Delete ${impact.name}?`];
  if (deals > 0) {
    const theirs = deals === 1 ? 'its' : 'their';
    parts.push(
      activities > 0
        ? `This also deletes its ${count(deals, 'deal', 'deals')} and ${theirs} ${count(activities, 'activity', 'activities')}.`
        : `This also deletes its ${count(deals, 'deal', 'deals')}.`,
    );
  }
  if (contacts > 0) {
    parts.push(`Its ${count(contacts, 'contact stays', 'contacts stay')}, with no organization.`);
  }
  return parts.join(' ');
}

/** "Delete Maria Lopez? This also deletes the 6 activities logged on them. Their 2 deals stay, with no main contact." */
export function contactDeleteMessage(impact: DeleteImpact): string {
  const parts = [`Delete ${impact.name}?`];
  if (impact.activity_count > 0) {
    parts.push(
      `This also deletes the ${count(impact.activity_count, 'activity', 'activities')} logged on them.`,
    );
  }
  const deals = impact.deal_count ?? 0;
  if (deals > 0) {
    parts.push(`Their ${count(deals, 'deal stays', 'deals stay')}, with no main contact.`);
  }
  return parts.join(' ');
}

/** "Delete Harbour Logistics support renewal? This also deletes its 8 activities, including its changes of stage." */
export function dealDeleteMessage(impact: DeleteImpact): string {
  const parts = [`Delete ${impact.name}?`];
  if (impact.activity_count > 0) {
    parts.push(
      `This also deletes its ${count(impact.activity_count, 'activity', 'activities')}, including its changes of stage.`,
    );
  }
  return parts.join(' ');
}
