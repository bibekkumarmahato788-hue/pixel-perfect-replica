import { listPublicComplaints, getComplaint } from './civic.functions';
export const publicIssuesOptions = () => ({ queryKey: ['public-issues'], queryFn: () => listPublicComplaints(), staleTime: 30_000 });
export const complaintOptions = (id: string) => ({ queryKey: ['complaint', id], queryFn: () => getComplaint({ data: { id } }) });
