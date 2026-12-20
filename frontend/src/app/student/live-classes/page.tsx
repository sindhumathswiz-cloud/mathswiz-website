'use client';

import { useEffect, useState } from 'react';
import { Calendar, Video, Clock, PlayCircle } from 'lucide-react';
import { EmptyState, ErrorState, getJson, PANEL, ROW, RowsSkeleton, Screen, ScreenHeader } from '../_components/screen';

export default function StudentLiveClassesPage() {
  const [upcoming, setUpcoming] = useState<any[]>([]);
  const [past, setPast] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = () =>
    getJson('/api/student/live-classes')
      .then(data => {
        if (data.success) {
          setUpcoming(data.upcoming || []);
          setPast(data.past || []);
        }
        setFailed(false);
      })
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));

  useEffect(() => { void load(); }, []);
  const retry = () => { setLoading(true); void load(); };

  const when = (cls: any, withEnd: boolean) => (
    <span className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-ink">
      <span className="flex items-center gap-1"><Calendar className="h-4 w-4" aria-hidden="true" />{new Date(cls.startTime).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
      <span className="flex items-center gap-1"><Clock className="h-4 w-4" aria-hidden="true" />{new Date(cls.startTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}{withEnd && <> to {new Date(cls.endTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</>}</span>
    </span>
  );

  return (
    <Screen width="max-w-6xl">
      <ScreenHeader title="Live Classes" description="Join your scheduled classes and watch recordings" />
      {loading ? (
        <RowsSkeleton rows={3} label="Loading live classes" />
      ) : failed ? (
        <ErrorState message="Could not load your classes." onRetry={retry} />
      ) : (
      <div className="space-y-8">
      <section>
        <h2 className="mb-3 font-display text-2xl font-semibold text-foreground">Upcoming Classes</h2>
        {upcoming.length === 0 ? (
          <EmptyState icon={Calendar} title="No upcoming classes scheduled." />
        ) : (
          <ul className={`${PANEL} divide-y divide-border-subtle`}>
            {upcoming.map((cls: any, i: number) => (
              <li key={cls.id} className={ROW}>
                <div>
                  <h3 className="text-lg font-bold text-foreground">{cls.title}</h3>
                  <p className="text-sm text-muted-ink">{cls.batch?.name}</p>
                  {when(cls, true)}
                </div>
                <a href={cls.meetingUrl} target="_blank" rel="noopener noreferrer" className={i === 0 ? 'app-primary' : 'app-secondary'}>
                  <Video className="h-4 w-4" aria-hidden="true" />Join Now
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      {past.length > 0 && (
        <section>
          <h2 className="mb-3 font-display text-2xl font-semibold text-foreground">Recordings</h2>
          <ul className={`${PANEL} divide-y divide-border-subtle`}>
            {past.map((cls: any) => (
              <li key={cls.id} className={ROW}>
                <div>
                  <h3 className="text-lg font-bold text-foreground">{cls.title}</h3>
                  <p className="text-sm text-muted-ink">{cls.batch?.name}</p>
                  {when(cls, false)}
                </div>
                {cls.recordingUrl && (
                  <a href={cls.recordingUrl} target="_blank" rel="noopener noreferrer" className="app-secondary">
                    <PlayCircle className="h-4 w-4" aria-hidden="true" />Watch Recording
                  </a>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      </div>
      )}
    </Screen>
  );
}
