import { useAuth } from '../lib/auth';
import { StudentReportView } from './Reports';
import { StudentAttendanceView, StudentPerformanceView } from './Students';

/** pages for a signed-in student – the server only ever returns their own data */
const Head = ({ title, sub }: { title: string; sub: string }) => <div className="page-head"><div><h2>{title}</h2><p>{sub}</p></div></div>;

export function MyAttendance() {
  const { user } = useAuth();
  return <><Head title="My attendance" sub="Your class attendance over the last 12 months." /><StudentAttendanceView id={user!.refId} /></>;
}
export function MyPerformance() {
  const { user } = useAuth();
  return <><Head title="My performance" sub="Assessment scores, skills and coach feedback." /><StudentPerformanceView id={user!.refId} /></>;
}
export function MyReport() {
  const { user } = useAuth();
  return <><Head title="Monthly report" sub="Pick a month to see your summary." /><StudentReportView id={user!.refId} /></>;
}
