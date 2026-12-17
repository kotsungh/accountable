// Sample data and helpers shared by the three mockups.
// The companies and people are invented. "Today" is Wednesday, December 16, 2026.

window.M = (() => {
  const STAGES = [
    { key: 'new', name: 'New', color: '#06D6A0', tint: '#D7F8F0', ink: '#037D5D', wash: '#EBFBF7', prob: 10, open: true },
    { key: 'qualified', name: 'Qualified', color: '#FFC145', tint: '#FFF5E1', ink: '#946200', wash: '#FFFAF0', prob: 25, open: true },
    { key: 'proposal', name: 'Proposal', color: '#F78C6B', tint: '#FEEDE7', ink: '#C8380B', wash: '#FEF6F3', prob: 50, open: true },
    { key: 'negotiation', name: 'Negotiation', color: '#118AB2', tint: '#D9ECF3', ink: '#0E7191', wash: '#ECF6F9', prob: 75, open: true },
    { key: 'won', name: 'Won', color: '#073B4C', tint: '#073B4C', ink: '#FFFFFF', wash: '#EBEFF1', prob: 100, open: false },
    { key: 'lost', name: 'Lost', color: '#EF476F', tint: '#FCE2E8', ink: '#CD123F', wash: '#FEF0F3', prob: 0, open: false },
  ];
  const stage = (key) => STAGES.find((s) => s.key === key);

  const DEALS = [
    { name: 'Patient portal licences', org: 'Brightwater Clinics', contact: 'Priya Raman', stage: 'new', value: 36000, close: 'Mar 31, 2027' },
    { name: 'Route planning pilot', org: 'Northgate Freight', contact: 'Ethan Park', stage: 'new', value: 18500, close: 'Feb 26, 2027' },
    { name: 'POS onboarding', org: 'Calder & Finch Retail', contact: 'Daniel Ortiz', stage: 'new', value: 9000, close: 'Jan 29, 2027' },
    { name: 'Staff portal licences', org: 'Linden Grove Schools', contact: null, stage: 'new', value: 27000, close: 'Apr 15, 2027' },
    { name: 'Support contract', org: 'Orchard Lane Hotels', contact: 'Zoe Hart', stage: 'new', value: 14000, close: 'Mar 12, 2027' },

    { name: 'Warehouse licence expansion', org: 'Harbour Logistics', contact: 'Sam Adeyemi', stage: 'qualified', value: 64000, close: 'Feb 12, 2027' },
    { name: 'Site reporting onboarding', org: 'Stonebridge Builders', contact: 'Chris Doyle', stage: 'qualified', value: 22000, close: 'Jan 22, 2027' },
    { name: 'Compliance suite licences', org: 'Meridian Credit Union', contact: 'Elena Petrova', stage: 'qualified', value: 88000, close: 'Mar 5, 2027' },
    { name: 'Support renewal', org: 'Fernhill Manufacturing', contact: 'Nora Quinn', stage: 'qualified', value: 16500, close: 'Dec 4, 2026', late: true },
    { name: 'Inventory licences', org: 'Kestrel Pharmacies', contact: 'Aisha Karim', stage: 'qualified', value: 41000, close: 'Feb 19, 2027' },

    { name: 'Scheduling platform', org: 'Alder Health Group', contact: 'Olivia Chen', stage: 'proposal', value: 120000, close: 'Jan 29, 2027' },
    { name: 'Ecommerce onboarding', org: 'Blue Ridge Outfitters', contact: null, stage: 'proposal', value: 28000, close: 'Jan 15, 2027' },
    { name: 'Fleet licences, 25 seats', org: 'Granite Point Logistics', contact: 'Tom Okafor', stage: 'proposal', value: 47500, close: 'Dec 30, 2026' },
    { name: 'Annual licences', org: 'Juniper Academy', contact: 'Ben Foster', stage: 'proposal', value: 19000, close: 'Dec 10, 2026', late: true },
    { name: 'Onboarding and training', org: 'Copperline Manufacturing', contact: 'James Holt', stage: 'proposal', value: 33500, close: 'Jan 8, 2027' },

    { name: 'Store rollout', org: 'Ashford Retail Group', contact: 'Grace Lin', stage: 'negotiation', value: 145000, close: 'Dec 23, 2026' },
    { name: 'Booking suite', org: 'Westmark Hospitality', contact: 'Ruth Navarro', stage: 'negotiation', value: 96000, close: 'Dec 11, 2026', late: true },
    { name: 'Records licences, 40 seats', org: 'Pinecrest Medical', contact: 'Marcus Bell', stage: 'negotiation', value: 72000, close: 'Jan 15, 2027' },
    { name: 'Support renewal 2027', org: 'Harbour Logistics', contact: 'Sam Adeyemi', stage: 'negotiation', value: 38000, close: 'Dec 31, 2026' },

    { name: 'Support contract 2027', org: 'Calder & Finch Retail', contact: 'Daniel Ortiz', stage: 'won', value: 38000, close: 'Dec 8, 2026' },
    { name: 'Onboarding package', org: 'Alder Health Group', contact: 'Olivia Chen', stage: 'won', value: 72500, close: 'Nov 18, 2026' },
    { name: 'Project tracking licences', org: 'Stonebridge Builders', contact: 'Chris Doyle', stage: 'won', value: 45000, close: 'Oct 29, 2026' },
    { name: 'Pharmacy licences, 60 seats', org: 'Kestrel Pharmacies', contact: 'Aisha Karim', stage: 'won', value: 118000, close: 'Sep 24, 2026' },

    { name: 'Guest app licences', org: 'Orchard Lane Hotels', contact: 'Zoe Hart', stage: 'lost', value: 21000, close: 'Nov 25, 2026', reason: 'Budget moved to next year' },
    { name: 'Telematics integration', org: 'Northgate Freight', contact: 'Ethan Park', stage: 'lost', value: 54000, close: 'Oct 14, 2026', reason: 'Chose a cheaper supplier' },
  ];

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const REVENUE = [24000, 0, 68000, 12500, 0, 96000, 0, 31000, 118000, 45000, 72500, 38000];
  const WON = [1, 0, 1, 1, 0, 2, 0, 1, 1, 1, 1, 1];
  const LOST = [0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0];

  // Deals created in the last 12 months, counted at the furthest stage each one reached.
  const FUNNEL = [
    { stage: 'new', value: 1631500, deals: 35 },
    { stage: 'qualified', value: 1517500, deals: 29 },
    { stage: 'proposal', value: 1271000, deals: 23 },
    { stage: 'negotiation', value: 940000, deals: 16 },
    { stage: 'won', value: 505000, deals: 10 },
  ];

  const FOLLOWUPS = [
    { type: 'call', text: 'Send the revised quote', record: 'Records licences, 40 seats', sub: 'Pinecrest Medical', due: '7 days overdue', overdue: true },
    { type: 'call', text: 'Check in after the demo', record: 'Priya Raman', sub: 'Brightwater Clinics', due: '5 days overdue', overdue: true },
    { type: 'email', text: 'Chase the signed order form', record: 'Booking suite', sub: 'Westmark Hospitality', due: '2 days overdue', overdue: true },
    { type: 'meeting', text: 'Book the onboarding kickoff', record: 'Support contract 2027', sub: 'Calder & Finch Retail', due: '1 day overdue', overdue: true },
    { type: 'call', text: 'Confirm the seat count', record: 'Fleet licences, 25 seats', sub: 'Granite Point Logistics', due: 'Due today' },
    { type: 'meeting', text: 'Pricing review with their finance team', record: 'Store rollout', sub: 'Ashford Retail Group', due: 'Due tomorrow' },
    { type: 'email', text: 'Send the credit union case study', record: 'Compliance suite licences', sub: 'Meridian Credit Union', due: 'Due Fri, Dec 18' },
    { type: 'call', text: 'Intro call', record: 'Hannah Whitfield', sub: 'Lead, no organization', due: 'Due Mon, Dec 21' },
    { type: 'note', text: 'Draft the renewal terms', record: 'Support renewal 2027', sub: 'Harbour Logistics', due: 'Due Tue, Dec 22' },
    { type: 'email', text: 'Follow up on the proposal', record: 'Scheduling platform', sub: 'Alder Health Group', due: 'Due Wed, Dec 23' },
  ];

  const RECENT = [
    { type: 'stage', text: 'Moved from Proposal to Negotiation', record: 'Store rollout', when: '2 hours ago' },
    { type: 'call', text: 'Walked Grace through the rollout timeline', record: 'Store rollout', when: '3 hours ago' },
    { type: 'email', text: 'Sent the proposal and price sheet', record: 'Onboarding and training', when: 'Yesterday' },
    { type: 'meeting', text: 'Product demo for the operations team', record: 'Fleet licences, 25 seats', when: 'Dec 14' },
    { type: 'note', text: 'Budget signed off for Q1, wants to start in January', record: 'Scheduling platform', when: 'Dec 11' },
    { type: 'call', text: 'Asked about adding 15 more seats', record: 'Aisha Karim', when: 'Dec 10' },
    { type: 'status', text: 'Status changed from Qualified to Customer', record: 'Daniel Ortiz', when: 'Dec 8' },
    { type: 'stage', text: 'Moved from Negotiation to Won', record: 'Support contract 2027', when: 'Dec 8' },
    { type: 'email', text: 'Sent the onboarding checklist', record: 'Daniel Ortiz', when: 'Dec 7' },
    { type: 'stage', text: 'Moved from Qualified to Proposal', record: 'Annual licences', when: 'Dec 4' },
  ];

  const ICON_PATHS = {
    note: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M16 13H8"/><path d="M16 17H8"/>',
    call: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.9.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
    email: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-9 5.7a2 2 0 0 1-2 0L2 7"/>',
    meeting: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9"/><path d="M16 3.1a4 4 0 0 1 0 7.8"/>',
    stage: '<path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/>',
    status: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="m16 11 2 2 4-4"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M5 21v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  };
  const icon = (name, size = 16, stroke = 1.75) =>
    `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name]}</svg>`;

  const TYPE_LABEL = { note: 'Note', call: 'Call', email: 'Email', meeting: 'Meeting', stage: 'Stage change', status: 'Status change' };

  const money = (n) => '$' + n.toLocaleString('en-US');
  const moneyShort = (n) => {
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(2).replace(/\.?0+$/, '') + 'M';
    if (n >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return '$' + n;
  };

  const dealsIn = (key) => DEALS.filter((d) => d.stage === key);
  const total = (list) => list.reduce((a, d) => a + d.value, 0);
  const expected = (list) => list.reduce((a, d) => a + (d.value * stage(d.stage).prob) / 100, 0);
  const open = DEALS.filter((d) => stage(d.stage).open);

  const SUMMARY = {
    openValue: total(open),
    openCount: open.length,
    expected: expected(open),
    wonThisMonth: 38000,
    wonThisMonthCount: 1,
    winRate: Math.round((10 / 16) * 100),
    wonYear: REVENUE.reduce((a, b) => a + b, 0),
  };

  // A rectangle with its top corners rounded, anchored to the baseline.
  const topRounded = (x, y, w, h, r) => {
    r = Math.min(r, h, w / 2);
    return `M${x} ${y + h}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h}Z`;
  };

  // Line chart: one series, straight segments, points with a surface ring.
  function lineChart(o) {
    const pl = o.padL ?? 56, pr = o.padR ?? 20, pt = o.padT ?? 28, pb = o.padB ?? 30;
    const iw = o.w - pl - pr, ih = o.h - pt - pb;
    const max = o.ticks[o.ticks.length - 1];
    const x = (i) => pl + (iw * i) / (o.values.length - 1);
    const y = (v) => pt + ih - (v / max) * ih;
    let s = `<svg viewBox="0 0 ${o.w} ${o.h}" width="100%" role="img" aria-label="${o.label}">`;
    o.ticks.forEach((t) => {
      s += `<line x1="${pl}" x2="${o.w - pr}" y1="${y(t)}" y2="${y(t)}" stroke="${o.grid}" stroke-width="1"/>`;
      s += `<text x="${pl - 12}" y="${y(t) + 4}" text-anchor="end" class="tick">${o.fmtTick(t)}</text>`;
    });
    o.labels.forEach((l, i) => (s += `<text x="${x(i)}" y="${o.h - 8}" text-anchor="middle" class="tick">${l}</text>`));
    const pts = o.values.map((v, i) => [x(i), y(v)]);
    const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    if (o.area) s += `<path d="${d} L${x(o.values.length - 1)} ${y(0)} L${x(0)} ${y(0)} Z" fill="${o.color}" opacity="${o.area}"/>`;
    s += `<path d="${d}" fill="none" stroke="${o.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    if (o.hover != null) {
      const i = o.hover;
      s += `<line x1="${x(i)}" x2="${x(i)}" y1="${pt}" y2="${pt + ih}" stroke="${o.crosshair || o.color}" stroke-width="1" stroke-dasharray="3 3"/>`;
    }
    pts.forEach((p, i) => {
      s += `<circle cx="${p[0]}" cy="${p[1]}" r="${i === o.hover ? 6 : 4}" fill="${o.color}" stroke="${o.ring}" stroke-width="2"><title>${o.labels[i]}: ${o.fmtLabel(o.values[i])}</title></circle>`;
    });
    (o.annotate || []).forEach((i) => {
      const last = i === o.values.length - 1;
      // The last point's label goes below it and to the left, clear of the line coming in.
      s += `<text x="${x(i) + (last ? 2 : 0)}" y="${y(o.values[i]) + (last ? 24 : -14)}" text-anchor="${last ? 'end' : 'middle'}" class="dlabel">${o.fmtLabel(o.values[i])}</text>`;
    });
    s += '</svg>';
    return { svg: s, x, y };
  }

  // Grouped bar chart: series side by side, 2px gap, rounded data ends.
  function barChart(o) {
    const pl = o.padL ?? 32, pr = o.padR ?? 8, pt = o.padT ?? 16, pb = o.padB ?? 30;
    const iw = o.w - pl - pr, ih = o.h - pt - pb;
    const max = o.ticks[o.ticks.length - 1];
    const n = o.labels.length, k = o.series.length;
    const gw = iw / n;
    const bw = Math.min(o.barW ?? 10, (gw - 6 - (k - 1) * 2) / k);
    const y = (v) => pt + ih - (v / max) * ih;
    let s = `<svg viewBox="0 0 ${o.w} ${o.h}" width="100%" role="img" aria-label="${o.label}">`;
    o.ticks.forEach((t) => {
      s += `<line x1="${pl}" x2="${o.w - pr}" y1="${y(t)}" y2="${y(t)}" stroke="${o.grid}" stroke-width="1"/>`;
      s += `<text x="${pl - 10}" y="${y(t) + 4}" text-anchor="end" class="tick">${t}</text>`;
    });
    o.labels.forEach((l, i) => {
      const gx = pl + gw * i;
      const start = gx + (gw - (k * bw + (k - 1) * 2)) / 2;
      o.series.forEach((ser, j) => {
        const v = ser.values[i];
        if (!v) return;
        const h = (v / max) * ih;
        s += `<path d="${topRounded(start + j * (bw + 2), y(v), bw, h, 4)}" fill="${ser.color}"><title>${l}: ${v} ${ser.name.toLowerCase()}</title></path>`;
      });
      s += `<text x="${gx + gw / 2}" y="${o.h - 8}" text-anchor="middle" class="tick">${l}</text>`;
    });
    return s + '</svg>';
  }

  // A pipeline card. Each mockup styles the same markup its own way.
  function card(d, opts = {}) {
    const st = stage(d.stage);
    const contact = d.contact
      ? `<span class="who">${icon('user', 13)}${d.contact}</span>`
      : `<span class="who none">No main contact</span>`;
    const late = d.late ? `<span class="badge late">Late</span>` : '';
    const reason = d.reason ? `<p class="reason">${d.reason}</p>` : '';
    const dateLabel = d.stage === 'won' ? 'Won ' : d.stage === 'lost' ? 'Lost ' : '';
    return `<article class="card${d.late ? ' is-late' : ''}${opts.cls ? ' ' + opts.cls : ''}" tabindex="0" aria-label="${d.name}, ${d.org}">
      <div class="card-top"><h4>${d.name}</h4><button class="more" aria-label="Move ${d.name}">${icon('more', 16)}</button></div>
      <p class="org">${d.org}</p>
      <div class="card-mid">${contact}${late}</div>
      ${reason}
      <div class="card-foot"><span class="num value">${money(d.value)}</span><span class="num date${d.late ? ' late-text' : ''}">${dateLabel}${d.close.replace(/, \d{4}$/, (m) => (d.stage === 'won' || d.stage === 'lost' ? '' : m))}</span></div>
      ${opts.meter ? `<div class="meter" aria-hidden="true"><span style="width:${st.prob}%;background:${st.color}"></span></div>` : ''}
    </article>`;
  }

  return { STAGES, stage, DEALS, MONTHS, REVENUE, WON, LOST, FUNNEL, FOLLOWUPS, RECENT, icon, TYPE_LABEL, money, moneyShort, dealsIn, total, expected, SUMMARY, lineChart, barChart, card };
})();
