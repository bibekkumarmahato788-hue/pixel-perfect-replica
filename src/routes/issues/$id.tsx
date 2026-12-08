import { createFileRoute, ClientOnly, Link, notFound, useRouter, type ErrorComponentProps } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { lazy, Suspense } from 'react';
import { ArrowUp, CalendarDays, MapPin, Users } from 'lucide-react';
import { toast } from 'sonner';
import { complaintOptions } from '@/lib/queries';
import { getMyVote, toggleVote } from '@/lib/civic.functions';
import { lovable } from '@/integrations/lovable-client';
const MapView = lazy(() => import('@/components/community-map'));
const flow = ['Submitted', 'Under Review', 'In Progress', 'Resolved'];
export const Route = createFileRoute('/issues/$id')({
  loader: async ({ context, params }) => { const c = await context.queryClient.ensureQueryData(complaintOptions(params.id.toUpperCase())); if (!c) throw notFound(); return { title: c.title, description: c.description, image: c.imageUrl }; },
  head: ({ loaderData }) => ({ meta: loaderData ? [{ title: `${loaderData.title} · CivicConnect` }, { name: 'description', content: loaderData.description.slice(0, 155) }, { property: 'og:title', content: loaderData.title }, { property: 'og:description', content: loaderData.description.slice(0, 155) }, { property: 'og:type', content: 'article' }, { name: 'twitter:card', content: 'summary_large_image' }] : [{ title: 'Report · CivicConnect' }, { name: 'robots', content: 'noindex' }] }),
  component: Detail,
  notFoundComponent: () => <section className="panel empty-state"><h3>Report not found</h3><p>This report doesn’t exist or isn’t publicly visible.</p><Link to="/explore" className="text-link">Explore community issues</Link></section>,
  errorComponent: DetailError,
});
function DetailError({ error, reset }: ErrorComponentProps) { const router = useRouter(); return <section className="panel empty-state"><h3>This report didn’t load</h3><p>{error instanceof Error ? 'Please try again.' : ''}</p><button className="button primary" onClick={() => { void router.invalidate(); reset(); }}>Try again</button></section>; }
function Detail() {
  const { id } = Route.useParams(); const key = id.toUpperCase();
  const { data: c } = useSuspenseQuery(complaintOptions(key));
  const { data: session } = lovable.auth.useSession(); const signedIn = Boolean(session?.user);
  const qc = useQueryClient(); const vote = useServerFn(toggleVote); const mine = useServerFn(getMyVote);
  const voted = useQuery({ queryKey: ['my-vote', key], queryFn: () => mine({ data: { id: key } }), enabled: signedIn });
  const m = useMutation({ mutationFn: () => vote({ data: { id: key } }), onSuccess: r => { toast.success(r.voted ? 'Thanks for supporting this report.' : 'Your support was removed.'); void qc.invalidateQueries({ queryKey: ['complaint', key] }); void qc.invalidateQueries({ queryKey: ['my-vote', key] }); void qc.invalidateQueries({ queryKey: ['public-issues'] }); }, onError: e => toast.error(e.message) });
  if (!c) return null;
  const step = c.status === 'Rejected' ? -1 : flow.indexOf(c.status);
  return <><div className="page-heading"><div><div className="eyebrow">{c.complaintId} · {c.category.toUpperCase()}</div><h1>{c.title}</h1><div className="detail-info"><span><MapPin size={13}/>{c.locationName}</span><span><CalendarDays size={13}/>{new Date(c.createdAt).toLocaleDateString()}</span><span className={`status ${c.status.toLowerCase().replaceAll(' ', '-')}`}>{c.status}</span></div></div>
    {signedIn ? <button className={`button ${voted.data ? 'secondary' : 'primary'}`} disabled={m.isPending} onClick={() => m.mutate()}><ArrowUp size={16}/>{voted.data ? 'Remove support' : 'Support'} · {c.upvoteCount}</button> : <button className="button secondary" onClick={() => { void lovable.auth.signIn({ callbackURL: `/issues/${key}`, errorCallbackURL: '/auth', locale: 'en' }); }}><Users size={16}/>Sign in to support · {c.upvoteCount}</button>}</div>
    <div className="progress-steps">{flow.map((s, i) => <span key={s} className={i <= step ? 'done' : ''}>{s}</span>)}{c.status === 'Rejected' && <span className="rejected-step">Rejected</span>}</div>
    <div className="detail-grid"><section className="panel">{c.imageUrl && <img className="detail-image" src={c.imageUrl} alt={c.title} width="900" height="500" fetchPriority="high"/>}<h2>Description</h2><p className="detail-description">{c.description}</p>
      {c.adminRemarks && <><h2 className="spaced">Administrator remarks</h2><p className="detail-description">{c.adminRemarks}</p></>}{c.assignedTeam && <p className="detail-info">Assigned team: {c.assignedTeam}</p>}
      {c.resolutionImageUrl && <><h2 className="spaced">Resolution photograph</h2><img className="detail-image" src={c.resolutionImageUrl} alt="Resolution" width="900" height="500" loading="lazy"/></>}
      <h2 className="spaced">Location</h2><ClientOnly fallback={<div className="map-surface small-map">Loading map…</div>}><Suspense fallback={<div className="map-surface small-map">Loading map…</div>}><MapView issues={[c]} initial={[c.latitude, c.longitude]}/></Suspense></ClientOnly></section>
    <section className="panel"><h2>Status history</h2><div className="timeline">{(c.history ?? []).map((h, i) => <div className="timeline-item" key={i}><h3>{h.previousStatus ? `${h.previousStatus} → ${h.newStatus}` : h.newStatus}</h3>{h.remarks && <p>{h.remarks}</p>}<small>{new Date(h.createdAt).toLocaleString()}</small></div>)}</div><p className="detail-info">Last updated {new Date(c.updatedAt).toLocaleString()}</p></section></div></>;
}
