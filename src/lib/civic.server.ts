import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import type { Complaint } from './civic';
type Row = Database['public']['Tables']['complaints']['Row'];
export function publicClient() {
  const key = process.env['SUPABASE_PUBLISHABLE_KEY']!;
  return createClient<Database>(process.env['SUPABASE_URL']!, key, { auth: { storage: undefined, persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => { const h = new Headers(init?.headers); if (key.startsWith('sb_') && h.get('Authorization') === `Bearer ${key}`) h.delete('Authorization'); h.set('apikey', key); return fetch(input, { ...init, headers: h }); } } });
}
export const publicColumns = 'complaint_id,title,description,category,status,location_name,latitude,longitude,upvote_count,image_file_id,resolution_file_id,created_at,updated_at,admin_remarks,assigned_team';
const photo = (id: string | null) => id ? `/api/public/photos/${encodeURIComponent(id)}` : null;
export function toComplaint(r: Pick<Row, 'complaint_id'|'title'|'description'|'category'|'status'|'location_name'|'latitude'|'longitude'|'upvote_count'|'image_file_id'|'resolution_file_id'|'created_at'|'updated_at'|'admin_remarks'|'assigned_team'>): Complaint {
  return { complaintId: r.complaint_id, title: r.title, description: r.description, category: r.category, status: r.status, locationName: r.location_name, latitude: r.latitude, longitude: r.longitude, upvoteCount: r.upvote_count, imageUrl: photo(r.image_file_id), resolutionImageUrl: photo(r.resolution_file_id), createdAt: r.created_at, updatedAt: r.updated_at, adminRemarks: r.admin_remarks, assignedTeam: r.assigned_team };
}
const DRIVE = 'https://connector-gateway.lovable.dev/google_drive';
function driveHeaders() {
  const lovable = process.env['LOVABLE_API_KEY']; const drive = process.env['GOOGLE_DRIVE_API_KEY'];
  if (!lovable || !drive) throw new Error('Photo storage is not connected.');
  return { Authorization: `Bearer ${lovable}`, 'X-Connection-Api-Key': drive };
}
export async function uploadPhoto(file: File, name: string) {
  const boundary = `civic${crypto.randomUUID()}`;
  const meta = JSON.stringify({ name, mimeType: file.type });
  const body = new Blob([`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: ${file.type}\r\n\r\n`, await file.arrayBuffer(), `\r\n--${boundary}--`]);
  const res = await fetch(`${DRIVE}/upload/drive/v3/files?uploadType=multipart&fields=id`, { method: 'POST', headers: { ...driveHeaders(), 'Content-Type': `multipart/related; boundary=${boundary}` }, body });
  if (!res.ok) { console.error(`Drive upload failed [${res.status}]: ${await res.text()}`); throw new Error('Unable to upload the image. Please try again.'); }
  const data = await res.json() as { id: string }; return data.id;
}
export async function downloadPhoto(id: string) {
  const res = await fetch(`${DRIVE}/drive/v3/files/${encodeURIComponent(id)}?alt=media`, { headers: driveHeaders() });
  if (!res.ok) { console.error(`Drive download failed [${res.status}]: ${await res.text()}`); return null; }
  return res;
}
