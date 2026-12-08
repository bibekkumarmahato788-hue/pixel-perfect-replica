import { useServerFn } from '@tanstack/react-start';
import { useQuery } from '@tanstack/react-query';
import { getMySpace } from './civic.functions';
import { lovable } from '@/integrations/lovable-client';
export function useMySpace() { const { data: s } = lovable.auth.useSession(); const fn = useServerFn(getMySpace); const q = useQuery({ queryKey: ['my-space'], queryFn: () => fn(), enabled: Boolean(s?.user) }); return { signedIn: Boolean(s?.user), user: s?.user, ...q }; }
