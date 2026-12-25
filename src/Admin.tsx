import { useMemo, useState } from 'react';
import { AppSelect } from '@/ui/AppSelect';
import { WorldSettingsButton } from '@/world/WorldSettings';
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Coins,
  FileWarning,
  History,
  MoreHorizontal,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { Avatar, Badge, Button, Card, EmptyState, Logo, Modal, PageTitle, ProgressBar, Stars } from '@/components';
import {
  initialAdminDisputes,
  initialAdminUsers,
  initialModerationLog,
  initialSuspiciousTransactions,
  type AdminDispute,
  type AdminUser,
  type ModerationActionType,
  type ModerationLogEntry,
  type StrikeRecord,
  type SuspiciousTransaction,
  type SuspiciousTxStatus,
} from '@/data/adminMock';

type AdminTab = 'overview' | 'users' | 'disputes' | 'moderation' | 'transactions';

const ADMIN_STORAGE_KEY = 'xchange-admin-state-v1';

type AdminPersistedState = {
  users: AdminUser[];
  disputes: AdminDispute[];
  logs: ModerationLogEntry[];
  transactions: SuspiciousTransaction[];
};

function loadAdminState(): AdminPersistedState {
  try {
    const raw = localStorage.getItem(ADMIN_STORAGE_KEY);
    if (!raw) {
      return {
        users: initialAdminUsers,
        disputes: initialAdminDisputes,
        logs: initialModerationLog,
        transactions: initialSuspiciousTransactions,
      };
    }
    const parsed = JSON.parse(raw) as Partial<AdminPersistedState>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : initialAdminUsers,
      disputes: Array.isArray(parsed.disputes) ? parsed.disputes : initialAdminDisputes,
      logs: Array.isArray(parsed.logs) ? parsed.logs : initialModerationLog,
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : initialSuspiciousTransactions,
    };
  } catch {
    return {
      users: initialAdminUsers,
      disputes: initialAdminDisputes,
      logs: initialModerationLog,
      transactions: initialSuspiciousTransactions,
    };
  }
}

function nowStamp() {
  return 'Just now';
}

function statusTone(status: AdminUser['status']): 'cream' | 'pink' | 'cola' {
  if (status === 'Active') return 'cream';
  if (status === 'Cooldown') return 'pink';
  return 'cola';
}

function disputeTone(status: AdminDispute['status']): 'pink' | 'cream' | 'cola' {
  if (status === 'Open') return 'pink';
  if (status === 'Reviewing') return 'cream';
  return 'cola';
}

function riskTone(risk: SuspiciousTransaction['risk']): 'cola' | 'pink' | 'cream' {
  if (risk === 'High') return 'cola';
  if (risk === 'Medium') return 'pink';
  return 'cream';
}

