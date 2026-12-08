import { useRouter } from '@tanstack/react-router';
import { LockKeyhole } from 'lucide-react';
import { lovable } from '@/integrations/lovable-client';
export function SignInPrompt({ title = 'Sign in to continue', text = 'Create a free account or sign in to report issues, track your reports and support your neighbors.', callbackURL = '/dashboard' }: { title?: string; text?: string; callbackURL?: string }) {
  const router = useRouter();
  return <section className="panel auth-panel"><span className="empty-icon"><LockKeyhole size={25}/></span><h2>{title}</h2><p>{text}</p><div className="auth-actions">
    <button className="button primary" onClick={() => { const p = lovable.auth.signIn({ callbackURL, errorCallbackURL: '/auth', locale: 'en' }); void p.then(r => { if (!r.error) void router.invalidate(); }); }}>Sign in</button>
    <button className="button secondary" onClick={() => { const p = lovable.auth.signUp({ callbackURL, errorCallbackURL: '/auth', locale: 'en' }); void p.then(r => { if (!r.error) void router.invalidate(); }); }}>Create account</button>
  </div><small>Email with password, Google and Lovable sign-in are available. Password reset is on the sign-in page.</small></section>;
}
