import type { ComponentType } from 'react';
import { ContactPage } from './crm/pages/ContactPage';
import { ContactsPage } from './crm/pages/ContactsPage';
import { DealPage } from './crm/pages/DealPage';
import { DealsPage } from './crm/pages/DealsPage';
import { OrganizationPage } from './crm/pages/OrganizationPage';
import { OrganizationsPage } from './crm/pages/OrganizationsPage';
import { PipelinePage } from './crm/pipeline/PipelinePage';
import { DashboardPage } from './pages/DashboardPage';

export type Section = {
  /** The name in the top bar and the page heading. */
  name: string;
  /** The address of the section's main page. */
  path: string;
  page: ComponentType;
  /** The page for one record, at `${path}/:id`. */
  recordPage?: ComponentType;
};

/** The one list of sections. The top bar, the routes and the layout test all read it. */
export const sections: Section[] = [
  { name: 'Dashboard', path: '/', page: DashboardPage },
  {
    name: 'Organizations',
    path: '/organizations',
    page: OrganizationsPage,
    recordPage: OrganizationPage,
  },
  { name: 'Contacts', path: '/contacts', page: ContactsPage, recordPage: ContactPage },
  { name: 'Deals', path: '/deals', page: DealsPage, recordPage: DealPage },
  { name: 'Pipeline', path: '/pipeline', page: PipelinePage },
];
