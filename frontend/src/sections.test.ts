import { sections } from './sections';

describe('sections', () => {
  it('lists the five sections in order, starting at the dashboard', () => {
    expect(sections.map((s) => s.name)).toEqual([
      'Dashboard',
      'Organizations',
      'Contacts',
      'Deals',
      'Pipeline',
    ]);
    expect(sections[0].path).toBe('/');
  });
});
