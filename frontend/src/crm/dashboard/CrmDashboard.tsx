import { useDashboard } from '../api';
import { QueryState } from '../components/QueryState';
import { FollowUps } from './FollowUps';
import { HeadlinePanel } from './HeadlinePanel';
import { PipelineByStage } from './PipelineByStage';
import { RecentActivity } from './RecentActivity';
import { SalesFunnel } from './SalesFunnel';
import { WonLostChart } from './WonLostChart';

/** The CRM's sections of the dashboard, laid out as mockup B. */
export function CrmDashboard() {
  const query = useDashboard();
  return (
    <QueryState query={query}>
      {(data) => (
        <div className="dashboard">
          <HeadlinePanel data={data} />
          <div className="dashboard__row dashboard__row--three">
            <WonLostChart data={data} />
            <PipelineByStage data={data} />
            <SalesFunnel data={data} />
          </div>
          <div className="dashboard__row dashboard__row--two">
            <FollowUps data={data} />
            <RecentActivity data={data} />
          </div>
        </div>
      )}
    </QueryState>
  );
}
