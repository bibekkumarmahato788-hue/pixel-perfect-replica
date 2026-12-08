import { createFileRoute } from '@tanstack/react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useState } from 'react';
import { head } from '@/lib/civic';
import { updateProfile } from '@/lib/civic.functions';
import { useMySpace } from '@/lib/my-space';
import { PageHeading } from '@/components/civic-ui';
import { SignInPrompt } from '@/components/sign-in-prompt';
import { lovable } from '@/integrations/lovable-client';
export const Route = createFileRoute('/profile')({ head: () => head('My profile'), component: Profile });
function Profile() {
  const { signedIn, user, data } = useMySpace(); const qc = useQueryClient(); const fn = useServerFn(updateProfile); const [name, setName] = useState<string | null>(null);
  const m = useMutation({ mutationFn: (n: string) => fn({ data: { name: n } }), onSuccess: () => qc.invalidateQueries({ queryKey: ['my-space'] }) });
  if (!signedIn) return <SignInPrompt title="Sign in to view your profile" callbackURL="/profile"/>;
  const current = name ?? data?.profile?.display_name ?? user?.name ?? '';
  const reports = data?.complaints ?? [];
  return <><PageHeading eyebrow="YOUR ACCOUNT" title="Profile" description="Your details and reporting activity." action={false}/>
  <section className="panel form-panel"><div className="profile-summary"><span className="avatar">{(current || 'C').slice(0, 1).toUpperCase()}</span><div><h2>{current || 'Citizen'}</h2><p>{user?.email ?? data?.profile?.email}</p><p>Member since {data?.profile ? new Date(data.profile.created_at).toLocaleDateString() : '—'} · {reports.length} reports · {reports.filter(r => r.status === 'Resolved').length} resolved</p></div></div>
  <form onSubmit={e => { e.preventDefault(); m.mutate(current); }}><div className="field"><label htmlFor="name">Full name</label><input id="name" required minLength={2} maxLength={80} value={current} onChange={e => { setName(e.target.value); m.reset(); }}/></div>
  {m.error && <p className="form-error">{m.error.message}</p>}{m.isSuccess && <p className="inline-success">Profile saved.</p>}
  <div className="form-actions"><button type="button" className="button secondary" onClick={() => { void lovable.auth.openAccount({ locale: 'en' }); }}>Manage email & password</button><button className="button primary" disabled={m.isPending}>{m.isPending ? 'Saving…' : 'Save profile'}</button></div></form></section></>;
}
