export const categories = ['Road and Potholes', 'Garbage and Waste', 'Water Leakage', 'Drainage and Sewage', 'Streetlights', 'Footpath Damage', 'Public Property Damage', 'Other'] as const;
export const statuses = ['Submitted', 'Under Review', 'In Progress', 'Resolved', 'Rejected'] as const;
export type Complaint = { complaintId: string; title: string; description: string; category: string; status: string; locationName: string; latitude: number; longitude: number; upvoteCount: number; imageUrl?: string; createdAt: string; updatedAt: string; adminRemarks?: string; resolutionImageUrl?: string; history?: {newStatus: string; remarks: string; createdAt: string}[] };
export type Profile = {name: string; email: string; role: string; createdAt: string};
export const serviceUrl = import.meta.env['VITE_CIVIC_API_URL'] as string | undefined;
export const isServiceConfigured = Boolean(serviceUrl);
export async function api<T>(path: string, options: RequestInit = {}, privateRequest = false): Promise<T> {
  if (!serviceUrl) throw new Error('CivicConnect is not connected yet. Firebase and the reporting service need to be configured.');
  const headers = new Headers(options.headers);
  if (privateRequest) {
    const { getCitizen } = await import('./firebase');
    const user = await getCitizen();
    if (!user) throw new Error('Please sign in to continue.');
    headers.set('Authorization', `Bearer ${await user.getIdToken()}`);
  }
  if (options.body && !(options.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  const response = await fetch(`${serviceUrl.replace(/\/$/, '')}${path}`, {...options, headers});
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'Unable to complete your request. Please try again.');
  return body as T;
}
export function publicIssuesOptions() {
  return {queryKey: ['public-issues'], queryFn: async () => {
    if (!isServiceConfigured) return {complaints: [] as Complaint[], connected: false, error: ''};
    try { const data = await api<{complaints: Complaint[]}>('/api/complaints'); return {...data, connected: true, error: ''}; }
    catch {return {complaints: [] as Complaint[], connected: false, error: 'Community reports could not be loaded. Please try again.'};}
  }, staleTime: 30_000};
}
export function stats(issues: Complaint[]) {
  return { total: issues.length, review: issues.filter(x => ['Submitted','Under Review'].includes(x.status)).length, progress: issues.filter(x => x.status === 'In Progress').length, resolved: issues.filter(x => x.status === 'Resolved').length };
}
export function filterIssues(issues: Complaint[], q = '', category = '', status = '', sort = 'newest') {
  return issues.filter(x => (!q || `${x.title} ${x.description}`.toLowerCase().includes(q.toLowerCase())) && (!category || x.category === category) && (!status || x.status === status)).sort((a,b) => sort === 'votes' ? b.upvoteCount-a.upvoteCount : Date.parse(b.createdAt)-Date.parse(a.createdAt));
}
export function validImage(file: {size: number; type: string}) {return ['image/jpeg','image/png','image/webp'].includes(file.type) && file.size <= 5 * 1024 * 1024;}
export function head(title: string, description = 'Report local issues, follow their progress, and help your community move forward with CivicConnect.') {return {meta: [{title: `${title} · CivicConnect`}, {name:'description', content:description}, {property:'og:title', content:`${title} · CivicConnect`}, {property:'og:description',content:description}, {property:'og:type',content:'website'}, {name:'twitter:card',content:'summary_large_image'}]};}
