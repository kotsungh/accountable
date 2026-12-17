import { searchRows } from './search';

const rows = [
  { name: 'Harbour Logistics', industry: 'Logistics', notes: 'Acme partner' },
  { name: 'Kestrel Pharmacies', industry: 'Healthcare', notes: null },
  { name: 'Acme Freight', industry: null, notes: null },
];
const fields = [(r: (typeof rows)[number]) => r.name, (r: (typeof rows)[number]) => r.industry];

describe('searchRows', () => {
  it('ignores case', () => {
    expect(searchRows(rows, 'HARBOUR', fields).map((r) => r.name)).toEqual(['Harbour Logistics']);
  });

  it('matches part of a word', () => {
    expect(searchRows(rows, 'harm', fields).map((r) => r.name)).toEqual(['Kestrel Pharmacies']);
    expect(searchRows(rows, 'logist', fields).map((r) => r.name)).toEqual(['Harbour Logistics']);
  });

  it('searches only the chosen columns', () => {
    expect(searchRows(rows, 'acme', fields).map((r) => r.name)).toEqual(['Acme Freight']);
    expect(searchRows(rows, 'partner', fields)).toEqual([]);
  });

  it('returns everything for an empty search', () => {
    expect(searchRows(rows, '', fields)).toHaveLength(3);
    expect(searchRows(rows, '   ', fields)).toHaveLength(3);
  });
});
