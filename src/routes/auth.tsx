import { createFileRoute, Navigate } from '@tanstack/react-router';
import { head } from '@/lib/civic';
import { SignInPrompt } from '@/components/sign-in-prompt';
import { lovable } from '@/integrations/lovable-client';
export const Route = createFileRoute('/auth')({ validateSearch: (s: Record<string, unknown>): { error?: string; error_description?: string } => ({ ...(typeof s['error'] === 'string' ? { error: s['error'] } : {}), ...(typeof s['error_description'] === 'string' ? { error_description: s['error_description'] } : {}) }), head: () => head('Sign in'), component: AuthPage });
function AuthPage() { const s = Route.useSearch(); const { data } = lovable.auth.useSession(); if (data?.user && !s.error) return <Navigate to="/dashboard" />; return <>{s.error && <p className="form-error auth-error" role="alert">Sign-in did not complete.{s.error_description ? ` ${s.error_description}` : ''}</p>}<SignInPrompt title="Welcome to CivicConnect" /></>; }
