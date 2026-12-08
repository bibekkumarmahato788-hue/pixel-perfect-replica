export const categories = ['Road and Potholes', 'Garbage and Waste', 'Water Leakage', 'Drainage and Sewage', 'Streetlights', 'Footpath Damage', 'Public Property Damage', 'Other'] as const;
export const statuses = ['Submitted', 'Under Review', 'In Progress', 'Resolved', 'Rejected'] as const;
export type HistoryItem = { previousStatus: string | null; newStatus: string; remarks: string; createdAt: string };
export type Complaint = { complaintId: string; title: string; description: string; category: string; status: string; locationName: string; latitude: number; longitude: number; upvoteCount: number; imageUrl: string | null; resolutionImageUrl: string | null; createdAt: string; updatedAt: string; adminRemarks: string; assignedTeam: string | null; history?: HistoryItem[] };
export function stats(issues: Complaint[]) {
  return { total: issues.length, review: issues.filter(x => ['Submitted','Under Review'].includes(x.status)).length, progress: issues.filter(x => x.status === 'In Progress').length, resolved: issues.filter(x => x.status === 'Resolved').length };
}
export function filterIssues(issues: Complaint[], q = '', category = '', status = '', sort = 'newest') {
  return issues.filter(x => (!q || `${x.title} ${x.description}`.toLowerCase().includes(q.toLowerCase())) && (!category || x.category === category) && (!status || x.status === status)).sort((a,b) => sort === 'votes' ? b.upvoteCount-a.upvoteCount : Date.parse(b.createdAt)-Date.parse(a.createdAt));
}
export const allowedImageTypes = ['image/jpeg','image/png','image/webp'];
export function validImage(file: {size: number; type: string}) {return allowedImageTypes.includes(file.type) && file.size > 0 && file.size <= 5 * 1024 * 1024;}
export function countBy(items: Complaint[], key: 'category' | 'status') { const m: Record<string, number> = {}; for (const x of items) m[x[key]] = (m[x[key]] ?? 0) + 1; return Object.entries(m).sort((a,b)=>b[1]-a[1]); }
export function resolutionRate(items: Complaint[]) { return items.length ? Math.round(items.filter(x=>x.status==='Resolved').length / items.length * 100) : 0; }
export function head(title: string, description = 'Report local issues, follow their progress, and help your community move forward with CivicConnect.') {return {meta: [{title: `${title} · CivicConnect`}, {name:'description', content:description}, {property:'og:title', content:`${title} · CivicConnect`}, {property:'og:description',content:description}, {property:'og:type',content:'website'}, {name:'twitter:card',content:'summary_large_image'}]};}
