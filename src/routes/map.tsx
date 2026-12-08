import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { lazy, Suspense } from 'react';
import { head } from '@/lib/civic';
import { publicIssuesOptions } from '@/lib/queries';
import { PageHeading, ConnectionNote } from '@/components/civic-ui';
const MapView=lazy(()=>import('@/components/community-map'));
export const Route=createFileRoute('/map')({head:()=>head('Community map'),loader:({context})=>context.queryClient.ensureQueryData(publicIssuesOptions()),component:MapPage});
function MapPage(){const {data}=useSuspenseQuery(publicIssuesOptions());return <><PageHeading eyebrow="A SHARED PERSPECTIVE" title="Your community, on the map" description="Explore local reports, one street at a time."/><div className="map-legend"><span><i className="live-dot"/>Submitted & under review</span><span><i className="legend-progress"/>In progress</span><span><i className="legend-resolved"/>Resolved</span></div><section className="panel"><ClientOnly fallback={<div className="map-surface">Loading map…</div>}><Suspense fallback={<div className="map-surface">Loading map…</div>}><MapView issues={data.complaints}/></Suspense></ClientOnly></section><p className="map-hint">Scroll or pinch to zoom. Select a report marker to see its details.</p>{data.error&&<ConnectionNote error={data.error}/>}</>;}
