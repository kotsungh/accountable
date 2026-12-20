import {
  dollarsToCents,
  formatDate,
  formatDateRange,
  formatDue,
  formatMoney,
  formatMoneyShort,
  formatRelative,
  formatTime,
  websiteHref,
} from './format';

describe('money', () => {
  it('shows cents as whole dollars with the currency', () => {
    expect(formatMoney(4_800_000)).toBe('$48,000');
    expect(formatMoney(0)).toBe('$0');
    expect(formatMoney(15_000_000_000)).toBe('$150,000,000');
  });

  it('shortens headline figures', () => {
    expect(formatMoneyShort(152_000_000)).toBe('$1.52M');
    expect(formatMoneyShort(93_500_000)).toBe('$935K');
    expect(formatMoneyShort(4_800_000)).toBe('$48K');
  });

  it('turns whole dollars into cents', () => {
    expect(dollarsToCents(48_000)).toBe(4_800_000);
    expect(dollarsToCents(0)).toBe(0);
  });
});

describe('dates and times', () => {
  it('reads plain dates as local dates', () => {
    expect(formatDate('2027-01-12')).toBe('Jan 12, 2027');
    expect(formatDate('2026-12-31')).toBe('Dec 31, 2026');
  });

  it('names the year once in a range within one year, and both years across two', () => {
    expect(formatDateRange('2026-12-01', '2026-12-31')).toBe('Dec 1 to Dec 31, 2026');
    expect(formatDateRange('2026-12-01', '2027-01-31')).toBe('Dec 1, 2026 to Jan 31, 2027');
  });

  it('shows times with AM and PM', () => {
    expect(formatTime(new Date(2026, 11, 16, 14, 30))).toBe('2:30 PM');
    expect(formatTime(new Date(2026, 11, 16, 9, 5))).toBe('9:05 AM');
  });

  it('shows recent times in words', () => {
    const now = new Date(2026, 11, 16, 15, 0);
    expect(formatRelative(new Date(2026, 11, 16, 13, 0), now)).toBe('2 hours ago');
    expect(formatRelative(new Date(2026, 11, 16, 14, 59, 40), now)).toBe('Just now');
    expect(formatRelative(new Date(2026, 11, 16, 14, 35), now)).toBe('25 minutes ago');
    expect(formatRelative(new Date(2026, 11, 15, 23, 0), now)).toBe('Yesterday');
    expect(formatRelative(new Date(2026, 11, 14, 10, 0), now)).toBe('Dec 14');
    expect(formatRelative(new Date(2025, 10, 3, 10, 0), now)).toBe('Nov 3, 2025');
  });
});

describe('when a follow-up is due', () => {
  const today = new Date(2026, 11, 16, 9, 0); // a Wednesday

  it('counts the days overdue', () => {
    expect(formatDue('2026-12-13', today)).toBe('3 days overdue');
    expect(formatDue('2026-12-15', today)).toBe('1 day overdue');
  });

  it('says today and tomorrow', () => {
    expect(formatDue('2026-12-16', today)).toBe('Due today');
    expect(formatDue('2026-12-17', today)).toBe('Due tomorrow');
  });

  it('names the day after that', () => {
    expect(formatDue('2026-12-18', today)).toBe('Due Fri, Dec 18');
    expect(formatDue('2027-01-04', today)).toBe('Due Mon, Jan 4, 2027');
  });
});

describe('websites', () => {
  it('adds https:// only when missing', () => {
    expect(websiteHref('harbourlogistics.example')).toBe('https://harbourlogistics.example');
    expect(websiteHref('http://a.example')).toBe('http://a.example');
  });
});
