import { Plus } from 'lucide-react';
import { useState, type ComponentType } from 'react';
import { Button } from '../components/Button';
import { PageHeader } from '../components/PageHeader';
import { CrmDashboard } from '../crm/dashboard/CrmDashboard';
import { DealFormDialog } from '../crm/forms/DealForm';
import { formatDayLong } from '../lib/format';
import { useDocumentTitle } from '../lib/useDocumentTitle';

/** Each area's sections of the dashboard, in order. A later area, such as invoices, adds its own. */
const AREA_SECTIONS: ComponentType[] = [CrmDashboard];

/** The dashboard's frame: the heading, then each area's sections. */
export function DashboardPage() {
  useDocumentTitle('Dashboard');
  const [adding, setAdding] = useState(false);
  return (
    <div className="page">
      <PageHeader
        title="Dashboard"
        subtitle={formatDayLong(new Date())}
        actions={
          <Button
            variant="primary"
            icon={<Plus size={16} aria-hidden="true" />}
            onClick={() => setAdding(true)}
          >
            New deal
          </Button>
        }
      />
      {AREA_SECTIONS.map((Section, i) => (
        <Section key={i} />
      ))}
      <DealFormDialog open={adding} onOpenChange={setAdding} />
    </div>
  );
}
