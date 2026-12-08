import { createFileRoute, Link } from '@tanstack/react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Bell } from 'lucide-react';
import { head } from '@/lib/civic';
import { markNotificationRead } from '@/lib/civic.functions';
import { useMySpace } from '@/lib/my-space';
import { PageHeading } from '@/components/civic-ui';
import { SignInPrompt } from '@/components/sign-in-prompt';
export const Route = createFileRoute('/notifications')({ head: () => head('Notifications'), component: Notifications });
function Notifications() {
  const { signedIn, data, isLoading } = useMySpace(); const qc = useQueryClient(); const fn = useServerFn(markNotificationRead);
  const m = useMutation({ mutationFn: (id?: string) => fn({ data: id ? { id } : {} }), onSuccess: () => qc.invalidateQueries({ queryKey: ['my-space'] }) });
  if (!signedIn) return <SignInPrompt title="Sign in to see updates" callbackURL="/notifications"/>;
  const unread = data?.notifications.filter(n => !n.isRead).length ?? 0;
  return <><PageHeading eyebrow="STAY IN THE LOOP" title="Notifications" description="Updates about your reports appear here." action={false}/>
  <section className="panel">{unread > 0 && <div className="panel-heading"><span className="section-caption">{unread} unread</span><button className="button secondary" disabled={m.isPending} onClick={() => m.mutate(undefined)}>Mark all as read</button></div>}
  {isLoading ? <p className="loading-text">Loading…</p> : data?.notifications.length ? data.notifications.map(n => <div className={`notification-item ${n.isRead ? 'read' : ''}`} key={n.id}><span className="empty-icon small"><Bell size={17}/></span><div><h3>{n.title}</h3><p>{n.message}</p><small className="muted-text">{new Date(n.createdAt).toLocaleString()}{n.complaintId && <> · <Link to="/issues/$id" params={{ id: n.complaintId }} className="text-link">View report</Link></>}</small></div>{!n.isRead && <button className="button secondary" disabled={m.isPending} onClick={() => m.mutate(n.id)}>Mark as read</button>}</div>) : <p className="muted-text">No notifications yet.</p>}</section></>;
}
