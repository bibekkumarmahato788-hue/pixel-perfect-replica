import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { categories, statuses, validImage, type Complaint } from './civic';
const idSchema = z.object({ id: z.string().trim().regex(/^CIV-\d{4}-\d{5,}$/) });
async function isAdmin(supabase: { rpc: (...a: never[]) => unknown }, userId: string) {
  const { data } = await (supabase as unknown as { rpc: (f: string, a: object) => Promise<{ data: boolean | null }> }).rpc('has_role', { _user_id: userId, _role: 'admin' });
  return data === true;
}
export const listPublicComplaints = createServerFn({ method: 'GET' }).handler(async () => {
  const { publicClient, publicColumns, toComplaint } = await import('./civic.server');
  const { data, error } = await publicClient().from('complaints').select(publicColumns).neq('status', 'Rejected').order('created_at', { ascending: false }).limit(500);
  if (error) { console.error(error); return { complaints: [] as Complaint[], error: 'Community reports could not be loaded. Please try again.' }; }
  return { complaints: data.map(toComplaint), error: '' };
});
export const getComplaint = createServerFn({ method: 'GET' }).inputValidator((d) => idSchema.parse(d)).handler(async ({ data }) => {
  const { publicClient, publicColumns, toComplaint } = await import('./civic.server');
  const db = publicClient();
  const { data: row } = await db.from('complaints').select(`id,${publicColumns}`).eq('complaint_id', data.id).maybeSingle();
  if (!row) return null;
  const { data: history } = await db.from('complaint_history').select('previous_status,new_status,remarks,created_at').eq('complaint_id', row.id).order('created_at');
  return { ...toComplaint(row), history: (history ?? []).map(h => ({ previousStatus: h.previous_status, newStatus: h.new_status, remarks: h.remarks, createdAt: h.created_at })) };
});
const reportSchema = z.object({ title: z.string().trim().min(5).max(120), description: z.string().trim().min(20).max(3000), category: z.enum(categories), locationName: z.string().trim().min(2).max(200), latitude: z.coerce.number().min(-90).max(90), longitude: z.coerce.number().min(-180).max(180), additionalInfo: z.string().trim().max(1000).optional().default('') });
export const createComplaint = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d) => {
  if (!(d instanceof FormData)) throw new Error('Invalid report.');
  const photo = d.get('photo');
  if (!(photo instanceof File) || !validImage(photo)) throw new Error('Please attach a JPG, PNG or WebP photograph under 5 MB.');
  return { fields: reportSchema.parse(Object.fromEntries([...d.entries()].filter(([k]) => k !== 'photo'))), photo };
}).handler(async ({ data, context }) => {
  const { uploadPhoto } = await import('./civic.server');
  const { data: profile } = await context.supabase.from('profiles').select('is_active').eq('user_id', context.userId).maybeSingle();
  if (!profile) await context.supabase.from('profiles').insert({ user_id: context.userId });
  else if (!profile.is_active) throw new Error('Your account is suspended.');
  const fileId = await uploadPhoto(data.photo, `civic-${Date.now()}-${data.photo.name.replace(/[^\w.-]/g, '_').slice(0, 80)}`);
  const f = data.fields;
  const { data: row, error } = await context.supabase.from('complaints').insert({ user_id: context.userId, title: f.title, description: f.description, category: f.category, location_name: f.locationName, latitude: f.latitude, longitude: f.longitude, additional_info: f.additionalInfo || null, image_file_id: fileId }).select('complaint_id').single();
  if (error) { console.error(error); throw new Error('Your report could not be saved. Please try again.'); }
  return { complaintId: row.complaint_id };
});
export const toggleVote = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d) => idSchema.parse(d)).handler(async ({ data, context }) => {
  await context.supabase.from('profiles').upsert({ user_id: context.userId }, { onConflict: 'user_id', ignoreDuplicates: true });
  const { data: result, error } = await context.supabase.rpc('toggle_vote', { _complaint_id: data.id });
  if (error) throw new Error(error.message);
  return result as { voted: boolean; count: number };
});
export const getMyVote = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).inputValidator((d) => idSchema.parse(d)).handler(async ({ data, context }) => {
  const { data: c } = await context.supabase.from('complaints').select('id').eq('complaint_id', data.id).maybeSingle();
  if (!c) return false;
  const { data: v } = await context.supabase.from('votes').select('complaint_id').eq('complaint_id', c.id).eq('user_id', context.userId).maybeSingle();
  return Boolean(v);
});
export const getMySpace = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { publicColumns, toComplaint } = await import('./civic.server');
  const db = context.supabase;
  await db.from('profiles').upsert({ user_id: context.userId }, { onConflict: 'user_id', ignoreDuplicates: true });
  const [profile, complaints, notifications, admin] = await Promise.all([
    db.from('profiles').select('display_name,email,created_at,is_active').eq('user_id', context.userId).maybeSingle(),
    db.from('complaints').select(publicColumns).eq('user_id', context.userId).order('created_at', { ascending: false }),
    db.from('notifications').select('id,title,message,is_read,created_at,complaints(complaint_id)').eq('user_id', context.userId).order('created_at', { ascending: false }).limit(100),
    isAdmin(db as never, context.userId),
  ]);
  return { profile: profile.data, isAdmin: admin, complaints: (complaints.data ?? []).map(toComplaint), notifications: (notifications.data ?? []).map(n => ({ id: n.id, title: n.title, message: n.message, isRead: n.is_read, createdAt: n.created_at, complaintId: (n.complaints as { complaint_id: string } | null)?.complaint_id ?? null })) };
});
export const markNotificationRead = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d) => z.object({ id: z.string().uuid().optional() }).parse(d)).handler(async ({ data, context }) => {
  let q = context.supabase.from('notifications').update({ is_read: true }).eq('user_id', context.userId);
  if (data.id) q = q.eq('id', data.id);
  const { error } = await q; if (error) throw new Error('Unable to update notifications.');
  return { ok: true };
});
export const updateProfile = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d) => z.object({ name: z.string().trim().min(2).max(80) }).parse(d)).handler(async ({ data, context }) => {
  const { error } = await context.supabase.from('profiles').update({ display_name: data.name, updated_at: new Date().toISOString() }).eq('user_id', context.userId);
  if (error) throw new Error('Unable to save your profile.');
  return { ok: true };
});
export const getAdminData = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { publicColumns, toComplaint } = await import('./civic.server');
  if (!(await isAdmin(context.supabase as never, context.userId))) return null;
  const [c, p] = await Promise.all([
    context.supabase.from('complaints').select(`user_id,${publicColumns}`).order('created_at', { ascending: false }).limit(1000),
    context.supabase.from('profiles').select('user_id,display_name,email,is_active,created_at').order('created_at', { ascending: false }).limit(1000),
  ]);
  const people = new Map((p.data ?? []).map(x => [x.user_id, x]));
  return { complaints: (c.data ?? []).map(r => ({ ...toComplaint(r), citizen: people.get(r.user_id)?.display_name || people.get(r.user_id)?.email || 'Citizen', userId: r.user_id })), users: (p.data ?? []).map(x => ({ userId: x.user_id, name: x.display_name, email: x.email, isActive: x.is_active, createdAt: x.created_at, reports: (c.data ?? []).filter(r => r.user_id === x.user_id).length })) };
});
const adminUpdateSchema = z.object({ id: z.string().regex(/^CIV-\d{4}-\d{5,}$/), status: z.enum(statuses), remarks: z.string().trim().max(1000).default(''), team: z.string().trim().max(120).default('') });
export const adminUpdateComplaint = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d) => {
  if (!(d instanceof FormData)) throw new Error('Invalid update.');
  const photo = d.get('photo');
  const hasPhoto = photo instanceof File && photo.size > 0;
  if (hasPhoto && !validImage(photo)) throw new Error('Please attach a JPG, PNG or WebP photograph under 5 MB.');
  return { fields: adminUpdateSchema.parse(Object.fromEntries([...d.entries()].filter(([k]) => k !== 'photo'))), photo: hasPhoto ? photo : null };
}).handler(async ({ data, context }) => {
  if (!(await isAdmin(context.supabase as never, context.userId))) throw new Error('You do not have permission to manage reports.');
  let fileId: string | null = null;
  if (data.photo) { const { uploadPhoto } = await import('./civic.server'); fileId = await uploadPhoto(data.photo, `civic-resolution-${data.fields.id}-${Date.now()}`); }
  const { error } = await context.supabase.rpc('admin_update_complaint', { _complaint_id: data.fields.id, _status: data.fields.status, _remarks: data.fields.remarks, _team: data.fields.team, ...(fileId ? { _resolution_file_id: fileId } : {}) });
  if (error) throw new Error(error.message);
  return { ok: true };
});
export const adminSetUserActive = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d) => z.object({ userId: z.string().min(1).max(200), active: z.boolean() }).parse(d)).handler(async ({ data, context }) => {
  const { error } = await context.supabase.rpc('admin_set_user_active', { _user_id: data.userId, _active: data.active });
  if (error) throw new Error(error.message);
  return { ok: true };
});
