# Dashboard

Part of the spec. [`docs/spec.md`](../spec.md) is the summary of the whole product, with the index of every area file.

The landing page: how sales are going at a glance, and the follow-ups that need doing.

## Decisions

- The funnel counts each deal at the furthest stage it has reached. A deal lost at Proposal still counts at New, Qualified and Proposal.

## Figures

The dashboard also uses the deal figures in [deals.md](deals.md), Figures (open deal, expected revenue, late deal), and the follow-up figures in [activities.md](activities.md), Figures.

- **Revenue won in a month:** the total value of won deals whose close date falls in that month.
- **Win rate:** deals won divided by deals won or lost, counting deals with a close date in the last 12 months.

## Screen

The dashboard shows how sales are going at a glance, and what needs doing next. From top to bottom:

1. **Four headline figures:**
   - Open pipeline: its total value and number of deals.
   - Expected revenue: weighted by probability.
   - Won this month: revenue and number of deals.
   - Win rate: over the last 12 months.
2. **Revenue won**, a line chart covering the last 12 months, including this one. Hovering or focusing a month shows its revenue and number of deals won.
3. **Deals won and lost**, a bar chart by month over the same 12 months, with won and lost bars side by side.
4. **Open pipeline by stage**, the pipeline visual: one bar split into the four open stages, each part's length showing its share of the open value, with 2 pixels between parts. Under the bar, a small table lists each stage with its color dot, number of deals, value and expected revenue, then the totals. Clicking a stage opens the pipeline.
5. **Sales funnel**, for deals created in the last 12 months: New, Qualified, Proposal, Negotiation and Won. Each stage has a bar from the left, its length showing the value that reached it, labeled with the value in short form, such as "$1.52M", and its share of New. The stage name and number of deals sit to the left.
6. **Follow-ups**: overdue ones first, then those due in the next 7 days, each in date order. Each row has a round "Mark done" checkbox, the type's icon, the description, and the contact or deal it's on, as a link, followed by its organization's name, or "no organization". On the right is a calendar icon and when it's due, such as "3 days overdue" in Raspberry text or "Due tomorrow" in Cerulean text. A done row leaves the list. When there are none, it says "No follow-ups due this week."
7. **Recent activity**: the 10 latest entries, logged or written by Accountable, that have already happened. They're shown as a timeline, with each entry's icon joined to the next by a line. Each entry shows the text, the record, who added it and the time, such as "Maria Lopez, 2 hours ago". Entries from the sample data show "Sample data". An entry Accountable wrote has its icon in the color of the stage the deal moved to, and its text in muted ink.

The arrangement, as in mockup B:

- **The Midnight panel**, full width, with rounded corners. It holds the four headline figures in a row, and under them the revenue chart, also full width. The figures are white, their labels Sea Mist and their notes `#9FB6BD`. It stays Midnight in dark mode.
- **A row of three panels:** deals won and lost, open pipeline by stage, and the sales funnel. Panels are white in light mode and black in dark mode.
- **A row of two panels:** follow-ups and recent activity.

At 1920 pixels the arrangement stays the same, and the panels and charts grow wider.

Charts use Recharts with its keyboard layer turned on, so a month can be reached with the arrow keys. Each chart has a short text summary for screen readers, such as "Revenue won, last 12 months: highest in October, $182,000".

How charts look is in [look-and-feel.md](look-and-feel.md), Charts.

## API

The API's conventions are in [platform.md](platform.md), API. Every request needs the person to be signed in ([sign-in.md](sign-in.md), API).

| Request | What it does |
|---|---|
| `GET /api/dashboard` | Every dashboard figure, worked out in SQL |
