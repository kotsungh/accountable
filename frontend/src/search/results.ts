import { stageLabel } from '../crm/stages';
import type { SearchResults } from './api';

export type Kind = 'organization' | 'contact' | 'deal';

/** One match as the list shows it: its name, its second line and where it opens. */
export type Match = { key: string; kind: Kind; name: string; detail: string; to: string };

export type Group = { kind: Kind; heading: string; total: number; matches: Match[] };

function joined(...parts: (string | null)[]): string {
  return parts.filter(Boolean).join(' · ');
}

/** The groups in the spec's order: Organizations, Contacts, Deals. Groups with no match are left out. */
export function groupsOf(results: SearchResults): Group[] {
  const groups: Group[] = [
    {
      kind: 'organization',
      heading: 'Organizations',
      total: results.organizations.total,
      matches: results.organizations.matches.map((o) => ({
        key: `organization-${o.id}`,
        kind: 'organization',
        name: o.name,
        detail: joined(o.industry),
        to: `/organizations/${o.id}`,
      })),
    },
    {
      kind: 'contact',
      heading: 'Contacts',
      total: results.contacts.total,
      matches: results.contacts.matches.map((c) => ({
        key: `contact-${c.id}`,
        kind: 'contact',
        name: c.name,
        detail: joined(c.job_title, c.organization_name),
        to: `/contacts/${c.id}`,
      })),
    },
    {
      kind: 'deal',
      heading: 'Deals',
      total: results.deals.total,
      matches: results.deals.matches.map((d) => ({
        key: `deal-${d.id}`,
        kind: 'deal',
        name: d.name,
        detail: joined(d.organization_name, stageLabel(d.stage)),
        to: `/deals/${d.id}`,
      })),
    },
  ];
  return groups.filter((group) => group.total > 0);
}

/** "17 matches", for screen readers. */
export function matchCount(groups: Group[]): string {
  const total = groups.reduce((sum, group) => sum + group.total, 0);
  if (total === 0) return 'No matches';
  return total === 1 ? '1 match' : `${total.toLocaleString('en-US')} matches`;
}

/** The name split around the first place the text appears, ignoring case. */
export function splitAtMatch(name: string, text: string): [string, string, string] {
  const at = name.toLowerCase().indexOf(text.toLowerCase());
  if (!text || at < 0) return [name, '', ''];
  return [name.slice(0, at), name.slice(at, at + text.length), name.slice(at + text.length)];
}
