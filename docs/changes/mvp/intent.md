# Intent: the Accountable MVP

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Proposed outcome

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. This first version, the MVP, is a complete sales CRM for one person, running on their own computer. Think of it as a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

### Five sections

- **Dashboard**, the landing page: how sales are going at a glance. Deals won and revenue won month by month, the open pipeline and its expected revenue (each deal's value times its probability of close), a sales funnel showing how much value reaches each stage, recent activity, and the follow-ups that are overdue or due in the next 7 days. It should be visually stunning, with at least a line chart, a bar chart and a visual of the pipeline. Which figures each one shows, and how, is the designer's call.
- **Organizations**: the companies we do business with. Open one to see its contacts and deals.
- **Contacts**: the people we deal with, including leads and customers, with a filter by status. Open one to see their organization and a timeline of everything that has happened with them, including on the deals where they're the main contact.
- **Deals**: the potential sales, with each one's stage, value and close date. Open one to see its details and its timeline. A deal still open after its expected close date stands out, in the table and on its pipeline card.
- **Pipeline**: the deals as cards on a board, one column per stage. Drag a card to another column to change the deal's stage, or within a column to change its place; a card can be dropped anywhere in a column, and it stays where it was dropped. A new deal can be added straight into a column, at that stage. The board shows the total value and expected revenue of the deals still open, each column shows its own, and the figures change as soon as a card moves.

Every table has a search box, columns you can sort by clicking their headings, a way to add a new record, and edit and delete on each row. That's how we add a new deal, a new lead or a new customer. Deleting asks first, and says what will happen to the records linked to the one being deleted, and how many there are:

- Deleting an organization deletes its deals and their activities. Its contacts stay, with no organization.
- Deleting a contact deletes the activities logged on them. Their deals stay, with no main contact.
- Deleting a deal deletes its activities, including its changes of stage.

From any contact or deal you can log an activity (a note, call, email or meeting) and give it a follow-up date. A follow-up shows on the dashboard as a task until it's marked done, on the dashboard or in its timeline: as overdue once its date has passed, or as upcoming when it's due in the next 7 days. Activities can be edited and deleted too. When a deal moves to another stage, including Won or Lost, an entry such as "Moved from Proposal to Negotiation" appears in its timeline and in the dashboard's recent activity by itself. When a deal is won, its main contact becomes a customer if they weren't one already, and an entry such as "Status changed from Lead to Customer" appears in their timeline. These entries that Accountable writes itself can't be edited or deleted.

A contact's timeline shows the activities logged on them, and also the activities and changes of stage on the deals where they're the main contact, each saying which deal it's on.

### Four kinds of record

- **Organization**: a company we do business with. Name, website, industry and notes. An organization has many contacts and many deals.
- **Contact**: a person we deal with. Name, email, phone, job title, notes, the organization they belong to, and a status (lead, qualified or customer). The organization is optional, for someone such as a freelancer or a new lead whose company isn't known yet. A lead is a contact with the lead status, so there's no separate list of leads.
- **Deal**: a potential sale. Name, the organization it is with, its main contact, its stage (New, Qualified, Proposal, Negotiation, Won or Lost), its value in US dollars, its probability of close, its expected or actual close date, notes, and for a lost deal the reason it was lost. Every deal has an organization; the main contact is optional.
  - Each stage has a usual probability of close: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100% and Lost 0%. A deal takes its new stage's probability when it moves; a probability set by hand is kept until the stage changes.
  - When a deal moves to Won or Lost, its close date becomes that day. It can still be edited afterwards.
  - Moving a deal to Lost, including by dragging its card on the pipeline, asks for the reason it was lost. The reason can be left blank, and the deal moves to Lost either way. The reason shows on the deal and in its timeline.
- **Activity**: something that happened, or needs to happen, with a contact or deal. Type (note, call, email or meeting), the contact or deal it relates to, a description and when it happened, and optionally a follow-up date and whether it's done.

### Sample data

Accountable comes with realistic sample data, so every screen looks alive the first time it starts. It's the data of a small company that sells business software and services to other businesses: software licences, onboarding and support contracts, with deals worth about $5,000 to $150,000. There are about 15 organizations across several industries, 45 contacts at every status, 35 deals at every stage (including deals won and lost over the past 12 months, some lost ones with a reason, deals expected to close in the months ahead and a few running late), and 100 activities of every type, with some follow-ups due in the next 7 days and some overdue.

### Look and feel

The look follows Accountable's brand guidelines, which take priority over any general design guidance. The MVP is light mode, designed for a laptop or desktop screen, from a 1280-pixel-wide laptop window to a 1920-pixel-wide desktop. Every action works with the keyboard as well as the mouse, including moving a deal to another stage or place on the pipeline.

## Affected users and systems

- One salesperson at a small company that sells business software and services to other businesses, using Accountable on their own computer every day. The rest of the sales team joins later.
- No other systems are involved yet.

## Constraints

- The technology in `docs/TECH_STACK.md`.
- It runs locally with one documented command that works on Mac, Linux and Windows, and needs no internet connection to use.
- It works in the current version of Google Chrome. Other browsers come later.
- It stays quick in real use, not just with the sample data: with a few thousand of each kind of record, pages open and searches answer in under a second.
- Every change is kept: it's still there after a browser refresh, and every time the app starts it shows every change made before.
- One documented command resets the data to the sample data, to start again from scratch. It asks first: it warns that every change will be lost and waits for you to type "yes".
- Not in the MVP: sign-in, user accounts or several users; a dark mode or a layout for phones; browsers other than Chrome; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## Success criteria

1. Someone non-technical can start Accountable with the one documented command, open it in a browser and land on the dashboard, with sample data on every screen.
2. Organizations, contacts (leads, qualified contacts and customers) and deals can each be added, found by searching, sorted, edited and deleted from their tables, and every change is still there after a refresh and after a restart. Deleting asks first, says what will happen to the linked records, and then does exactly that. The reset command asks first, then brings back the sample data.
3. Contacts can be filtered by status, and each record's page shows the records it's linked to. A deal can't be saved without an organization, but a contact can, and so can a deal without a main contact.
4. Dragging a deal to another column on the pipeline changes its stage and its probability of close to that stage's usual one, and the deals list shows both. Moving a deal to Won or Lost sets its close date to that day, and moving it to Lost asks for a reason that can be left blank. A card dropped anywhere in a column, including higher or lower in its own column, stays there after a refresh. The board's and the columns' totals and expected revenue change as soon as the card moves. A deal added in a column starts at that stage, and late deals stand out.
5. An activity or follow-up of any type logged on a contact or deal appears in its timeline, newest first, and so does an entry for each change of stage. A contact's timeline also shows what happens on the deals where they're the main contact. Follow-ups show on the dashboard as overdue, or as upcoming in the next 7 days, until they're marked done.
6. The dashboard's figures match the data, and they reflect a deal marked won or a new follow-up. Marking a deal won also makes its main contact a customer, and their timeline says so.
7. Every screen is sharp, modern and professional, and follows the brand, checked by eye in a 1280-pixel-wide window and a 1920-pixel-wide one. The dashboard is visually stunning, with a line chart, a bar chart and a visual of the pipeline.
8. Every action can be done with the keyboard alone, including moving a deal to another stage or place on the pipeline.
9. It works in the current Google Chrome. With a few thousand of each kind of record, pages open and searches answer in under a second.
10. Before it's called done, someone has used it end to end in a real browser, the way a salesperson would: every section and every action above, each screen checked by eye, with no errors in the browser's console. Passing tests is necessary, but it isn't enough.

## Open questions

- Sign-in, several people sharing the same data, and a record of who did what are for a later intent.
- Making Accountable available to people beyond the computer it runs on is for later too.
