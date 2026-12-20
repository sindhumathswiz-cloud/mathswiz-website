'use client';

import { useEffect, useState } from 'react';
import { Swords, Users, Check, X, Loader2, Trophy, Plus } from 'lucide-react';
import { EmptyState, ErrorState, getJson, PANEL, ROW, RowsSkeleton, Screen, ScreenHeader, TAG } from '../_components/screen';
import { toast } from 'react-hot-toast';

export default function PeerChallengesPage() {
  const [peers, setPeers] = useState<any[]>([]);
  const [incoming, setIncoming] = useState<any[]>([]);
  const [active, setActive] = useState<any[]>([]);
  const [completed, setCompleted] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [selectedPeer, setSelectedPeer] = useState('');
  const [topic, setTopic] = useState('');
  const [processing, setProcessing] = useState<string | null>(null);
  const [userId, setUserId] = useState<string>('');

  useEffect(() => {
    fetch('/api/user/status').then(res => res.json()).then(data => {
      if (data.success) setUserId(data.user.id);
    });

    void loadChallenges();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [failed, setFailed] = useState(false);
  function loadChallenges() {
    return Promise.all([
      getJson('/api/student/challenges'),
      getJson('/api/student/challenges?type=incoming'),
      getJson('/api/student/challenges?type=active'),
      getJson('/api/student/challenges?type=completed'),
    ]).then(([peersData, incomingData, activeData, completedData]) => {
      if (peersData.success) setPeers(peersData.peers || []);
      if (incomingData.success) setIncoming(incomingData.challenges || []);
      if (activeData.success) setActive(activeData.challenges || []);
      if (completedData.success) setCompleted(completedData.challenges || []);
      setFailed(false);
    }).catch(() => setFailed(true))
      .finally(() => setLoading(false));
  }
  const retry = () => { setLoading(true); void loadChallenges(); };

  const handleCreateChallenge = async () => {
    if (!selectedPeer || !topic) {
      toast.error('Please select a peer and enter a topic');
      return;
    }
    setProcessing('create');
    try {
      const res = await fetch('/api/student/challenges', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ opponentId: selectedPeer, topic }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success('Challenge sent!');
        setShowCreateForm(false);
        setSelectedPeer('');
        setTopic('');
      } else {
        toast.error(data.error || 'Failed to send challenge');
      }
    } catch {
      toast.error('Network error');
    } finally {
      setProcessing(null);
    }
  };

  const handleAction = async (challengeId: string, action: 'accept' | 'decline') => {
    setProcessing(challengeId);
    try {
      const res = await fetch('/api/student/challenges', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ challengeId, action }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(action === 'accept' ? 'Challenge accepted!' : 'Challenge declined');
        setIncoming(incoming.filter(c => c.id !== challengeId));
        if (action === 'accept') setActive([...active, data.challenge]);
      } else {
        toast.error(data.error || 'Action failed');
      }
    } catch {
      toast.error('Network error');
    } finally {
      setProcessing(null);
    }
  };

  const H2 = 'mb-3 font-display text-2xl font-semibold text-foreground';
  const opponentOf = (challenge: any) => (challenge.challengerId === userId ? challenge.opponent : challenge.challenger);

  return (
    <Screen width="max-w-4xl">
      <ScreenHeader
        title="Peer Challenges"
        description="Challenge your classmates and compete to improve"
        actions={
          <button
            type="button"
            onClick={() => setShowCreateForm(!showCreateForm)}
            aria-expanded={showCreateForm}
            aria-controls="new-peer-challenge"
            className="app-primary"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Challenge
          </button>
        }
      />

      {loading ? (
        <RowsSkeleton rows={3} label="Loading challenges" />
      ) : failed ? (
        <ErrorState message="Could not load your challenges." onRetry={retry} />
      ) : (
      <div className="space-y-8">
      {showCreateForm && (
        <form
          id="new-peer-challenge"
          onSubmit={(e) => { e.preventDefault(); handleCreateChallenge(); }}
          className={`${PANEL} p-5 sm:p-6`}
        >
          <h2 className="mb-4 text-lg font-bold text-foreground">Create a Challenge</h2>
          <div className="space-y-4">
            <div>
              <label htmlFor="peer-opponent" className="mb-1 block text-sm font-bold text-muted-ink">Select Opponent</label>
              <select id="peer-opponent" value={selectedPeer} onChange={(e) => setSelectedPeer(e.target.value)} className="app-field">
                <option value="">Choose a classmate...</option>
                {peers.map((peer) => (
                  <option key={peer.id} value={peer.id}>
                    {peer.firstName || peer.email}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="peer-topic" className="mb-1 block text-sm font-bold text-muted-ink">Topic</label>
              <input id="peer-topic" type="text" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g., Calculus, Trigonometry" className="app-field" />
            </div>
            <div className="flex flex-wrap gap-3">
              <button type="submit" disabled={processing === 'create'} className="app-secondary">
                {processing === 'create' ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" /> : <Swords className="h-4 w-4" aria-hidden="true" />}
                Send Challenge
              </button>
              <button type="button" onClick={() => setShowCreateForm(false)} className="app-secondary">
                Cancel
              </button>
            </div>
          </div>
        </form>
      )}

      {incoming.length > 0 && (
        <section>
          <h2 className={H2}>Incoming Challenges ({incoming.length})</h2>
          <ul className={`${PANEL} divide-y divide-border-subtle`}>
            {incoming.map((challenge) => (
              <li key={challenge.id} className={ROW}>
                <div>
                  <h3 className="text-lg font-bold text-foreground">{challenge.topic}</h3>
                  <p className="text-sm text-muted-ink">From: {challenge.challenger?.firstName || 'Classmate'}, {new Date(challenge.createdAt).toLocaleDateString()}</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => handleAction(challenge.id, 'accept')} disabled={processing === challenge.id} className="app-secondary">
                    <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    Accept
                  </button>
                  <button type="button" onClick={() => handleAction(challenge.id, 'decline')} disabled={processing === challenge.id} className="app-secondary">
                    <X className="h-4 w-4 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                    Decline
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {active.length > 0 && (
        <section>
          <h2 className={H2}>Active Challenges</h2>
          <ul className={`${PANEL} divide-y divide-border-subtle`}>
            {active.map((challenge) => (
              <li key={challenge.id} className={ROW}>
                <div>
                  <h3 className="text-lg font-bold text-foreground">{challenge.topic}</h3>
                  <p className="text-sm text-muted-ink">vs {opponentOf(challenge)?.firstName || 'Classmate'}</p>
                </div>
                <span className={TAG}>In Progress</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {completed.length > 0 && (
        <section>
          <h2 className={H2}>Completed Challenges</h2>
          <ul className={`${PANEL} divide-y divide-border-subtle`}>
            {completed.map((challenge) => {
              const winner = challenge.winnerId === challenge.challengerId ? challenge.challenger : challenge.opponent;
              return (
                <li key={challenge.id} className={ROW}>
                  <div>
                    <h3 className="text-lg font-bold text-foreground">{challenge.topic}</h3>
                    <p className="text-sm text-muted-ink">vs {opponentOf(challenge)?.firstName || 'Classmate'}</p>
                  </div>
                  {winner && (
                    <span className="inline-flex items-center gap-2 text-sm font-bold text-emerald-700 dark:text-emerald-400">
                      <Trophy className="h-4 w-4" aria-hidden="true" />
                      Winner: {winner?.firstName || 'Unknown'}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {incoming.length === 0 && active.length === 0 && completed.length === 0 && (
        <EmptyState icon={Users} title="No challenges yet" detail="Create a new challenge to get started!" />
      )}
      </div>
      )}
    </Screen>
  );
}
