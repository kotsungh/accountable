import { Link } from 'react-router';
import { PageHeader } from '../components/PageHeader';

export function NotFoundPage({ what = 'page' }: { what?: string }) {
  return (
    <div className="page">
      <PageHeader title={`This ${what} doesn't exist`} />
      <p className="page-empty">It may have been deleted, or the address may be wrong.</p>
      <Link to="/">Go to the dashboard</Link>
    </div>
  );
}
