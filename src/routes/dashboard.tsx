import { createFileRoute, Link } from '@tanstack/react-router';
import { Bell } from 'lucide-react';
import { head } from '@/lib/civic';
import { useMySpace } from '@/lib/my-space';
import { PageHeading, StatCards, IssueCards, EmptyIssues } from '@/components/civic-ui';
import { SignInPrompt } from '@/components/sign-in-prompt';
export const Route = createFileRoute('/dashboard')({ head: () => head('My dashboard'), component: Dashboard });
function Dashboard() {
  const { signedIn, user, data, isLoading, error } = useMySpace();
  if (!signedIn) return <SignInPrompt title="Your reports in one place" />;
  const name = data?.profile?.display_name || user?.name || 'neighbor';
  return <><PageHeading eyebrow="YOUR SPACE" title={`Welcome, ${name.split(' ')[0]}`} description="Follow your reports and the latest updates."/>
  {isLoading ? <p className="loading-text">Loading your dashboard…</p> : error ? <p className="form-error">Your dashboard could not be loaded. Please refresh.</p> : data && <>
    {data.isAdmin && <Link to="/admin" className="admin-banner">You have administrator access. Open administration →</Link>}
    {data.profile && !data.profile.is_active && <p className="form-error">Your account is suspended. You can view reports but cannot submit or support them.</p>}
    <StatCards issues={data.complaints} connected/>
    <div className="content-columns"><section className="panel"><div className="panel-heading"><h2>My recent reports</h2></div>{data.complaints.length ? <IssueCards issues={data.complaints.slice(0, 6)}/> : <EmptyIssues title="No reports yet" text="When you report an issue, you can follow it here."/>}</section>
    <section className="panel"><div className="panel-heading"><h2>Recent notifications</h2><Link className="text-link" to="/notifications">View all</Link></div>{data.notifications.length ? data.notifications.slice(0, 5).map(n => <div className="notification-item compact" key={n.id}><Bell size={16}/><div><h3>{n.title}</h3><p>{n.message}</p></div></div>) : <p className="muted-text">No notifications yet.</p>}</section></div></>}</>;
}
