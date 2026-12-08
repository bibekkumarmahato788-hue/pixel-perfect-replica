import { createFileRoute, ClientOnly, Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Camera, LocateFixed, CircleCheck, Trash2 } from 'lucide-react';
import { categories, head, validImage } from '@/lib/civic';
import { createComplaint } from '@/lib/civic.functions';
import { PageHeading } from '@/components/civic-ui';
import { SignInPrompt } from '@/components/sign-in-prompt';
import { lovable } from '@/integrations/lovable-client';
const MapView = lazy(() => import('@/components/community-map'));
export const Route = createFileRoute('/report')({ head: () => head('Report an issue'), component: Report });
function Report() {
  const { data: session } = lovable.auth.useSession();
  const qc = useQueryClient(); const submit = useServerFn(createComplaint);
  const [photo, setPhoto] = useState<File | null>(null); const [preview, setPreview] = useState(''); const [point, setPoint] = useState<[number, number] | null>(null); const [error, setError] = useState(''); const [locating, setLocating] = useState(false);
  useEffect(() => { if (!photo) { setPreview(''); return; } const u = URL.createObjectURL(photo); setPreview(u); return () => URL.revokeObjectURL(u); }, [photo]);
  const select = useCallback((lat: number, lng: number) => setPoint([lat, lng]), []);
  const save = useMutation({ mutationFn: (fd: FormData) => submit({ data: fd }), onSuccess: () => { void qc.invalidateQueries({ queryKey: ['public-issues'] }); void qc.invalidateQueries({ queryKey: ['my-space'] }); } });
  if (!session?.user) return <><PageHeading eyebrow="SHARE WHAT YOU SEE" title="Report an issue" description="Help your neighborhood by bringing a local problem to light." action={false}/><SignInPrompt title="Sign in to report an issue" callbackURL="/report"/></>;
  if (save.data) return <section className="panel success-panel"><span className="empty-icon"><CircleCheck size={28}/></span><h2>Complaint submitted successfully.</h2><p>Your complaint ID is</p><strong className="complaint-code">{save.data.complaintId}</strong><p>Keep it to track progress. You’ll find it in your dashboard too.</p><div className="auth-actions"><Link className="button primary" to="/issues/$id" params={{ id: save.data.complaintId }}>View my report</Link><Link className="button secondary" to="/dashboard">Go to my dashboard</Link></div></section>;
  function onSubmit(e: React.FormEvent<HTMLFormElement>) { e.preventDefault(); setError(''); if (save.isPending) return; if (!photo) return setError('Please add a photograph of the issue.'); if (!point) return setError('Please select the issue location on the map or use your current location.'); const fd = new FormData(e.currentTarget); fd.set('photo', photo); fd.set('latitude', String(point[0])); fd.set('longitude', String(point[1])); save.mutate(fd); }
  return <><PageHeading eyebrow="SHARE WHAT YOU SEE" title="Report an issue" description="A few details and a photograph help administrators understand the issue." action={false}/>
  <form className="panel form-panel" onSubmit={onSubmit}>
    <div className="field"><label htmlFor="title">Issue title</label><input id="title" name="title" required minLength={5} maxLength={120} placeholder="Large pothole near the bus stop"/></div>
    <div className="form-grid"><div className="field"><label htmlFor="category">Category</label><select id="category" name="category" required defaultValue=""><option value="" disabled>Select a category</option>{categories.map(c => <option key={c}>{c}</option>)}</select></div><div className="field"><label htmlFor="locationName">Location name</label><input id="locationName" name="locationName" required minLength={2} maxLength={200} placeholder="Street, area or landmark"/></div></div>
    <div className="field"><label htmlFor="description">Description</label><textarea id="description" name="description" required minLength={20} maxLength={3000} placeholder="Describe the issue, how long it has been there, and any risks."/></div>
    <div className="field"><span className="field-label">Photograph</span><div className="upload-area">{preview ? <><img className="upload-preview" src={preview} alt="Selected issue preview"/><button type="button" className="button secondary" onClick={() => setPhoto(null)}><Trash2 size={15}/>Remove photo</button></> : <Camera size={26}/>}<input aria-label="Photograph" type="file" accept="image/jpeg,image/png,image/webp" onChange={e => { const f = e.target.files?.[0] ?? null; if (f && !validImage(f)) { setError('Please choose a JPG, PNG or WebP image under 5 MB.'); e.target.value=''; return; } setError(''); setPhoto(f); }}/><small>JPG, PNG or WebP, up to 5 MB.</small></div></div>
    <div className="field"><div className="field-row"><span className="field-label">Issue location</span><button type="button" className="text-link plain" disabled={locating} onClick={() => { if (!navigator.geolocation) return setError('Location is not available on this device.'); setLocating(true); navigator.geolocation.getCurrentPosition(p => { setPoint([p.coords.latitude, p.coords.longitude]); setLocating(false); }, () => { setError('We could not access your location. Please select it on the map.'); setLocating(false); }); }}><LocateFixed size={15}/>{locating ? 'Locating…' : 'Use my current location'}</button></div><ClientOnly fallback={<div className="map-surface">Loading map…</div>}><Suspense fallback={<div className="map-surface">Loading map…</div>}><MapView select={select} {...(point ? { initial: point, marker: point } : {})}/></Suspense></ClientOnly><small>{point ? `Selected: ${point[0].toFixed(5)}, ${point[1].toFixed(5)}` : 'Click the map to place the issue.'}</small></div>
    <div className="field"><label htmlFor="additionalInfo">Additional information (optional)</label><textarea id="additionalInfo" name="additionalInfo" maxLength={1000} placeholder="Anything else that may help"/></div>
    {(error || save.error) && <p className="form-error" role="alert">{error || save.error?.message}</p>}
    <div className="form-actions"><Link to="/" className="button secondary">Cancel</Link><button className="button primary" disabled={save.isPending}>{save.isPending ? 'Submitting…' : 'Submit report'}</button></div>
  </form></>;
}
