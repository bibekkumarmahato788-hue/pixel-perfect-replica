import { createFileRoute } from '@tanstack/react-router';
export const Route = createFileRoute('/api/public/photos/$id')({ server: { handlers: { GET: async ({ params }) => {
  const id = params.id;
  if (!/^[\w-]{10,200}$/.test(id)) return new Response('Not found', { status: 404 });
  const { publicClient, downloadPhoto } = await import('@/lib/civic.server');
  const { data } = await publicClient().from('complaints').select('complaint_id').neq('status', 'Rejected').or(`image_file_id.eq.${id},resolution_file_id.eq.${id}`).limit(1);
  if (!data?.length) return new Response('Not found', { status: 404 });
  const file = await downloadPhoto(id);
  if (!file?.body) return new Response('Not found', { status: 404 });
  return new Response(file.body, { headers: { 'Content-Type': file.headers.get('Content-Type') ?? 'image/jpeg', 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' } });
} } } });
