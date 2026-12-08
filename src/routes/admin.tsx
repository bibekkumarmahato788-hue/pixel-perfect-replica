import { createFileRoute, Link } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useState } from 'react';
import { toast } from 'sonner';
import { categories, countBy, head, resolutionRate, statuses, filterIssues, type Complaint } from '@/lib/civic';
import { adminSetUserActive, adminUpdateComplaint, getAdminData } from '@/lib/civic.functions';
import { PageHeading, StatCards } from '@/components/civic-ui';
import { SignInPrompt } from '@/components/sign-in-prompt';
import { lovable } from '@/integrations/lovable-client';
export const Route = createFileRoute('/admin')({ validateSearch: (s: Record<string, unknown>): { tab?: string } => (typeof s['tab'] === 'string' ? { tab: s['tab'] } : {}), head: () => ({ meta: [...head('Administration').meta, { name: 'robots', content: 'noindex' }] }), component: Admin });
type AdminComplaint = Complaint & { citizen: string; userId: string };
function Admin() {
  const { data: s } = lovable.auth.useSession(); const fn = useServerFn(getAdminData); const { tab = 'dashboard' } = Route.useSearch();
  const q = useQuery({ queryKey: ['admin'], queryFn: () => fn(), enabled: Boolean(s?.user) });
  if (!s?.user) return <SignInPrompt title="Administrator sign in" callbackURL="/admin"/>;
  if (q.isLoading) return <p className="loading-text">Loading administration…</p>;
  if (q.error) return <p className="form-error">Administration could not be loaded. Please refresh.</p>;
  if (!q.data) return <section className="panel empty-state"><h3>You do not have permission to access this page.</h3><p>Administration is available only to approved administrators.</p><Link to="/dashboard" className="text-link">Go to my dashboard</Link></section>;
  const d = q.data;
  return <><PageHeading eyebrow="ADMINISTRATION" title="Community operations" description="Review reports, update progress and support citizens." action={false}/>
  <div className="admin-tabs">{([['dashboard','Overview'],['complaints','Complaints'],['users','Users'],['analytics','Analytics']] as const).map(([k,l]) => <Link key={k} to="/admin" search={k ? { tab: k } : {}} className={`button ${tab === k ? 'primary' : 'secondary'}`}>{l}</Link>)}</div>
  {tab === 'complaints' ? <Complaints items={d.complaints}/> : tab === 'users' ? <Users users={d.users}/> : tab === 'analytics' ? <Analytics items={d.complaints}/> : <><StatCards issues={d.complaints} connected/><div className="stats-grid second-row">{[['Newly submitted', d.complaints.filter(c=>c.status==='Submitted').length],['Under review', d.complaints.filter(c=>c.status==='Under Review').length],['Rejected', d.complaints.filter(c=>c.status==='Rejected').length],['Registered citizens', d.users.length]].map(([l,v]) => <div className="stat-card" key={l}><div className="stat-top"><span>{l}</span></div><strong>{v}</strong></div>)}</div><Analytics items={d.complaints}/></>}</>;
}
function Bars({ title, rows }: { title: string; rows: [string, number][] }) { const max = Math.max(1, ...rows.map(r => r[1])); return <section className="panel"><h2>{title}</h2>{rows.length ? rows.map(([k, v]) => <div className="chart-row" key={k}><div><span>{k}</span><strong>{v}</strong></div><div className="chart-track"><div className="chart-fill" style={{ width: `${(v / max) * 100}%` }}/></div></div>) : <p className="muted-text">No data yet.</p>}</section>; }
function Analytics({ items }: { items: Complaint[] }) {
  const months: Record<string, [number, number]> = {}; for (const c of items) { const k = c.createdAt.slice(0, 7); const m = months[k] ?? [0, 0]; m[0]++; if (c.status === 'Resolved') m[1]++; months[k] = m; }
  const monthRows = Object.entries(months).sort().slice(-12);
  return <><div className="stats-grid second-row"><div className="stat-card"><div className="stat-top"><span>Total complaints</span></div><strong>{items.length}</strong></div><div className="stat-card"><div className="stat-top"><span>Resolution rate</span></div><strong>{resolutionRate(items)}%</strong></div><div className="stat-card"><div className="stat-top"><span>Pending</span></div><strong>{items.filter(c => !['Resolved','Rejected'].includes(c.status)).length}</strong></div><div className="stat-card"><div className="stat-top"><span>Top category</span></div><strong className="small-stat">{countBy(items,'category')[0]?.[0] ?? '—'}</strong></div></div>
  <div className="content-columns"><Bars title="Complaints by category" rows={countBy(items, 'category')}/><Bars title="Complaints by status" rows={countBy(items, 'status')}/></div>
  <div className="content-columns"><Bars title="Monthly reports" rows={monthRows.map(([k, v]) => [k, v[0]])}/><Bars title="Monthly resolutions" rows={monthRows.map(([k, v]) => [k, v[1]])}/></div>
  <Bars title="Most reported locations" rows={Object.entries(items.reduce<Record<string, number>>((a, c) => { a[c.locationName] = (a[c.locationName] ?? 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 8)}/></>;
}
function Complaints({ items }: { items: AdminComplaint[] }) {
  const [q, setQ] = useState(''); const [cat, setCat] = useState(''); const [st, setSt] = useState(''); const [open, setOpen] = useState<string | null>(null);
  const list = filterIssues(items, q, cat, st) as AdminComplaint[];
  return <><div className="filter-toolbar"><label className="search-box"><input aria-label="Search complaints" placeholder="Search complaints…" value={q} onChange={e => setQ(e.target.value)}/></label><select aria-label="Filter by category" value={cat} onChange={e => setCat(e.target.value)}><option value="">All categories</option>{categories.map(c => <option key={c}>{c}</option>)}</select><select aria-label="Filter by status" value={st} onChange={e => setSt(e.target.value)}><option value="">All statuses</option>{statuses.map(c => <option key={c}>{c}</option>)}</select></div>
  <section className="panel table-wrap"><table><thead><tr><th>ID</th><th>Title</th><th>Category</th><th>Citizen</th><th>Location</th><th>Submitted</th><th>Status</th><th>Actions</th></tr></thead><tbody>{list.map(c => <><tr key={c.complaintId}><td>{c.complaintId}</td><td>{c.title}</td><td>{c.category}</td><td>{c.citizen}</td><td>{c.locationName}</td><td>{new Date(c.createdAt).toLocaleDateString()}</td><td><span className="status">{c.status}</span></td><td><button className="text-link plain" onClick={() => setOpen(open === c.complaintId ? null : c.complaintId)}>{open === c.complaintId ? 'Close' : 'Manage'}</button></td></tr>{open === c.complaintId && <tr key={`${c.complaintId}-edit`}><td colSpan={8}><Manage c={c} done={() => setOpen(null)}/></td></tr>}</>)}</tbody></table>{!list.length && <p className="muted-text">No complaints match.</p>}</section></>;
}
function Manage({ c, done }: { c: AdminComplaint; done: () => void }) {
  const qc = useQueryClient(); const fn = useServerFn(adminUpdateComplaint);
  const m = useMutation({ mutationFn: (fd: FormData) => fn({ data: fd }), onSuccess: () => { toast.success('Complaint updated and citizen notified.'); void qc.invalidateQueries({ queryKey: ['admin'] }); void qc.invalidateQueries({ queryKey: ['public-issues'] }); void qc.invalidateQueries({ queryKey: ['complaint', c.complaintId] }); done(); }, onError: e => toast.error(e.message) });
  return <form className="manage-form" onSubmit={e => { e.preventDefault(); const fd = new FormData(e.currentTarget); fd.set('id', c.complaintId); m.mutate(fd); }}>
    <p className="detail-description">{c.description}</p><Link to="/issues/$id" params={{ id: c.complaintId }} className="text-link">Open full details</Link>
    <div className="form-grid"><div className="field"><label htmlFor={`s-${c.complaintId}`}>Status</label><select id={`s-${c.complaintId}`} name="status" defaultValue={c.status}>{statuses.map(s => <option key={s}>{s}</option>)}</select></div><div className="field"><label htmlFor={`t-${c.complaintId}`}>Responsible team</label><input id={`t-${c.complaintId}`} name="team" maxLength={120} defaultValue={c.assignedTeam ?? ''}/></div></div>
    <div className="field"><label htmlFor={`r-${c.complaintId}`}>Administrative remarks</label><textarea id={`r-${c.complaintId}`} name="remarks" maxLength={1000} placeholder="Shown to the citizen and on the public timeline"/></div>
    <div className="field"><label htmlFor={`p-${c.complaintId}`}>Resolution photograph (optional)</label><input id={`p-${c.complaintId}`} name="photo" type="file" accept="image/jpeg,image/png,image/webp"/></div>
    <div className="form-actions"><button type="button" className="button secondary" onClick={done}>Cancel</button><button className="button primary" disabled={m.isPending}>{m.isPending ? 'Saving…' : 'Save update'}</button></div></form>;
}
function Users({ users }: { users: { userId: string; name: string | null; email: string | null; isActive: boolean; createdAt: string; reports: number }[] }) {
  const [q, setQ] = useState(''); const qc = useQueryClient(); const fn = useServerFn(adminSetUserActive);
  const m = useMutation({ mutationFn: (v: { userId: string; active: boolean }) => fn({ data: v }), onSuccess: () => { toast.success('Account updated.'); void qc.invalidateQueries({ queryKey: ['admin'] }); }, onError: e => toast.error(e.message) });
  const list = users.filter(u => `${u.name ?? ''} ${u.email ?? ''}`.toLowerCase().includes(q.toLowerCase()));
  return <><div className="filter-toolbar"><label className="search-box"><input aria-label="Search users" placeholder="Search by name or email…" value={q} onChange={e => setQ(e.target.value)}/></label></div><section className="panel table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Joined</th><th>Reports</th><th>Status</th><th>Action</th></tr></thead><tbody>{list.map(u => <tr key={u.userId}><td>{u.name || '—'}</td><td>{u.email || '—'}</td><td>{new Date(u.createdAt).toLocaleDateString()}</td><td>{u.reports}</td><td>{u.isActive ? 'Active' : 'Suspended'}</td><td><button className="text-link plain" disabled={m.isPending} onClick={() => m.mutate({ userId: u.userId, active: !u.isActive })}>{u.isActive ? 'Suspend' : 'Reactivate'}</button></td></tr>)}</tbody></table>{!list.length && <p className="muted-text">No users found.</p>}</section></>;
}