export function AdminDashboard({ onExit }: { onExit: () => void }) {
  const initial = useMemo(() => loadAdminState(), []);
  const [tab, setTab] = useState<AdminTab>('overview');
  const [users, setUsers] = useState<AdminUser[]>(initial.users);
  const [disputes, setDisputes] = useState<AdminDispute[]>(initial.disputes);
  const [logs, setLogs] = useState<ModerationLogEntry[]>(initial.logs);
  const [transactions, setTransactions] = useState<SuspiciousTransaction[]>(initial.transactions);

  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [selectedDisputeId, setSelectedDisputeId] = useState<string | null>(null);
  const [selectedTxId, setSelectedTxId] = useState<string | null>(null);

  const [userQuery, setUserQuery] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState<'All' | AdminUser['status']>('All');
  const [disputeFilter, setDisputeFilter] = useState<'All' | AdminDispute['status']>('All');
  const [logFilter, setLogFilter] = useState<'All' | ModerationActionType>('All');
  const [logQuery, setLogQuery] = useState('');
  const [txFilter, setTxFilter] = useState<'All' | SuspiciousTxStatus>('All');

  const persist = (next: AdminPersistedState) => {
    setUsers(next.users);
    setDisputes(next.disputes);
    setLogs(next.logs);
    setTransactions(next.transactions);
    try {
      localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors in demo mode
    }
  };

  const makeLog = (actionType: ModerationActionType, targetUser: string, summary: string, rationale: string): ModerationLogEntry => ({
    id: `MOD-${Math.floor(1000 + Math.random() * 9000)}`,
    timestamp: nowStamp(),
    actor: 'Admin (Campus Ops)',
    actionType,
    targetUser,
    summary,
    rationale,
  });

  const handleIssueStrike = (userId: number, reason: StrikeRecord['reason'], note: string) => {
    const target = users.find((u) => u.id === userId);
    if (!target) return;
    const newStrike: StrikeRecord = {
      id: `st-${Date.now()}`,
      reason,
      note: note.trim() || `${reason} recorded by admin.`,
      issuedAt: 'Today',
      expiresAt: 'In 90 days',
      status: 'Active',
    };
    const nextStrikes = [newStrike, ...target.strikes];
    const activeCount = nextStrikes.filter((s) => s.status === 'Active').length;
    const nextStatus: AdminUser['status'] = activeCount >= 3 ? 'Suspended' : activeCount === 2 && target.status === 'Active' ? 'Cooldown' : target.status;

    const nextUsers = users.map((u) =>
      u.id === userId
        ? {
            ...u,
            status: nextStatus,
            suspensionReason: activeCount >= 3 ? 'Automatic 30-day suspension triggered at 3 active strikes.' : u.suspensionReason,
            suspensionUntil: activeCount >= 3 ? '30 days' : u.suspensionUntil,
            strikes: nextStrikes,
            reliabilityHistory: [
              {
                id: `rh-${Date.now()}`,
                date: 'Today',
                type: 'strike_issued' as const,
                title: `Strike #${activeCount} issued · ${reason}`,
                detail: newStrike.note,
              },
              ...u.reliabilityHistory,
            ],
          }
        : u,
    );

    const logEntry = makeLog(
      'Strike issued',
      target.name,
      `Issued strike #${activeCount} (${reason})`,
      newStrike.note,
    );
    persist({ users: nextUsers, disputes, logs: [logEntry, ...logs], transactions });
  };

  const handleClearStrike = (userId: number, strikeId: string, rationale: string) => {
    const target = users.find((u) => u.id === userId);
    if (!target) return;
    const nextStrikes = target.strikes.map((s) => (s.id === strikeId ? { ...s, status: 'Cleared' as const } : s));
    const nextUsers = users.map((u) =>
      u.id === userId
        ? {
            ...u,
            strikes: nextStrikes,
            reliabilityHistory: [
              {
                id: `rh-${Date.now()}`,
                date: 'Today',
                type: 'strike_cleared' as const,
                title: 'Strike cleared by admin',
                detail: rationale.trim() || 'Good-behaviour / appeal review.',
              },
              ...u.reliabilityHistory,
            ],
          }
        : u,
    );
    const logEntry = makeLog('Strike cleared', target.name, `Cleared strike ${strikeId}`, rationale.trim() || 'Cleared after review.');
    persist({ users: nextUsers, disputes, logs: [logEntry, ...logs], transactions });
  };

  const handleSuspendUser = (userId: number, durationLabel: string, reason: string, mode: 'Cooldown' | 'Suspended') => {
    const target = users.find((u) => u.id === userId);
    if (!target) return;
    const nextUsers = users.map((u) =>
      u.id === userId
        ? {
            ...u,
            status: mode,
            suspensionReason: reason.trim(),
            suspensionUntil: durationLabel,
            reliabilityHistory: [
              {
                id: `rh-${Date.now()}`,
                date: 'Today',
                type: 'suspended' as const,
                title: `Account placed on ${mode.toLowerCase()} (${durationLabel})`,
                detail: reason.trim(),
              },
              ...u.reliabilityHistory,
            ],
          }
        : u,
    );
    const logEntry = makeLog('Account suspended', target.name, `Set status to ${mode} (${durationLabel})`, reason.trim());
    persist({ users: nextUsers, disputes, logs: [logEntry, ...logs], transactions });
  };

  const handleReinstateUser = (userId: number, reason: string, clearActiveStrikes: boolean) => {
    const target = users.find((u) => u.id === userId);
    if (!target) return;
    const nextUsers = users.map((u) =>
      u.id === userId
        ? {
            ...u,
            status: 'Active' as const,
            suspensionReason: undefined,
            suspensionUntil: undefined,
            strikes: clearActiveStrikes ? u.strikes.map((s) => (s.status === 'Active' ? { ...s, status: 'Cleared' as const } : s)) : u.strikes,
            reliabilityHistory: [
              {
                id: `rh-${Date.now()}`,
                date: 'Today',
                type: 'reinstated' as const,
                title: 'Account reinstated to Active',
                detail: `${reason.trim()}${clearActiveStrikes ? ' (active strikes cleared)' : ''}`,
              },
              ...u.reliabilityHistory,
            ],
          }
        : u,
    );
    const logEntry = makeLog(
      'Account reinstated',
      target.name,
      `Reinstated account${clearActiveStrikes ? ' and cleared active strikes' : ''}`,
      reason.trim(),
    );
    persist({ users: nextUsers, disputes, logs: [logEntry, ...logs], transactions });
  };

  const handleResolveDispute = (
    disputeId: string,
    outcome: 'uphold_strike' | 'refund_learner' | 'release_tutor' | 'dismiss',
    note: string,
  ) => {
    const dispute = disputes.find((d) => d.id === disputeId);
    if (!dispute) return;

    const outcomeLabel =
      outcome === 'uphold_strike'
        ? 'Upheld report & issued 1 strike'
        : outcome === 'refund_learner'
          ? `Refunded ${dispute.pointsInEscrow} pts to learner`
          : outcome === 'release_tutor'
            ? `Released ${dispute.pointsInEscrow} pts to tutor`
            : 'Dismissed dispute';

    const nextStatus: AdminDispute['status'] = outcome === 'dismiss' ? 'Dismissed' : 'Resolved';
    const nextDisputes = disputes.map((d) =>
      d.id === disputeId ? { ...d, status: nextStatus, resolutionNote: note.trim(), resolutionOutcome: outcomeLabel } : d,
    );

    let nextUsers = users;
    if (outcome === 'uphold_strike') {
      const target = users.find((u) => u.id === dispute.reportedUserId);
      if (target) {
        const strike: StrikeRecord = {
          id: `st-${Date.now()}`,
          reason: dispute.category === 'Session no-show' ? 'No-show' : dispute.category === 'Points dispute' ? 'Points abuse' : 'Conduct',
          note: note.trim() || `Upheld ${dispute.id}: ${dispute.title}`,
          issuedAt: 'Today',
          expiresAt: 'In 90 days',
          status: 'Active',
        };
        const updatedStrikes = [strike, ...target.strikes];
        const activeCount = updatedStrikes.filter((s) => s.status === 'Active').length;
        const nextUserStatus: AdminUser['status'] = activeCount >= 3 ? 'Suspended' : activeCount === 2 && target.status === 'Active' ? 'Cooldown' : target.status;
        nextUsers = users.map((u) =>
          u.id === target.id
            ? {
                ...u,
                status: nextUserStatus,
                strikes: updatedStrikes,
                reliabilityHistory: [
                  {
                    id: `rh-${Date.now()}`,
                    date: 'Today',
                    type: 'strike_issued' as const,
                    title: `Strike #${activeCount} issued from ${dispute.id}`,
                    detail: strike.note,
                  },
                  ...u.reliabilityHistory,
                ],
              }
            : u,
        );
      }
    }

    const logEntry = makeLog(
      'Dispute resolved',
      dispute.reportedUserName,
      `${dispute.id}: ${outcomeLabel}`,
      note.trim() || dispute.title,
    );
    persist({ users: nextUsers, disputes: nextDisputes, logs: [logEntry, ...logs], transactions });
    setSelectedDisputeId(null);
  };

  const handleUpdateTx = (txId: string, nextStatus: SuspiciousTxStatus, note: string) => {
    const tx = transactions.find((t) => t.id === txId);
    if (!tx) return;
    const nextTransactions = transactions.map((t) =>
      t.id === txId ? { ...t, status: nextStatus, adminNote: note.trim() || t.adminNote } : t,
    );
    const logEntry = makeLog(
      'Transaction flagged',
      `${tx.fromUser} ↔ ${tx.toUser}`,
      `${tx.id} marked ${nextStatus} (${tx.points} pts · ${tx.pattern})`,
      note.trim() || tx.signalDetail,
    );
    persist({ users, disputes, logs: [logEntry, ...logs], transactions: nextTransactions });
    setSelectedTxId(null);
  };

  const openDisputesCount = disputes.filter((d) => d.status === 'Open' || d.status === 'Reviewing').length;
  const flaggedTxCount = transactions.filter((t) => t.status === 'Flagged' || t.status === 'Investigating').length;
  const restrictedUsersCount = users.filter((u) => u.status !== 'Active').length;
  const totalActiveStrikes = users.reduce((sum, u) => sum + u.strikes.filter((s) => s.status === 'Active').length, 0);

  const filteredUsers = users.filter((u) => {
    const matchesStatus = userStatusFilter === 'All' || u.status === userStatusFilter;
    const matchesQuery = `${u.name} ${u.email} ${u.branch}`.toLowerCase().includes(userQuery.toLowerCase());
    return matchesStatus && matchesQuery;
  });

  const filteredDisputes = disputes.filter((d) => disputeFilter === 'All' || d.status === disputeFilter);
  const filteredLogs = logs.filter((l) => {
    const matchesType = logFilter === 'All' || l.actionType === logFilter;
    const matchesQuery = `${l.targetUser} ${l.summary} ${l.rationale}`.toLowerCase().includes(logQuery.toLowerCase());
    return matchesType && matchesQuery;
  });
  const filteredTxs = transactions.filter((t) => txFilter === 'All' || t.status === txFilter);

  const selectedUser = users.find((u) => u.id === selectedUserId) || null;
  const selectedDispute = disputes.find((d) => d.id === selectedDisputeId) || null;
  const selectedTx = transactions.find((t) => t.id === selectedTxId) || null;

  return (
    <div className="admin-view">
      <div className="admin-top">
        <Logo />
        <div>
          <WorldSettingsButton />
          <Badge tone="cream"><ShieldCheck size={13} /> Admin workspace</Badge>
          <button onClick={onExit}>Return to student view <ArrowRight size={14} /></button>
        </div>
      </div>

      <div className="admin-content">
        <PageTitle
          eyebrow="Campus operations"
          title="Good afternoon, admin."
          description="Manage student reliability, three-strike enforcement, disputes, moderation logs, and collusion monitoring."
          action={
            <div className="admin-header-pills">
              <Badge tone="pink">{openDisputesCount} open disputes</Badge>
              <Badge tone="cola">{flaggedTxCount} tx alerts</Badge>
            </div>
          }
        />

        <div className="tabs-row admin-tabs-row">
          <div className="tabs">
            <button className={tab === 'overview' ? 'active' : ''} onClick={() => setTab('overview')}>Overview</button>
            <button className={tab === 'users' ? 'active' : ''} onClick={() => setTab('users')}>
              Users <span>{users.length}</span>
            </button>
            <button className={tab === 'disputes' ? 'active' : ''} onClick={() => setTab('disputes')}>
              Disputes & Strikes {openDisputesCount > 0 && <span>{openDisputesCount}</span>}
            </button>
            <button className={tab === 'moderation' ? 'active' : ''} onClick={() => setTab('moderation')}>
              Moderation Log
            </button>
            <button className={tab === 'transactions' ? 'active' : ''} onClick={() => setTab('transactions')}>
              Transaction Monitor {flaggedTxCount > 0 && <span>{flaggedTxCount}</span>}
            </button>
          </div>
        </div>

        {tab === 'overview' && (
          <>
            <div className="admin-stats">
              <Card>
                <span>Managed accounts</span>
                <strong>{users.length}</strong>
                <small className="positive">{restrictedUsersCount} restricted · {users.length - restrictedUsersCount} active</small>
              </Card>
              <Card>
                <span>Active strikes</span>
                <strong>{totalActiveStrikes}</strong>
                <small className="warning-text">3-strike auto-suspension</small>
              </Card>
              <Card>
                <span>Open disputes</span>
                <strong>{openDisputesCount}</strong>
                <small className="warning-text">Needs admin decision</small>
              </Card>
              <Card>
                <span>Collusion alerts</span>
                <strong>{flaggedTxCount}</strong>
                <small className="warning-text">Suspicious point patterns</small>
              </Card>
            </div>

            <div className="admin-columns">
              <Card className="admin-table">
                <div className="card-heading">
                  <div><span className="card-eyebrow">Needs attention</span><h3>Recent reports & disputes</h3></div>
                  <Button variant="soft" size="sm" onClick={() => setTab('disputes')}>View all</Button>
                </div>
                {disputes.map((dispute) => (
                  <button
                    type="button"
                    className="report-row report-row-btn"
                    key={dispute.id}
                    onClick={() => setSelectedDisputeId(dispute.id)}
                  >
                    <Avatar initials={dispute.reportedUserInitials} tone="pink" size="sm" />
                    <div>
                      <strong>{dispute.title}</strong>
                      <span>{dispute.reportedUserName} · {dispute.category} · {dispute.createdAt}</span>
                    </div>
                    <Badge tone={disputeTone(dispute.status)}>{dispute.status}</Badge>
                    <ChevronRight size={15} />
                  </button>
                ))}
              </Card>

              <Card className="admin-table">
                <div className="card-heading">
                  <div><span className="card-eyebrow">Reliability health</span><h3>Campus overview</h3></div>
                  <MoreHorizontal size={17} />
                </div>
                <div className="admin-health">
                  <div><span>On-time completion</span><strong>96.4%</strong><ProgressBar value={96} tone="cola" /></div>
                  <div><span>Healthy accounts</span><strong>{Math.round(((users.length - restrictedUsersCount) / users.length) * 100)}%</strong><ProgressBar value={Math.round(((users.length - restrictedUsersCount) / users.length) * 100)} tone="pink" /></div>
                  <div><span>Disputes resolved</span><strong>{disputes.filter((d) => d.status === 'Resolved' || d.status === 'Dismissed').length}/{disputes.length}</strong><ProgressBar value={Math.round((disputes.filter((d) => d.status === 'Resolved' || d.status === 'Dismissed').length / disputes.length) * 100)} tone="cream" /></div>
                </div>
                <div className="admin-note">
                  <ShieldCheck size={16} />
                  <span>Every strike, suspension, and flag review is recorded in the Moderation Log.</span>
                </div>
              </Card>
            </div>
          </>
        )}

        {tab === 'users' && (
          <Card className="admin-table">
            <div className="admin-toolbar">
              <div className="big-search">
                <Search size={16} />
                <input
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  placeholder="Search students by name, college email, or department..."
                />
              </div>
              <div className="filter-pills">
                {(['All', 'Active', 'Cooldown', 'Suspended'] as const).map((status) => (
                  <button
                    key={status}
                    className={userStatusFilter === status ? 'active' : ''}
                    onClick={() => setUserStatusFilter(status)}
                  >
                    {status}
                  </button>
                ))}
              </div>
            </div>

            <div className="admin-user-list">
              {filteredUsers.map((user) => {
                const activeStrikes = user.strikes.filter((s) => s.status === 'Active').length;
                return (
                  <div className="admin-user-row" key={user.id}>
                    <Avatar initials={user.initials} tone={user.accent} />
                    <div className="admin-user-info">
                      <div className="admin-user-name">
                        <strong>{user.name}</strong>
                        {user.verified && <span className="verified"><Check size={10} /></span>}
                        <Badge tone={statusTone(user.status)} dot>{user.status}</Badge>
                      </div>
                      <span>{user.email} · {user.branch} ({user.year})</span>
                    </div>
                    <div className="admin-user-metrics">
                      <div>
                        <small>On-time</small>
                        <strong>{user.onTimeRate}%</strong>
                      </div>
                      <div>
                        <small>Sessions</small>
                        <strong>{user.sessionsCompleted}</strong>
                      </div>
                      <div>
                        <small>Active strikes</small>
                        <strong className={activeStrikes >= 2 ? 'strike-warn' : ''}>{activeStrikes} / 3</strong>
                      </div>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => setSelectedUserId(user.id)}>
                      Manage <ChevronRight size={14} />
                    </Button>
                  </div>
                );
              })}
              {filteredUsers.length === 0 && (
                <EmptyState
                  icon={<Users size={24} />}
                  title="No matching students"
                  description="Try clearing your search or status filter."
                />
              )}
            </div>
          </Card>
        )}

        {tab === 'disputes' && (
          <Card className="admin-table">
            <div className="admin-toolbar">
              <div>
                <span className="card-eyebrow">Dispute queue</span>
                <h3>Session disputes & conduct reports</h3>
              </div>
              <div className="filter-pills">
                {(['All', 'Open', 'Reviewing', 'Resolved', 'Dismissed'] as const).map((status) => (
                  <button
                    key={status}
                    className={disputeFilter === status ? 'active' : ''}
                    onClick={() => setDisputeFilter(status)}
                  >
                    {status}
                  </button>
                ))}
              </div>
            </div>

            <div className="admin-dispute-list">
              {filteredDisputes.map((dispute) => (
                <div className="admin-dispute-row" key={dispute.id}>
                  <Avatar initials={dispute.reportedUserInitials} tone="pink" />
                  <div className="admin-dispute-main">
                    <div className="admin-dispute-top">
                      <span className="mono-id">{dispute.id}</span>
                      <Badge tone={disputeTone(dispute.status)}>{dispute.status}</Badge>
                      <Badge tone="cream">{dispute.category}</Badge>
                      {dispute.pointsInEscrow > 0 && <span className="escrow-pill"><Coins size={12} /> {dispute.pointsInEscrow} pts escrow</span>}
                    </div>
                    <strong>{dispute.title}</strong>
                    <p>Reported: <b>{dispute.reportedUserName}</b> · Reporter: {dispute.reporterName} · {dispute.createdAt}</p>
                    {dispute.resolutionOutcome && (
                      <div className="resolution-banner">
                        <CheckCircle2 size={13} /> <span>{dispute.resolutionOutcome}</span>
                      </div>
                    )}
                  </div>
                  <Button
                    variant={dispute.status === 'Open' || dispute.status === 'Reviewing' ? 'primary' : 'outline'}
                    size="sm"
                    onClick={() => setSelectedDisputeId(dispute.id)}
                  >
                    {dispute.status === 'Open' || dispute.status === 'Reviewing' ? 'Resolve' : 'View'}
                  </Button>
                </div>
              ))}
              {filteredDisputes.length === 0 && (
                <EmptyState
                  icon={<FileWarning size={24} />}
                  title="No disputes in this filter"
                  description="All reports in this category have been handled."
                />
              )}
            </div>
          </Card>
        )}

        {tab === 'moderation' && (
          <Card className="admin-table">
            <div className="admin-toolbar">
              <div className="big-search">
                <Search size={16} />
                <input
                  value={logQuery}
                  onChange={(e) => setLogQuery(e.target.value)}
                  placeholder="Search moderation history by student, summary, or rationale..."
                />
              </div>
              <div className="filter-pills">
                {(['All', 'Strike issued', 'Strike cleared', 'Dispute resolved', 'Account suspended', 'Account reinstated', 'Transaction flagged'] as const).map((action) => (
                  <button
                    key={action}
                    className={logFilter === action ? 'active' : ''}
                    onClick={() => setLogFilter(action)}
                  >
                    {action}
                  </button>
                ))}
              </div>
            </div>

            <div className="mod-log-list">
              {filteredLogs.map((entry) => (
                <div className="mod-log-row" key={entry.id}>
                  <div className="mod-log-icon"><History size={16} /></div>
                  <div className="mod-log-main">
                    <div className="mod-log-head">
                      <Badge tone={entry.actionType.includes('suspended') || entry.actionType.includes('Strike issued') ? 'cola' : entry.actionType.includes('reinstated') || entry.actionType.includes('cleared') ? 'cream' : 'pink'}>
                        {entry.actionType}
                      </Badge>
                      <strong>{entry.targetUser}</strong>
                      <span>{entry.timestamp} · {entry.actor}</span>
                    </div>
                    <p className="mod-summary">{entry.summary}</p>
                    <small className="mod-rationale">{entry.rationale}</small>
                  </div>
                </div>
              ))}
              {filteredLogs.length === 0 && (
                <EmptyState
                  icon={<History size={24} />}
                  title="No moderation entries found"
                  description="Try a different search term or action filter."
                />
              )}
            </div>
          </Card>
        )}

        {tab === 'transactions' && (
          <Card className="admin-table">
            <div className="admin-toolbar">
              <div>
                <span className="card-eyebrow">Anti-collusion engine</span>
                <h3>Suspicious transaction monitoring</h3>
              </div>
              <div className="filter-pills">
                {(['All', 'Flagged', 'Investigating', 'Frozen', 'Cleared'] as const).map((status) => (
                  <button
                    key={status}
                    className={txFilter === status ? 'active' : ''}
                    onClick={() => setTxFilter(status)}
                  >
                    {status}
                  </button>
                ))}
              </div>
            </div>

            <div className="tx-monitor-list">
              {filteredTxs.map((tx) => (
                <div className="tx-monitor-row" key={tx.id}>
                  <div className="tx-pair">
                    <Avatar initials={tx.fromInitials} tone="cola" size="sm" />
                    <ArrowRight size={13} />
                    <Avatar initials={tx.toInitials} tone="pink" size="sm" />
                  </div>
                  <div className="tx-monitor-main">
                    <div className="tx-monitor-top">
                      <span className="mono-id">{tx.id}</span>
                      <Badge tone={riskTone(tx.risk)}>{tx.risk} risk</Badge>
                      <Badge tone={tx.status === 'Cleared' ? 'cream' : tx.status === 'Frozen' ? 'cola' : 'pink'}>{tx.status}</Badge>
                      <span className="tx-meta">{tx.detectedAt}</span>
                    </div>
                    <strong>{tx.pattern}: {tx.fromUser} ↔ {tx.toUser}</strong>
                    <p>{tx.signalDetail}</p>
                    <small>{tx.points} pts across {tx.occurrences} sessions{tx.adminNote ? ` · Note: ${tx.adminNote}` : ''}</small>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setSelectedTxId(tx.id)}>
                    Review
                  </Button>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>

      {selectedUser && (
        <UserManagementModal
          user={selectedUser}
          onClose={() => setSelectedUserId(null)}
          onIssueStrike={handleIssueStrike}
          onClearStrike={handleClearStrike}
          onSuspend={handleSuspendUser}
          onReinstate={handleReinstateUser}
        />
      )}

      {selectedDispute && (
        <DisputeResolutionModal
          dispute={selectedDispute}
          onClose={() => setSelectedDisputeId(null)}
          onResolve={handleResolveDispute}
        />
      )}

      {selectedTx && (
        <TransactionReviewModal
          tx={selectedTx}
          onClose={() => setSelectedTxId(null)}
          onUpdate={handleUpdateTx}
        />
      )}
    </div>
  );
}

function UserManagementModal({
  user,
  onClose,
  onIssueStrike,
  onClearStrike,
  onSuspend,
  onReinstate,
}: {
  user: AdminUser;
  onClose: () => void;
  onIssueStrike: (userId: number, reason: StrikeRecord['reason'], note: string) => void;
  onClearStrike: (userId: number, strikeId: string, rationale: string) => void;
  onSuspend: (userId: number, duration: string, reason: string, mode: 'Cooldown' | 'Suspended') => void;
  onReinstate: (userId: number, reason: string, clearActiveStrikes: boolean) => void;
}) {
  const [section, setSection] = useState<'reliability' | 'strikes' | 'account'>('reliability');
  const [strikeReason, setStrikeReason] = useState<StrikeRecord['reason']>('No-show');
  const [strikeNote, setStrikeNote] = useState('');
  const [suspendMode, setSuspendMode] = useState<'Cooldown' | 'Suspended'>('Suspended');
  const [suspendDuration, setSuspendDuration] = useState('30 days');
  const [suspendReason, setSuspendReason] = useState('');
  const [reinstateReason, setReinstateReason] = useState('');
  const [clearOnReinstate, setClearOnReinstate] = useState(true);

  const activeStrikes = user.strikes.filter((s) => s.status === 'Active');

  return (
    <Modal title={`Manage · ${user.name}`} onClose={onClose}>
      <div className="request-profile">
        <Avatar initials={user.initials} tone={user.accent} size="lg" />
        <div>
          <strong>{user.name} <Badge tone={statusTone(user.status)}>{user.status}</Badge></strong>
          <span>{user.email} · {user.branch}</span>
        </div>
        <Stars rating={user.rating} />
      </div>

      <div className="admin-modal-metrics">
        <div><small>On-time rate</small><strong>{user.onTimeRate}%</strong></div>
        <div><small>Completed</small><strong>{user.sessionsCompleted}</strong></div>
        <div><small>No-shows</small><strong>{user.noShows}</strong></div>
        <div><small>Active strikes</small><strong>{activeStrikes.length} / 3</strong></div>
      </div>

      <div className="tabs admin-modal-tabs">
        <button className={section === 'reliability' ? 'active' : ''} onClick={() => setSection('reliability')}>Reliability history</button>
        <button className={section === 'strikes' ? 'active' : ''} onClick={() => setSection('strikes')}>Strikes ({activeStrikes.length})</button>
        <button className={section === 'account' ? 'active' : ''} onClick={() => setSection('account')}>Account status</button>
      </div>

      {section === 'reliability' && (
        <div className="reliability-timeline">
          {user.reliabilityHistory.map((ev) => (
            <div className="timeline-item" key={ev.id}>
              <div className={`timeline-dot dot-${ev.type}`} />
              <div>
                <div className="timeline-head">
                  <strong>{ev.title}</strong>
                  <span>{ev.date}</span>
                </div>
                <p>{ev.detail}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {section === 'strikes' && (
        <div className="strike-panel">
          <div className="strike-list">
            {user.strikes.length === 0 && <p className="muted-copy">No strikes on record for this student.</p>}
            {user.strikes.map((strike) => (
              <div className="strike-item" key={strike.id}>
                <div>
                  <div className="strike-item-top">
                    <Badge tone={strike.status === 'Active' ? 'cola' : 'cream'}>{strike.status}</Badge>
                    <strong>{strike.reason}</strong>
                    <span>{strike.issuedAt} · Expires {strike.expiresAt}</span>
                  </div>
                  <p>{strike.note}</p>
                </div>
                {strike.status === 'Active' && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onClearStrike(user.id, strike.id, 'Cleared by admin after appeal/review.')}
                  >
                    Clear
                  </Button>
                )}
              </div>
            ))}
          </div>

          <div className="admin-subform">
            <span className="card-eyebrow">Issue new strike</span>
            <label className="field-label">Reason</label>
            <AppSelect className="field" value={strikeReason} onChange={(e) => setStrikeReason(e.target.value as StrikeRecord['reason'])}>
              <option value="No-show">No-show</option>
              <option value="Late cancellation">Late cancellation</option>
              <option value="Conduct">Conduct</option>
              <option value="Points abuse">Points abuse</option>
            </AppSelect>
            <label className="field-label">Admin note</label>
            <textarea
              className="field textarea"
              value={strikeNote}
              onChange={(e) => setStrikeNote(e.target.value)}
              placeholder="Document evidence or session ID..."
            />
            <div className="modal-actions">
              <Button
                size="sm"
                onClick={() => {
                  onIssueStrike(user.id, strikeReason, strikeNote);
                  setStrikeNote('');
                }}
              >
                <AlertTriangle size={14} /> Issue strike
              </Button>
            </div>
          </div>
        </div>
      )}

      {section === 'account' && (
        <div className="account-control-panel">
          {user.status !== 'Active' ? (
            <div className="admin-subform">
              <div className="suspension-box">
                <Ban size={16} />
                <div>
                  <strong>Currently {user.status} ({user.suspensionUntil || 'Indefinite'})</strong>
                  <p>{user.suspensionReason || 'Restricted by moderation.'}</p>
                </div>
              </div>
              <label className="field-label">Reinstatement rationale</label>
              <textarea
                className="field textarea"
                value={reinstateReason}
                onChange={(e) => setReinstateReason(e.target.value)}
                placeholder="Explain why this account is being reinstated..."
              />
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={clearOnReinstate}
                  onChange={(e) => setClearOnReinstate(e.target.checked)}
                />
                <span>Also clear active strikes on reinstatement</span>
              </label>
              <div className="modal-actions">
                <Button
                  onClick={() => {
                    onReinstate(user.id, reinstateReason || 'Reinstated after admin review.', clearOnReinstate);
                    setReinstateReason('');
                  }}
                >
                  <UserCheck size={15} /> Reinstate account
                </Button>
              </div>
            </div>
          ) : (
            <div className="admin-subform">
              <span className="card-eyebrow">Suspend or restrict account</span>
              <label className="field-label">Restriction type</label>
              <AppSelect className="field" value={suspendMode} onChange={(e) => setSuspendMode(e.target.value as 'Cooldown' | 'Suspended')}>
                <option value="Cooldown">Cooldown (booking pause)</option>
                <option value="Suspended">Full suspension</option>
              </AppSelect>
              <label className="field-label">Duration</label>
              <AppSelect className="field" value={suspendDuration} onChange={(e) => setSuspendDuration(e.target.value)}>
                <option value="7 days">7 days</option>
                <option value="14 days">14 days</option>
                <option value="30 days">30 days</option>
                <option value="Permanent">Permanent</option>
              </AppSelect>
              <label className="field-label">Reason (logged to moderation history)</label>
              <textarea
                className="field textarea"
                value={suspendReason}
                onChange={(e) => setSuspendReason(e.target.value)}
                placeholder="Provide a clear reason for suspension..."
              />
              <div className="modal-actions">
                <Button
                  disabled={!suspendReason.trim()}
                  onClick={() => {
                    onSuspend(user.id, suspendDuration, suspendReason, suspendMode);
                    setSuspendReason('');
                  }}
                >
                  <Ban size={15} /> Apply {suspendMode.toLowerCase()}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

function DisputeResolutionModal({
  dispute,
  onClose,
  onResolve,
}: {
  dispute: AdminDispute;
  onClose: () => void;
  onResolve: (disputeId: string, outcome: 'uphold_strike' | 'refund_learner' | 'release_tutor' | 'dismiss', note: string) => void;
}) {
  const [outcome, setOutcome] = useState<'uphold_strike' | 'refund_learner' | 'release_tutor' | 'dismiss'>('uphold_strike');
  const [note, setNote] = useState(dispute.resolutionNote || '');
  const isClosed = dispute.status === 'Resolved' || dispute.status === 'Dismissed';

  return (
    <Modal title={`${dispute.id} · ${dispute.category}`} onClose={onClose}>
      <div className="dispute-detail-box">
        <div className="dispute-detail-head">
          <strong>{dispute.title}</strong>
          <Badge tone={disputeTone(dispute.status)}>{dispute.status}</Badge>
        </div>
        <p className="muted-copy">
          Reported: <b>{dispute.reportedUserName}</b> · Reporter: <b>{dispute.reporterName}</b>
          {dispute.sessionDate ? ` · ${dispute.sessionDate}` : ''}
        </p>
        {dispute.pointsInEscrow > 0 && (
          <div className="escrow-banner"><Coins size={14} /> <span>{dispute.pointsInEscrow} points currently held in escrow</span></div>
        )}
      </div>

      <div className="statement-card">
        <span className="card-eyebrow">Reporter statement</span>
        <p>{dispute.reporterStatement}</p>
      </div>
      {dispute.respondentStatement && (
        <div className="statement-card">
          <span className="card-eyebrow">Respondent statement</span>
          <p>{dispute.respondentStatement}</p>
        </div>
      )}
      <div className="statement-card evidence">
        <span className="card-eyebrow">System evidence</span>
        <p>{dispute.evidenceSummary}</p>
      </div>

      {isClosed ? (
        <div className="resolution-banner">
          <CheckCircle2 size={15} />
          <div>
            <strong>{dispute.resolutionOutcome}</strong>
            {dispute.resolutionNote && <p>{dispute.resolutionNote}</p>}
          </div>
        </div>
      ) : (
        <div className="admin-subform">
          <label className="field-label">Resolution action</label>
          <AppSelect className="field" value={outcome} onChange={(e) => setOutcome(e.target.value as typeof outcome)}>
            <option value="uphold_strike">Uphold report & issue 1 strike</option>
            <option value="refund_learner">Refund escrow points to learner</option>
            <option value="release_tutor">Release escrow points to tutor</option>
            <option value="dismiss">Dismiss dispute (no action)</option>
          </AppSelect>
          <label className="field-label">Resolution note</label>
          <textarea
            className="field textarea"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Record decision rationale for the moderation log..."
          />
          <div className="modal-actions">
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button onClick={() => onResolve(dispute.id, outcome, note)}>
              <Check size={15} /> Confirm resolution
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

function TransactionReviewModal({
  tx,
  onClose,
  onUpdate,
}: {
  tx: SuspiciousTransaction;
  onClose: () => void;
  onUpdate: (txId: string, status: SuspiciousTxStatus, note: string) => void;
}) {
  const [status, setStatus] = useState<SuspiciousTxStatus>(tx.status === 'Flagged' ? 'Frozen' : tx.status);
  const [note, setNote] = useState(tx.adminNote || '');

  return (
    <Modal title={`${tx.id} · Collusion Review`} onClose={onClose}>
      <div className="dispute-detail-box">
        <div className="dispute-detail-head">
          <strong>{tx.pattern}</strong>
          <Badge tone={riskTone(tx.risk)}>{tx.risk} risk</Badge>
        </div>
        <p className="muted-copy">
          Accounts: <b>{tx.fromUser}</b> ↔ <b>{tx.toUser}</b> · {tx.points} pts ({tx.occurrences} occurrences)
        </p>
      </div>

      <div className="statement-card evidence">
        <span className="card-eyebrow">Detection signal</span>
        <p>{tx.signalDetail}</p>
      </div>

      <div className="admin-subform">
        <label className="field-label">Review decision</label>
        <AppSelect className="field" value={status} onChange={(e) => setStatus(e.target.value as SuspiciousTxStatus)}>
          <option value="Frozen">Freeze points & flag accounts</option>
          <option value="Investigating">Keep under investigation</option>
          <option value="Cleared">Mark legitimate & clear flag</option>
        </AppSelect>
        <label className="field-label">Reviewer note</label>
        <textarea
          className="field textarea"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Document your findings..."
        />
        <div className="modal-actions">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={() => onUpdate(tx.id, status, note)}>
            <ShieldAlert size={15} /> Save decision
          </Button>
        </div>
      </div>
    </Modal>
  );
}
