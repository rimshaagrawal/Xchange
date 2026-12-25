import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppSelect } from '@/ui/AppSelect';
import { WorldSettingsButton } from '@/world/WorldSettings';
import { LocalClock } from '@/world/LocalClock';
import { useWorldProfile, WorldProfileEditor, PublicWorldProfile } from '@/world/UserWorldProfile';
import { formatZoned, nextSlotInstant, sessionDisplay } from '@/world/timezone';
import { playSound } from '@/audio/soundManager';
import {
  ArrowDownLeft, ArrowLeft, ArrowRight, Award, Bell, Bookmark, BookOpen, BrainCircuit, Calendar, CalendarCheck, Check, ChevronDown, ChevronRight,
  CircleAlert, CircleHelp, Clock3, Code2, Coins, Compass, Copy, Download, Edit3, ExternalLink, FileText, Filter, Flag, Flame, Heart, Home, Image, Info, Laptop, Lightbulb,
  Link as LinkIcon, ListFilter, Lock, LogOut, MapPin, Menu, MessageCircle, MessageSquare, Mic, Mic2, MicOff, MoreHorizontal, NotebookPen, PenTool, PhoneOff,
  Plus, RefreshCw, RotateCcw, Search, Send, Settings as SettingsIcon, ShieldCheck, SlidersHorizontal, Sparkles, Star, Target, ThumbsUp, Trophy, Upload, UserRound, Users, Video, VideoOff, WalletCards, X, Zap,
} from 'lucide-react';
import { Avatar, AVAILABILITY_STORAGE_KEY, Badge, BountyCard, Button, CALENDAR_DAYS, CALENDAR_SLOTS, Card, EmptyState, FavoriteButton, formatAvailabilitySummary, Kicker, loadAvailability, Logo, Modal, OverlappingCalendar, PageTitle, ProgressBar, SectionHeading, Stars, StudentCard, StudyBuddyCard, StudyBuddyOrbitPicker, useFavorites, WeeklyCalendar } from '@/components';
import { AdminDashboard } from '@/Admin';
import { WorldIcon, type WorldIconName } from '@/WorldIcon';
import { AuthPage } from '@/auth/AuthPages';
import { useAuth } from '@/auth/AuthProvider';
import { getRouteAccess } from '@/auth/routeAccess';
import { workspaceAccount } from '@/auth/workspaceAccount';
import { AnimatedNumber, Reveal } from '@/motion/MotionSystem';
import { useMotionPreferences } from '@/motion/preferences';
import ClickSpark from '@/vendor/react-bits/ClickSpark/ClickSpark';
import GradientText from '@/vendor/react-bits/GradientText/GradientText';
import { supabase } from '@/lib/supabase';
import {
  DomainAllowlistCard,
  IntroVideoCard,
  LanguagePreferenceCard,
  SkillEndorsementsCard,
} from '@/features/ProfileVerification';
import { PointsEconomyPanel } from '@/features/PointsEconomy';
import { AvailableTutorsForDoubt, ShortVideoDoubtRecorder } from '@/features/DoubtExtras';
import {
  GroupAvailabilityFinder,
  PodTutorAndRotation,
  SeasonalEventsAndChallenges,
} from '@/features/PodsCommunitiesExtras';
import { SessionSafetyControlsBar } from '@/features/SessionExtras';
import { NoShowDisputeModal, StudentTrustSafetyCard } from '@/features/TrustSafety';
import { categories, communities, leaderboard, notifications, pods, questions, skills, students, transactions, type BountyItem, type MeetingChatMessage, type SessionRecap, type Student, type StudyBuddyContract } from '@/data/mock';
import {
  clearImportedBusyEvents,
  getImportedBusySlotSet,
  loadImportedBusyEvents,
  previewIcsImport,
  saveImportedBusyEvents,
  type ImportedBusyEvent,
} from '@/lib/ics';
import {
  computeCompatibility,
  computeZonedCalendar,
  studentSchedule,
  getLocalTimezoneLabel,
  GOOGLE_REQUIRED_SCOPES,
  isGoogleOAuthConfigured,
  isStudentAvailableNow,
  loadGoogleCalendarState,
  saveGoogleCalendarState,
  type GoogleCalendarState,
} from '@/lib/scheduling';
import {
  adjustPointsBalance,
  claimBounty,
  completeSessionRecord,
  createBounty,
  createSessionRequest,
  getContractForPartner,
  getDemoAccount,
  getPointsBalance,
  getSessionById,
  listAllSessions,
  listBounties,
  listSessionsForAccount,
  listStudyBuddyContracts,
  logStudyBuddySession,
  resetDemoSessions,
  respondToSessionRequest,
  solveBounty,
  startStudyBuddyContract,
  subscribeToDataChanges,
  type CreateBountyInput,
} from '@/lib/api';
import {
  formatRecapMarkdown,
  generateRecap,
  getRecapById,
  getRecapBySessionId,
  loadRecaps,
  saveRecap,
  subscribeToRecaps,
  updateRecap,
} from '@/services/recap';
import {
  LEARNING_GOAL_OPTIONS,
  type Attempt,
  type ConfidenceLevel,
  type DemoAccount,
  type LearningGoalType,
  type QuizAnswer,
  type QuizQuestionType,
  type SessionRecord,
} from '@/lib/types';
import {
  discardInProgressAttempt,
  getInProgressAttempt,
  getLatestSubmittedAttempt,
  getSessionTopics,
  gradeQuizAttempt,
  isQuizUnlocked,
  listAttemptsForSession,
  mockQuizService,
  saveAttempt,
  saveSessionTopics,
  subscribeToQuizChanges,
  suggestSessionTopics,
} from '@/services/quiz';

const worldLabels: Record<string, string> = {
  '/dashboard': 'World Spawn', '/matches': 'Player Search', '/favorites': 'Saved Players',
  '/sessions': 'Quest Book', '/recaps': 'Quest Journal', '/doubts': 'Notice Board',
  '/pods': 'Guilds', '/communities': 'Villages', '/wallet': 'Emerald Inventory'
};
const worldNavIcons: Record<string, WorldIconName> = {
  '/dashboard': 'block', '/explore': 'map', '/matches': 'swords', '/favorites': 'chest',
  '/sessions': 'book', '/recaps': 'map', '/doubts': 'book', '/pods': 'tree',
  '/communities': 'block', '/wallet': 'emerald', '/leaderboard': 'crystal'
};

function learningProgress(sessions: SessionRecord[]) {
  const xp = sessions.filter((session) => session.status === 'Completed').length * 100;
  return { xp, level: Math.floor(xp / 1000) + 1, progress: xp % 1000 };
}

const navGroups = [
  { label: 'Workspace', items: [{ label: 'Overview', icon: Home, path: '/dashboard' }, { label: 'Find matches', icon: Compass, path: '/matches' }, { label: 'World Map', icon: Compass, path: '/explore' }, { label: 'Favourite tutors', icon: Bookmark, path: '/favorites' }, { label: 'My sessions', icon: CalendarCheck, path: '/sessions' }, { label: 'My Notes', icon: NotebookPen, path: '/recaps' }, { label: 'Doubt feed', icon: CircleHelp, path: '/doubts' }] },
  { label: 'Campus', items: [{ label: 'Study pods', icon: Users, path: '/pods' }, { label: 'Communities', icon: MessageSquare, path: '/communities' }, { label: 'Wallet & points', icon: WalletCards, path: '/wallet' }, { label: 'Messages', icon: MessageCircle, path: '/messages' }, { label: 'Rankings', icon: Trophy, path: '/leaderboard' }] },
  { label: 'Personal', items: [{ label: 'My profile', icon: UserRound, path: '/profile' }, { label: 'Settings', icon: SettingsIcon, path: '/settings' }] },
];

function go(path: string) {
  if (path === '/profile' || path.startsWith('/profile/')) playSound('chestOpen');
  window.history.pushState({}, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo(0, 0);
}

function usePath() {
  const [path, setPath] = useState(window.location.pathname);
  useEffect(() => { const handler = () => setPath(window.location.pathname); window.addEventListener('popstate', handler); return () => window.removeEventListener('popstate', handler); }, []);
  return path;
}

type LandingAuthMode = 'login' | 'signup';

function LandingNav({ onAuth }: { onAuth?: (mode: LandingAuthMode) => void }) {
  const [menuOpen, setMenuOpen] = useState(false);
  return <nav className="landing-nav"><Logo /><div className="landing-links"><button onClick={() => go('/how-it-works')}>How it works</button><button onClick={() => go('/explore')}>Explore skills</button><button onClick={() => go('/communities')}>Communities</button><button onClick={() => go('/how-it-works#safety')}>About</button></div><div className="landing-nav-actions"><button className="text-button" onClick={() => onAuth ? onAuth('login') : go('/login')}>Log in</button><Button size="sm" onClick={() => onAuth ? onAuth('signup') : go('/signup')}>Get started <ArrowRight size={15} /></Button></div>
    <WorldSettingsButton />
    <button className="mobile-menu" aria-label="Toggle navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X size={20} /> : <Menu size={20} />}</button>
    {menuOpen && <div className="public-mobile-links">{[
      ['How it works', '/how-it-works'], ['Explore skills', '/explore'], ['Communities', '/communities'],
      ['About', '/how-it-works#safety'], ['Log in', '/login'], ['Get started', '/signup']
    ].map(([label, path]) => <button key={path} onClick={() => {
      setMenuOpen(false);
      if (onAuth && (path === '/login' || path === '/signup')) onAuth(path === '/login' ? 'login' : 'signup');
      else go(path);
    }}>{label}</button>)}</div>}
  </nav>;
}

function PublicLayout({ children, onAuth }: { children: React.ReactNode; onAuth?: (mode: LandingAuthMode) => void }) {
  return <div className="public-shell"><LandingNav onAuth={onAuth} />{children}<footer className="public-footer"><div><Logo light /><p>Peer learning, powered by campus.</p></div><div className="footer-links"><div><strong>Explore</strong><button onClick={() => go('/explore')}>Find a skill</button><button onClick={() => go('/communities')}>Communities</button></div><div><strong>Company</strong><button onClick={() => go('/how-it-works')}>How it works</button><button onClick={() => go('/how-it-works#safety')}>Trust & safety</button></div><div><strong>Get started</strong><button onClick={() => onAuth ? onAuth('signup') : go('/signup')}>Create account</button><button onClick={() => onAuth ? onAuth('login') : go('/login')}>Log in</button></div></div><div className="footer-bottom"><span>© 2026 Xchange</span><span>Built for curious campuses</span></div></footer></div>;
}

function SidebarNavContent({
  path,
  account,
  pendingCount,
  favoritesCount,
  recapsCount,
  onNavigate,
}: {
  path: string;
  account: DemoAccount;
  pendingCount: number;
  favoritesCount: number;
  recapsCount: number;
  onNavigate?: () => void;
}) {
  const auth = useAuth();
  const handleNav = (target: string) => {
    go(target);
    onNavigate?.();
  };
  return (
    <>
      <div className="side-nav">
        {navGroups.map((group) => (
          <div key={group.label} className="nav-group">
            <span className="nav-label">{group.label}</span>
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = path === item.path || (item.path !== '/dashboard' && path.startsWith(item.path));
              return (
                <button
                  key={item.path}
                  className={`side-link ${active ? 'active' : ''}`}
                  onClick={() => handleNav(item.path)}
                >
                  {worldNavIcons[item.path] ? <WorldIcon name={worldNavIcons[item.path]} size={19} /> : <Icon size={17} />}
                  <span>{worldLabels[item.path] || item.label}</span>
                  {item.label === 'Messages' && <span className="side-count">2</span>}
                  {item.label === 'My sessions' && pendingCount > 0 && <span className="side-count">{pendingCount}</span>}
                  {item.label === 'Favourite tutors' && favoritesCount > 0 && <span className="side-count">{favoritesCount}</span>}
                  {item.label === 'My Notes' && recapsCount > 0 && <span className="side-count">{recapsCount}</span>}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <div className="side-bottom">
      <div className="profile-mini">
        <Avatar initials={account.initials} tone={account.accent} />
        <div>
          <strong>{account.name}</strong>
          <span>Tutor & learner · {account.year}</span>
        </div>
      </div>
        <div className="sidebar-level" title="100 XP per completed session">
          <WorldIcon name="crystal" size={24} />
          <div><strong>Level {learningProgress(listSessionsForAccount(account)).level}</strong>
            <ProgressBar value={learningProgress(listSessionsForAccount(account)).progress / 10} tone="cream" />
          </div>
        </div>
        <div className="streak-card">
          <div className="streak-icon"><Zap size={16} fill="currentColor" /></div>
          <div><strong>4 day streak</strong><span>Keep the momentum</span></div>
        </div>
        {auth.session?.user.app_metadata.role === 'admin' && <button className="side-link" onClick={() => handleNav('/admin')}>
          <ShieldCheck size={17} />
          <span>Admin view</span>
        </button>}
      </div>
    </>
  );
}

function Sidebar({
  path,
  account,
  pendingCount,
  favoritesCount,
  recapsCount,
}: {
  path: string;
  account: DemoAccount;
  pendingCount: number;
  favoritesCount: number;
  recapsCount: number;
}) {
  return (
    <aside className="sidebar">
      <div className="side-logo"><Logo light /></div>
      <SidebarNavContent path={path} account={account} pendingCount={pendingCount} favoritesCount={favoritesCount} recapsCount={recapsCount} />
    </aside>
  );
}

function AppHeader({
  title,
  account,
  onOpenMobileMenu,
}: {
  title?: string;
  account: DemoAccount;
  onOpenMobileMenu: () => void;
}) {
  const auth = useAuth();
  const [open, setOpen] = useState(false);
  const accountTrigger = useRef<HTMLButtonElement>(null);
  const accountMenu = useRef<HTMLDivElement>(null);
  const [logoutError, setLogoutError] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!accountTrigger.current?.contains(event.target as Node) && !accountMenu.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setOpen(false); accountTrigger.current?.focus(); }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [open]);
  return (
    <header className="app-header">
      <div className="header-left-group">
        <button
          type="button"
          className="mobile-app-menu"
          aria-label="Open navigation menu"
          onClick={onOpenMobileMenu}
        >
          <Menu size={20} />
        </button>
        <div className="mobile-app-logo"><Logo /></div>
        {title && <div className="header-context"><span>{title}</span></div>}
        {auth.demo && <span className="demo-session-label">Demo workspace</span>}
      </div>
      <div className="header-actions">
        <form className="header-search" onSubmit={(event) => { event.preventDefault(); go('/explore?q=' + encodeURIComponent(search.trim())); }}>
          <Search size={16} /><input aria-label="Search skills and players" placeholder="Search players, skills..." value={search} onChange={(event) => setSearch(event.target.value)} />
        </form>
        <WorldSettingsButton />
        <button className="header-icon" onClick={() => go('/notifications')} aria-label="Notifications"><Bell size={18} /><span className="notification-dot" /></button>
        <button ref={accountTrigger} className="header-avatar" onClick={() => setOpen(!open)} aria-label="Account menu" aria-expanded={open} aria-controls={open ? 'account-dropdown' : undefined}>
          <Avatar initials={account.initials} tone={account.accent} size="sm" />
          <ChevronDown size={14} />
        </button>
        {open && (
          <div ref={accountMenu} id="account-dropdown" className="account-menu">
            <div className="account-menu-head">
              <Avatar initials={account.initials} tone={account.accent} />
              <div>
                <strong>{account.name}</strong>
                <span>{account.email}</span>
              </div>
            </div>
            <button onClick={() => { go('/profile'); setOpen(false); }}><UserRound size={15} /> My profile</button>
            <button onClick={() => { go('/settings'); setOpen(false); }}><SettingsIcon size={15} /> Settings</button>
            <button className="danger-link" onClick={async () => {
              if (auth.demo) {
                auth.exitDemo(); setOpen(false); go('/');
                return;
              }
              const { error } = await supabase.auth.signOut();
              if (error) { setLogoutError(error.message); return; }
              setLogoutError(''); setOpen(false); go('/');
            }}><LogOut size={15} /> Log out</button>
            {logoutError && <p role="alert" className="otp-error">{logoutError}</p>}
          </div>
        )}
      </div>
    </header>
  );
}

function AppLayout({
  path,
  account,
  pendingCount,
  favoritesCount,
  recapsCount,
  children,
  title,
}: {
  path: string;
  account: DemoAccount;
  pendingCount: number;
  favoritesCount: number;
  recapsCount: number;
  children: React.ReactNode;
  title?: string;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  return (
    <div className="app-shell">
      <Sidebar path={path} account={account} pendingCount={pendingCount} favoritesCount={favoritesCount} recapsCount={recapsCount} />
      {mobileMenuOpen && (
        <div className="mobile-drawer-backdrop" onMouseDown={() => setMobileMenuOpen(false)}>
          <aside className="mobile-drawer" onMouseDown={(event) => event.stopPropagation()} aria-label="Mobile navigation">
            <div className="mobile-drawer-head">
              <Logo light />
              <button
                type="button"
                className="mobile-drawer-close"
                aria-label="Close navigation menu"
                onClick={() => setMobileMenuOpen(false)}
              >
                <X size={20} />
              </button>
            </div>
            <SidebarNavContent
              path={path}
              account={account}
              pendingCount={pendingCount}
              favoritesCount={favoritesCount}
              recapsCount={recapsCount}
              onNavigate={() => setMobileMenuOpen(false)}
            />
          </aside>
        </div>
      )}
      <main className="app-main">
        <AppHeader
          title={title}
          account={account}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />
        <div className="app-content">{children}</div>
      </main>
    </div>
  );
}

function Landing() {
  const [authMode, setAuthMode] = useState<LandingAuthMode | null>(null);
  const { motion, finePointer } = useMotionPreferences();
  const navigateAuth = useCallback((path: string) => {
    if (path === '/login' || path === '/signup') { setAuthMode(path === '/login' ? 'login' : 'signup'); return; }
    setAuthMode(null);
    if (path !== '/') go(path);
  }, []);
  const [activeCategory, setActiveCategory] = useState('Programming');
  return <><PublicLayout onAuth={setAuthMode}><section className="hero"><div className="hero-copy"><Kicker>Peer learning, reimagined</Kicker><h1>Your skills are someone else’s <em><GradientText colors={["#304c33", "#62447c", "#304c33"]} animationSpeed={12}>next breakthrough.</GradientText></em></h1><p>Xchange makes it easy to learn from the people around you, share what you know, and build a stronger campus together.</p><ClickSpark sparkColor={["#78a94d", "#9a75c7"]} sparkSize={6} sparkRadius={18} sparkCount={6} duration={320} shape="dot" disabled={!motion || !finePointer} style={{ width: "fit-content", height: "auto" }}><div className="hero-actions"><Button size="lg" onClick={() => setAuthMode('signup')}>Start learning <ArrowRight size={17} /></Button><Button size="lg" variant="outline" onClick={() => go('/explore')}>Explore skills</Button></div></ClickSpark><div className="hero-proof"><div className="proof-avatars"><Avatar initials="AM" tone="cream" size="sm" /><Avatar initials="MS" tone="pink" size="sm" /><Avatar initials="IR" tone="cola" size="sm" /><Avatar initials="ZK" tone="cream" size="sm" /></div><span><strong>2,400+</strong> students learning together</span></div></div><div className="hero-art"><div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" /><div className="art-card art-main-card"><div className="art-card-top"><span className="art-spark"><Sparkles size={15} /></span><span>Today’s exchange</span><MoreHorizontal size={16} /></div><div className="art-exchange"><div><Avatar initials="JD" tone="cola" size="lg" /><strong>You</strong><span>React & TS</span></div><div className="exchange-arrow"><ArrowRight size={20} /><span>+45 pts</span></div><div><Avatar initials="MS" tone="pink" size="lg" /><strong>Maya</strong><span>Figma design</span></div></div><div className="art-status"><Check size={14} /> Session matched · Wed 4:30 PM</div></div><div className="floating-note note-points"><div className="note-icon"><Coins size={17} /></div><div><strong>+45 points</strong><span>Just earned</span></div></div><div className="floating-note note-match"><div className="match-ring">94%</div><div><strong>Great match</strong><span>Based on your goals</span></div></div><div className="art-sticker"><span>LEARN</span><span>SHARE</span><span>GROW</span></div></div></section><section className="trust-strip"><span>Learning is better together</span><div><span><ShieldCheck size={16} /> College-verified</span><span><Users size={16} /> 2,400+ learners</span><span><Star size={16} /> 4.9 average rating</span></div></section><Reveal><section className="how-section section-pad"><div className="section-intro"><Kicker>How the swap works</Kicker><h2>Give a little.<br /><em>Get a lot back.</em></h2><p>Your time and knowledge have value. Xchange turns both into momentum.</p><Button variant="outline" onClick={() => go('/how-it-works')}>See how it works <ArrowRight size={15} /></Button></div><div className="steps-grid">{[{ n: '01', title: 'Create your profile', text: 'Tell us what you can teach and what you want to learn.' }, { n: '02', title: 'Find your match', text: 'Meet students with complementary skills and shared availability.' }, { n: '03', title: 'Book a session', text: 'Pick a time, choose a format, and learn without the awkwardness.' }, { n: '04', title: 'Learn & earn', text: 'Share your knowledge, earn points, and keep the cycle moving.' }].map((step) => <div className="step" key={step.n}><span className="step-number">{step.n}</span><div className="step-line" /><h3>{step.title}</h3><p>{step.text}</p></div>)}</div></section></Reveal><Reveal><section className="skills-section section-pad"><div className="section-title-centered"><Kicker>Find your next thing</Kicker><h2>Curiosity has no major.</h2><p>Explore what students are sharing across campus right now.</p></div><div className="category-tabs">{['Programming', 'Design', 'AI & ML', 'Business', 'Languages', 'Music'].map((category) => <button key={category} className={activeCategory === category ? 'active' : ''} onClick={() => setActiveCategory(category)}>{category}</button>)}</div><div className="skill-pills">{skills.filter((skill) => skill.category === activeCategory).map((skill) => <button key={skill.id} onClick={() => go('/explore')} className={`skill-tile tile-${skill.color}`}><span>{skill.name}</span><ArrowUpRightIcon /></button>)}{skills.filter((skill) => skill.category === activeCategory).length === 0 && <button className="skill-tile tile-cream" onClick={() => go('/explore')}><span>Explore {activeCategory}</span><ArrowUpRightIcon /></button>}</div><div className="center-action"><Button variant="outline" onClick={() => go('/explore')}>Explore all skills <ArrowRight size={15} /></Button></div></section></Reveal><Reveal><section className="feature-section section-pad"><div className="feature-art"><div className="feature-circle" /><div className="feature-quote"><QuoteIcon /><p>“I taught one hour of DSA and got unstuck on my portfolio in return.”</p><span>— Aarav, Computer Science</span></div><div className="feature-tag"><Sparkles size={14} /> No money required</div></div><div className="feature-copy"><Kicker>The points economy</Kicker><h2>Knowledge is the best <em>currency.</em></h2><p>Every hour you teach adds points to your wallet. Spend them on the lessons you want, from people who know what you need next.</p><div className="economy-list"><div><span className="economy-number">01</span><div><strong>Teach what you know</strong><span>Set your skills and availability.</span></div></div><div><span className="economy-number">02</span><div><strong>Earn points, not likes</strong><span>Every helpful session moves you forward.</span></div></div><div><span className="economy-number">03</span><div><strong>Spend on your next leap</strong><span>Learn from the people who inspire you.</span></div></div></div><Button onClick={() => go('/wallet')}>See your wallet <ArrowRight size={15} /></Button></div></section></Reveal><Reveal><section className="testimonials section-pad"><div className="section-title-centered"><Kicker>Campus, made human</Kicker><h2>Small swaps. Big shifts.</h2></div><div className="testimonial-grid"><Card className="testimonial featured-testimonial"><div className="quote-mark">“</div><p>Xchange made asking for help feel like a fair exchange, not a favour. I got better at presentations and met my closest project partner.</p><div><Avatar initials="ZK" tone="cream" size="sm" /><span><strong>Zoya Khan</strong><small>Business Analytics · Year 3</small></span></div></Card><Card className="testimonial"><div className="quote-mark">“</div><p>I started with one React session. Now I have a weekly pod and 180 points to spend on design.</p><div><Avatar initials="AM" tone="pink" size="sm" /><span><strong>Aarav Mehta</strong><small>Computer Science · Year 3</small></span></div></Card><Card className="testimonial"><div className="quote-mark">“</div><p>The best part is learning from people who understand the exact context of being a student.</p><div><Avatar initials="MS" tone="cola" size="sm" /><span><strong>Maya Shah</strong><small>Visual Communication · Year 2</small></span></div></Card></div></section></Reveal><section className="cta-section"><div><Kicker>Make your next move count</Kicker><h2>There’s a whole campus<br /><em>waiting to learn with you.</em></h2><p>Start with one skill. Stay for the people.</p><Button size="lg" variant="dark" onClick={() => setAuthMode('signup')}>Create your free profile <ArrowRight size={17} /></Button></div><div className="cta-shape"><span>SWAP<br />SKILLS<br />GROW<br />TOGETHER</span></div></section></PublicLayout>{authMode && <Modal title="Account access" onClose={() => setAuthMode(null)}><div className="auth-dialog"><AuthPage embedded key={authMode} mode={authMode} navigate={navigateAuth} /></div></Modal>}</>;
}

function ArrowUpRightIcon() { return <ArrowRight size={18} className="arrow-up-right" />; }
function QuoteIcon() { return <span className="quote-symbol">“</span>; }

type ToastState = {
  message: string;
  undoLabel?: string;
  onUndo?: () => void;
};

function ToastBanner({ toast, onDismiss }: { toast: ToastState | null; onDismiss: () => void }) {
  if (!toast) return null;
  return (
    <div className="toast-banner" role="status" aria-live="polite">
      <Sparkles size={15} />
      <span>{toast.message}</span>
      {toast.onUndo && (
        <button
          type="button"
          className="toast-undo-btn"
          onClick={() => {
            toast.onUndo?.();
            onDismiss();
          }}
        >
          {toast.undoLabel || 'Undo'}
        </button>
      )}
      <button type="button" className="toast-close-btn" aria-label="Dismiss notification" onClick={onDismiss}>
        <X size={14} />
      </button>
    </div>
  );
}

function Explore({
  account,
  isFavorite,
  onToggleFavorite,
  toast,
  onDismissToast,
}: {
  account: DemoAccount;
  isFavorite: (studentId: number) => boolean;
  onToggleFavorite: (student: Student) => void;
  toast: ToastState | null;
  onDismissToast: () => void;
}) {
  const auth = useAuth();
  const [query, setQuery] = useState(() => new URLSearchParams(window.location.search).get('q') || '');
  const [category, setCategory] = useState('All skills');
  const [level, setLevel] = useState('All levels');
  const [sortBy, setSortBy] = useState('recommended');
  const [request, setRequest] = useState<Student | null>(null);
  const filtered = students.filter((student) => (category === 'All skills' || student.skills.some((skill) => skills.find((item) => item.name === skill)?.category === category)) && (level === 'All levels' || student.skills.some((skill) => skills.find((item) => item.name === skill)?.level === level)) && `${student.name} ${student.skills.join(' ')}`.toLowerCase().includes(query.toLowerCase()));
  const sorted = [...filtered].sort((a, b) => sortBy === 'rating' ? b.rating - a.rating : sortBy === 'name' ? a.name.localeCompare(b.name) : 0);
  return (
    <>
      <div className="public-page explore-page">
        <PageTitle eyebrow="Explore the campus" title="Find someone who knows what you want to learn." description="Browse college-verified students, compare learning styles, and book a session that fits." action={<Button onClick={() => go(auth.verified || auth.demo ? '/profile' : '/signup')}>Share your skills <ArrowRight size={15} /></Button>} />
        <div className="explore-toolbar"><div className="big-search"><Search size={19} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search skills, topics, or people" /></div><div className="filter-selects"><AppSelect aria-label="Filter by category" value={category} onChange={(event) => setCategory(event.target.value)}>{categories.map((item) => <option key={item}>{item}</option>)}</AppSelect><AppSelect aria-label="Filter by level" value={level} onChange={(event) => setLevel(event.target.value)}><option>All levels</option><option>Beginner</option><option>Intermediate</option><option>Advanced</option></AppSelect><button className="filter-button"><SlidersHorizontal size={16} /> More filters</button></div></div>
        <div className="explore-result-meta"><span><strong>{filtered.length * 8 + 12}</strong> students sharing skills</span><AppSelect aria-label="Sort students" value={sortBy} onChange={event => setSortBy(event.target.value)}><option value="recommended">Sort: Recommended</option><option value="rating">Sort: Highest rated</option><option value="name">Sort: Name</option></AppSelect></div>
        <div className="student-grid">
          {sorted.map((student) => (
            <StudentCard
              key={student.id}
              student={student}
              favoriteControl={
                <FavoriteButton
                  active={isFavorite(student.id)}
                  label={student.name}
                  onToggle={() => onToggleFavorite(student)}
                />
              }
              onRequest={() => {
                if (!auth.verified && !auth.demo) {
                  sessionStorage.setItem('xchange-auth-next', '/explore');
                  go('/login');
                } else setRequest(student);
              }}
              onView={() => go(`/profile/${student.id}`)}
            />
          ))}
        </div>
        {filtered.length === 0 && <EmptyState title="No matches yet" description="Try a broader search or another skill category." action={<Button variant="outline" onClick={() => { setQuery(''); setCategory('All skills'); }}>Clear filters</Button>} />}
      </div>
      {request && <RequestModal student={request} account={account} onClose={() => setRequest(null)} />}
      <ToastBanner toast={toast} onDismiss={onDismissToast} />
    </>
  );
}

const DURATION_OPTIONS = [
  { value: 15, label: '15 minutes', note: 'Quick check' },
  { value: 30, label: '30 minutes', note: 'Focused swap' },
  { value: 60, label: '60 minutes', note: 'Deep dive' },
] as const;

type BookingPrefill = {
  skill?: string;
  duration?: 15 | 30 | 60;
  topic?: string;
  goal?: LearningGoalType;
  immediate?: boolean;
  isRebook?: boolean;
};

function RequestModal({
  student,
  account,
  prefill,
  onClose,
}: {
  student: Student;
  account: DemoAccount;
  prefill?: BookingPrefill;
  onClose: () => void;
}) {
  const { profile: worldProfile, slots: savedWorldSlots } = useWorldProfile();
  const timezoneLabel = worldProfile.time_zone;
  const [created, setCreated] = useState<SessionRecord | null>(null);
  const [selectedSkill, setSelectedSkill] = useState(
    prefill?.skill && student.skills.includes(prefill.skill) ? prefill.skill : student.skills[0]
  );
  const [duration, setDuration] = useState<15 | 30 | 60>(prefill?.duration ?? 30);
  const [learningGoal, setLearningGoal] = useState<LearningGoalType | ''>(prefill?.goal ?? '');
  const [topic, setTopic] = useState(prefill?.topic ?? '');
  const [goalDescription, setGoalDescription] = useState('');
  const [bookingNote, setBookingNote] = useState('');
  const [mode, setMode] = useState<'Campus' | 'Online'>('Campus');
  const [meetRequested, setMeetRequested] = useState(false);
  const [error, setError] = useState('');

  const viewerSlots = useMemo(() => savedWorldSlots ?? loadAvailability(), [savedWorldSlots]);
  const busySlots = useMemo(() => getImportedBusySlotSet(), []);
  const allSessions = useMemo(() => listAllSessions(), []);
  const gcalState = useMemo(() => loadGoogleCalendarState(), []);

  const compatibility = useMemo(
    () =>
      computeCompatibility({
        student,
        account,
        viewerSlots,
        allSessions,
      }),
    [student, account, viewerSlots, allSessions]
  );

  const overlap = useMemo(
    () =>
      computeZonedCalendar({
        student,
        viewerSlots,
        viewerBusySlots: busySlots,
        allSessions,
        durationMinutes: duration,
        viewerZone: timezoneLabel,
        viewerId: account.id,
      }),
    [student, viewerSlots, busySlots, allSessions, duration, timezoneLabel, account.id]
  );

  const [selectedSlot, setSelectedSlot] = useState<string>(() => overlap.overlappingSlots[0] || '');

  useEffect(() => {
    if (prefill?.immediate) return;
    if (selectedSlot && !overlap.overlappingSlots.includes(selectedSlot)) {
      setSelectedSlot(overlap.overlappingSlots[0] || '');
    } else if (!selectedSlot && overlap.overlappingSlots.length > 0) {
      setSelectedSlot(overlap.overlappingSlots[0]);
    }
  }, [overlap.overlappingSlots, selectedSlot, prefill?.immediate]);

  const estimatedPoints = Math.round((student.points * duration) / 60);
  const buddyContract = getContractForPartner(student.id);
  const hasActiveStreak = Boolean(buddyContract?.streakActive);
  const streakBonusPoints = hasActiveStreak ? Math.round(estimatedPoints * 0.1) : 0;
  const isSelf = account.id === student.id;
  const selectedInstant = selectedSlot ? nextSlotInstant(selectedSlot, timezoneLabel) : null;
  const slotDisplay = prefill?.immediate
    ? { date: 'Today, Now', time: `Starts immediately (${duration} min)` }
    : selectedInstant !== null
      ? { date: formatZoned(selectedInstant, timezoneLabel), time: `${duration} minutes · ${timezoneLabel}` }
      : null;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (isSelf) {
      playSound('error');
      setError('You cannot request a session with yourself.');
      return;
    }
    if (!learningGoal) {
      playSound('error');
      setError('Please select what you want to achieve in this session.');
      return;
    }
    if (!topic.trim()) {
      playSound('error');
      setError('Please enter a topic so your tutor can prepare.');
      return;
    }
    if (!prefill?.immediate && !selectedSlot) {
      playSound('error');
      setError('Please pick a mutually available overlapping time slot on the calendar.');
      return;
    }
    if (!prefill?.immediate && selectedInstant === null) {
      setError('This time is unavailable in your time zone. Choose another slot.');
      return;
    }
    setError('');
    const result = createSessionRequest(
      {
        tutorId: student.id,
        skill: selectedSkill,
        durationMinutes: duration,
        learningGoal,
        topic,
        goalDescription,
        bookingNote,
        slotKey: prefill?.immediate ? undefined : selectedSlot,
        startsAt: prefill?.immediate || selectedInstant === null ? undefined : new Date(selectedInstant).toISOString(),
        timeZone: timezoneLabel,
        tutorTimeZone: studentSchedule(student).zone || undefined,
        viewerSlots,
        mode,
        isImmediate: prefill?.immediate,
        meetRequested: mode === 'Online' && meetRequested,
      },
      account
    );
    if (!result.ok) {
      playSound('error');
      setError(result.error);
      return;
    }
    playSound('success');
    setCreated(result.session);
  };

  return (
    <Modal
      title={
        created
          ? 'Request sent'
          : prefill?.immediate
            ? `Immediate help with ${student.name.split(' ')[0]}`
            : prefill?.isRebook
              ? `Rebook with ${student.name.split(' ')[0]}`
              : `Learn with ${student.name.split(' ')[0]}`
      }
      onClose={onClose}
    >
      {created ? (
        <div className="success-modal">
          <div className="success-icon"><Check size={24} /></div>
          <h3>You’re on their radar.</h3>
          <p>
            Saved as a pending request for {student.name.split(' ')[0]}. It will show in your sessions until they reply.
          </p>
          <div className="booking-summary confirmed">
            <div><span>Skill</span><strong>{created.skill}</strong></div>
            <div><span>Learning goal</span><strong>{created.learningGoal}</strong></div>
            <div><span>Topic</span><strong>{created.topic}</strong></div>
            <div><span>When</span><strong>{created.date} · {created.time}</strong></div>
            <div><span>Mode</span><strong>{created.mode}</strong></div>
            {created.goalDescription && <div><span>Details</span><strong>{created.goalDescription}</strong></div>}
            {created.bookingNote && <div><span>Note</span><strong>{created.bookingNote}</strong></div>}
            <div><span>Duration</span><strong>{created.durationMinutes} minutes</strong></div>
            <div><span>Estimated points</span><strong>{created.points} pts</strong></div>
          </div>
          <div className="modal-actions centered">
            <Button variant="outline" onClick={onClose}>Done</Button>
            <Button onClick={() => { onClose(); go('/sessions?tab=pending'); }}>View pending request <ArrowRight size={15} /></Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          <div className="request-profile">
            <Avatar initials={student.initials} tone={student.accent} size="lg" />
            <div className="request-profile-info">
              <strong>{student.name}</strong>
              <span>{selectedSkill} · {student.points} points/hour</span>
            </div>
            <Stars rating={student.rating} />
          </div>

          <div className="compat-box">
            <div className="compat-box-head">
              <span className="card-eyebrow">Compatibility</span>
              <Badge tone="cream">{compatibility.score}% · {compatibility.levelLabel}</Badge>
            </div>
            <div className="compat-factors">
              {compatibility.factors.map((factor) => (
                <div key={factor.label} className={`compat-factor ${factor.matched ? 'matched' : ''}`}>
                  <span>{factor.matched ? <Check size={11} /> : <Info size={11} />} {factor.label}</span>
                  <small>{factor.detail}</small>
                </div>
              ))}
            </div>
          </div>

          <label className="field-label">What would you like to learn?</label>
          <AppSelect className="field" value={selectedSkill} onChange={(event) => setSelectedSkill(event.target.value)}>
            {student.skills.map((skill) => <option key={skill} value={skill}>{skill}</option>)}
          </AppSelect>

          <label className="field-label">Learning goal <span className="required-mark">Required</span></label>
          <div className="goal-grid" role="group" aria-label="Learning goal">
            {LEARNING_GOAL_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={learningGoal === option.value}
                className={`goal-option ${learningGoal === option.value ? 'selected' : ''}`}
                onClick={() => { setLearningGoal(option.value); if (error) setError(''); }}
              >
                <strong>{option.value}</strong>
                <span>{option.hint}</span>
              </button>
            ))}
          </div>

          <label className="field-label" htmlFor="booking-topic">
            Topic <span className="required-mark">Required</span>
          </label>
          <input
            id="booking-topic"
            className="field"
            value={topic}
            onChange={(event) => { setTopic(event.target.value); if (error) setError(''); }}
            placeholder="e.g. Auto layout constraints or binary search trees"
            maxLength={120}
          />

          <label className="field-label">Session duration <span>{estimatedPoints} pts est.</span></label>
          <div className="duration-grid" role="group" aria-label="Session duration">
            {DURATION_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={duration === option.value}
                className={`duration-option ${duration === option.value ? 'selected' : ''}`}
                onClick={() => setDuration(option.value)}
              >
                <strong>{option.label}</strong>
                <span>{option.note}</span>
              </button>
            ))}
          </div>

          <label className="field-label">Session format</label>
          <div className="mode-toggle-row" role="group" aria-label="Session format">
            <button
              type="button"
              className={`mode-pill ${mode === 'Campus' ? 'active' : ''}`}
              aria-pressed={mode === 'Campus'}
              onClick={() => setMode('Campus')}
            >
              <MapPin size={13} /> On campus
            </button>
            <button
              type="button"
              className={`mode-pill ${mode === 'Online' ? 'active' : ''}`}
              aria-pressed={mode === 'Online'}
              onClick={() => setMode('Online')}
            >
              <Laptop size={13} /> Online
            </button>
          </div>

          {mode === 'Online' && (
            <div className="meet-request-box">
              <label className="meet-checkbox-row">
                <input
                  type="checkbox"
                  checked={meetRequested}
                  onChange={(event) => setMeetRequested(event.target.checked)}
                />
                <span>Request Google Meet link on confirmation</span>
              </label>
              {meetRequested && gcalState.status !== 'connected' && (
                <p className="meet-honest-note">
                  <CircleAlert size={13} /> Google Calendar OAuth is {gcalState.status === 'not_configured' ? 'not configured' : gcalState.status.replace('_', ' ')}. Confirmed online sessions will use the built-in Xchange Session Room unless Google Calendar is connected in Settings.
                </p>
              )}
            </div>
          )}

          {prefill?.immediate ? (
            <div className="immediate-banner">
              <Zap size={15} />
              <div>
                <strong>Immediate session · Today, Now</strong>
                <span>{student.name.split(' ')[0]} is online now for a {duration}-minute quick session.</span>
              </div>
            </div>
          ) : (
            <div className="overlap-section">
              <label className="field-label">
                Overlapping availability <span>{overlap.overlappingSlots.length} mutual slots</span>
              </label>
              <OverlappingCalendar
                cells={overlap.cells}
                selectedSlot={selectedSlot}
                tutorFirstName={student.name.split(' ')[0]}
                timezoneLabel={timezoneLabel}
                onSelectSlot={(slotKey) => {
                  setSelectedSlot(slotKey);
                  if (error) setError('');
                }}
              />
              {selectedInstant !== null && studentSchedule(student).zone && <p className="form-inline-banner">
                <Info size={14} /> Next occurrence · {formatZoned(selectedInstant, timezoneLabel)} your time · {formatZoned(selectedInstant, studentSchedule(student).zone)} tutor time ({studentSchedule(student).zone})
              </p>}
              {overlap.overlappingSlots.length === 0 && (
                <p className="form-inline-banner">
                  <Info size={14} />
                  <span>No overlapping slots match your current availability.</span>
                  <button type="button" onClick={() => { onClose(); go('/sessions?tab=availability'); }}>
                    Edit my availability
                  </button>
                </p>
              )}
            </div>
          )}

          <label className="field-label" htmlFor="booking-goal-desc">
            Short description <span>Optional</span>
          </label>
          <textarea
            id="booking-goal-desc"
            className="field textarea"
            value={goalDescription}
            onChange={(event) => setGoalDescription(event.target.value)}
            placeholder="Briefly share what you’ve tried or what outcome you’re hoping for..."
            maxLength={300}
          />

          <label className="field-label" htmlFor="booking-note">
            Add a note <span>Optional</span>
          </label>
          <textarea
            id="booking-note"
            className="field textarea"
            value={bookingNote}
            onChange={(event) => setBookingNote(event.target.value)}
            placeholder="Share a link, availability preference, or quick hello..."
            maxLength={300}
          />

          <div className="booking-summary">
            <span className="card-eyebrow">Booking summary</span>
            <div><span>Session with</span><strong>{student.name}</strong></div>
            <div><span>Skill</span><strong>{selectedSkill}</strong></div>
            <div><span>Goal</span><strong>{learningGoal || 'Select a goal'}</strong></div>
            <div><span>Topic</span><strong>{topic.trim() || 'Enter a topic'}</strong></div>
            <div><span>Time slot</span><strong>{slotDisplay ? `${slotDisplay.date} · ${slotDisplay.time}` : 'Select an overlapping slot'}</strong></div>
            <div><span>Duration & mode</span><strong>{duration} minutes · {mode}</strong></div>
            <div className="summary-total"><span>Estimated exchange</span><strong>{estimatedPoints} pts</strong></div>
            {hasActiveStreak && (
              <div className="booking-streak-callout" role="status">
                <Flame size={14} />
                <span>
                  Study Buddy Streak active: <strong>+10% bonus points</strong> on completion (+{streakBonusPoints} pts est.)
                </span>
              </div>
            )}
          </div>

          {error && <p className="form-error" role="alert">{error}</p>}

          <div className="modal-actions">
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={isSelf || (!prefill?.immediate && overlap.overlappingSlots.length === 0)}>
              Send request <Send size={15} />
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}

function HowItWorks() {
  return <PublicLayout><div className="public-page how-page"><div className="center-hero"><Kicker>Learning, made reciprocal</Kicker><h1>Make progress <em>together.</em></h1><p>Xchange is a simple loop: share what you know, get help where you need it, and make campus feel a little more connected.</p><div className="hero-actions"><Button size="lg" onClick={() => go('/signup')}>Join Xchange <ArrowRight size={16} /></Button></div></div><div className="how-story"><div className="story-card story-cream"><span>01</span><h2>Start with<br /><em>what you know.</em></h2><p>Everyone has something worth sharing. Add your skills, your level, and the kind of learner you are.</p></div><div className="story-card story-cola"><span>02</span><h2>Follow the<br /><em>good energy.</em></h2><p>Our matching view brings the right people together, based on complementary goals and shared time.</p></div><div className="story-card story-pink"><span>03</span><h2>Keep the<br /><em>loop moving.</em></h2><p>Teach, learn, earn points, and build a reputation for being the person people can count on.</p></div></div><section className="safety-banner" id="safety"><div className="safety-icon"><ShieldCheck size={28} /></div><div><Kicker>Designed for real campus life</Kicker><h2>Warm, but never careless.</h2><p>College verification, public meeting spots, delayed two-sided ratings, and a clear reliability system help keep every swap respectful.</p></div><Button variant="outline" onClick={() => go('/signup')}>Read our safety promise <ArrowRight size={15} /></Button></section></div></PublicLayout>;
}

function Dashboard({
  account,
  sessions,
  pointsBalance,
  contracts,
  bounties,
  favoriteIds,
  isFavorite,
  onToggleFavorite,
  onLogBuddySession,
  onStartContract,
  onRequest,
}: {
  account: DemoAccount;
  sessions: SessionRecord[];
  pointsBalance: number;
  contracts: StudyBuddyContract[];
  bounties: BountyItem[];
  favoriteIds: number[];
  isFavorite: (studentId: number) => boolean;
  onToggleFavorite: (student: Student) => void;
  onLogBuddySession: (contractId: string) => void;
  onStartContract: (student: Student) => void;
  onRequest: (student: Student) => void;
}) {
  const upcoming = sessions.filter((session) => session.status === 'Confirmed');
  const incomingPending = sessions.filter(
    (session) => session.status === 'Pending' && session.tutorId === account.id
  );
  const activeStreaksCount = contracts.filter((contract) => contract.streakActive).length;
  const urgentBounties = bounties.filter(
    (bounty) => bounty.status === 'open' && (bounty.urgency === 'urgent' || bounty.urgency === 'exam-week')
  );
  const topReward = urgentBounties.reduce((max, item) => Math.max(max, item.rewardPoints), 0);
  const favoriteStudents = favoriteIds
    .map((id) => students.find((student) => student.id === id))
    .filter((student): student is Student => Boolean(student))
    .slice(0, 4);
  const firstName = account.name.split(' ')[0];
  const progress = learningProgress(sessions);
  return (
    <>
      <section className="world-hero" aria-label="Player base">
        <div className="world-hero-art" aria-hidden="true" />
        <div className="world-hero-copy">
          <div className="world-eyebrow"><span className="world-live-dot" /> WORLD SPAWN <span className="world-divider">/</span> PLAYER BASE</div>
          <LocalClock name={firstName} />
          <p>Your tutoring and learning sessions are all in one place.</p>
          <Button onClick={() => go('/sessions')}>
            View my sessions <ArrowRight size={16} />
          </Button>
        </div>
        <div className="world-hero-level" title="Learning XP is calculated from completed sessions, at 100 XP per session.">
          <WorldIcon name="crystal" size={30} />
          <div><strong>Level {progress.level}</strong><span>{progress.progress} / 1000 XP</span></div>
          <ProgressBar value={progress.progress / 10} tone="cream" />
        </div>
      </section>
      <section className="quest-shortcuts" aria-label="Learning quests">
        <div className="quest-shortcuts-label"><WorldIcon name="book" size={28} /><div><strong>Quest board</strong><span>Choose your next step</span></div></div>
        <button onClick={() => go('/sessions')}><WorldIcon name="map" size={24} /> View sessions <ChevronRight size={15} /></button>
        <button onClick={() => go('/doubts')}><WorldIcon name="chest" size={24} /> Help a player <ChevronRight size={15} /></button>
        <button onClick={() => go('/profile')}><WorldIcon name="tree" size={24} /> View skills <ChevronRight size={15} /></button>
      </section>
      {incomingPending.length > 0 && (
        <div className="match-banner">
          <div className="match-banner-icon"><Target size={20} /></div>
          <div>
            <strong>{incomingPending.length} pending {incomingPending.length === 1 ? 'request needs' : 'requests need'} your review</strong>
            <span>Check the learner’s goal, topic, and note before accepting or declining.</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => go('/sessions?tab=pending')}>Review now</Button>
        </div>
      )}
      <div className="dashboard-grid">
        <Card className="points-card"><div><span className="card-eyebrow">Spendable points</span><strong><AnimatedNumber value={pointsBalance} /></strong><span className="points-change"><ArrowUpMini /> {activeStreaksCount > 0 ? `${activeStreaksCount} duo streak${activeStreaksCount === 1 ? '' : 's'} · +10% active` : '+45 this week'}</span></div><div className="points-orbit"><WorldIcon name="emerald" size={36} /></div><div className="points-card-bottom"><span>Reputation score <strong>4.8</strong></span><button onClick={() => go('/wallet')}>View wallet <ArrowRight size={14} /></button></div></Card>
        <Card className="streak-dashboard"><div className="streak-icon large"><Zap size={20} fill="currentColor" /></div><div><span className="card-eyebrow">Your momentum</span><strong>4 day streak</strong><p>Two more sessions to unlock your next badge.</p></div><ProgressBar value={62} tone="pink" /><span className="progress-caption">3 of 5 weekly goal</span></Card>
        <Card className="quick-card"><span className="card-eyebrow">Quick actions</span><div className="quick-actions"><button onClick={() => go('/matches')}><Compass size={18} /><span>Find a match</span></button><button onClick={() => go('/doubts')}><CircleHelp size={18} /><span>Ask a doubt</span></button><button onClick={() => go('/pods')}><Users size={18} /><span>Create a pod</span></button><button onClick={() => go('/sessions?tab=availability')}><Clock3 size={18} /><span>Set availability</span></button></div></Card>
      </div>
      {urgentBounties.length > 0 && (
        <div className="bounty-strip">
          <div className="bounty-strip-icon"><Zap size={18} /></div>
          <div>
            <div className="bounty-strip-head">
              <strong>Exam-Week Bounty Board</strong>
              <Badge tone="cream">Up to +{topReward} pts</Badge>
            </div>
            <span>
              {urgentBounties.length} urgent open {urgentBounties.length === 1 ? 'bounty needs' : 'bounties need'} a quick solver: {urgentBounties[0].courseCode ? `${urgentBounties[0].courseCode} — ` : ''}{urgentBounties[0].title}
            </span>
          </div>
          <Button variant="dark" size="sm" onClick={() => go('/doubts?tab=bounties')}>
            Browse bounties <ArrowRight size={14} />
          </Button>
        </div>
      )}
      {favoriteStudents.length > 0 && (
        <section className="favorites-strip-section">
          <SectionHeading title="Your Favourites" link="View all" onLink={() => go('/favorites')} />
          <div className="favorites-compact-grid">
            {favoriteStudents.map((student) => {
              const streak = contracts.find((item) => item.partnerId === String(student.id))?.streakActive;
              return (
                <Card
                  key={student.id}
                  className="fav-compact-card"
                  onClick={() => go(`/profile/${student.id}`)}
                >
                  <div className="fav-compact-head">
                    <Avatar initials={student.initials} tone={student.accent} size="md" />
                    <div className="fav-compact-info">
                      <strong>{student.name}</strong>
                      <span>{student.skills[0]}</span>
                    </div>
                    <FavoriteButton
                      active
                      size="sm"
                      label={student.name}
                      onToggle={() => onToggleFavorite(student)}
                    />
                  </div>
                  <div className="fav-compact-meta">
                    <Stars rating={student.rating} />
                    {streak && <Badge tone="cream" dot><Flame size={10} /> +10%</Badge>}
                    <button
                      type="button"
                      className="fav-compact-request"
                      onClick={(event) => {
                        event.stopPropagation();
                        onRequest(student);
                      }}
                    >
                      Request <ArrowRight size={12} />
                    </button>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>
      )}
      <div className="dashboard-columns">
        <div className="dashboard-main">
          <SectionHeading title="Upcoming sessions" link="View all" onLink={() => go('/sessions')} />
          <div className="session-list">
            {upcoming.length > 0 ? (
              upcoming.slice(0, 2).map((session) => (
                <SessionCard key={session.id} session={session} account={account} onOpen={() => go(`/sessions/${session.id}`)} />
              ))
            ) : (
              <EmptyState icon={<Calendar size={22} />} title="No upcoming sessions" description="Book a skill swap or accept a pending request to see it here." action={<Button size="sm" onClick={() => go('/matches')}>Find a match</Button>} />
            )}
          </div>
          <SectionHeading title="Recommended for you" link="See all matches" onLink={() => go('/matches')} />
          <div className="mini-student-grid">
            {students.slice(0, 2).map((student) => (
              <MiniMatch
                key={student.id}
                student={student}
                account={account}
                sessions={sessions}
                isFav={isFavorite(student.id)}
                onToggleFav={() => onToggleFavorite(student)}
                onRequest={() => onRequest(student)}
              />
            ))}
          </div>
        </div>
        <div className="dashboard-side">
          <SectionHeading title="Your learning arc" />
          <Card className="learning-card"><div className="learning-head"><div className="learning-icon"><Laptop size={18} /></div><div><strong>React foundations</strong><span>3 of 6 sessions complete</span></div><MoreHorizontal size={16} /></div><ProgressBar value={50} /><div className="learning-footer"><span>Next: State patterns</span><button onClick={() => go('/sessions')}>Open plan <ArrowRight size={14} /></button></div></Card>
          <SectionHeading title="Campus pulse" link="Leaderboard" onLink={() => go('/leaderboard')} />
          <Card className="pulse-card"><div className="pulse-top"><div className="pulse-icon"><Trophy size={18} /></div><div><strong>You’re #12 this week</strong><span>Keep sharing to climb higher</span></div></div><div className="leader-mini">{leaderboard.slice(0, 3).map((person) => <div key={person.rank}><span className="leader-medal" aria-label={`Rank ${person.rank}`}>{person.rank === 1 ? '🥇' : person.rank === 2 ? '🥈' : '🥉'}</span><Avatar initials={person.initials} tone={person.rank === 1 ? 'cream' : person.rank === 2 ? 'pink' : 'cola'} size="sm" /><span className="leader-name">{person.name}</span><strong>{person.points} pts</strong></div>)}</div></Card>
        </div>
      </div>

      <section className="buddy-section">
        <SectionHeading title="Study buddy contracts" link="See matches" onLink={() => go('/matches')} />
        <div className="buddy-grid">
          {contracts.map((contract) => (
            <StudyBuddyCard
              key={contract.id}
              contract={contract}
              onLogSession={onLogBuddySession}
              onViewProfile={(partnerId) => go(`/profile/${partnerId}`)}
            />
          ))}
        </div>
        <StudyBuddyOrbitPicker
          students={students}
          contracts={contracts}
          isFavorite={isFavorite}
          onToggleFavorite={onToggleFavorite}
          onStartContract={onStartContract}
          onRequestSession={onRequest}
        />
      </section>
    </>
  );
}
function ArrowUpMini() { return <ArrowDownLeft size={14} />; }

function MiniMatch({
  student,
  account,
  sessions,
  isFav,
  onToggleFav,
  onRequest,
}: {
  student: Student;
  account: DemoAccount;
  sessions: SessionRecord[];
  isFav: boolean;
  onToggleFav: () => void;
  onRequest: () => void;
}) {
  const compat = computeCompatibility({
    student,
    account,
    viewerSlots: loadAvailability(),
    allSessions: sessions,
  });
  return (
    <Card className="mini-match" onClick={() => go(`/profile/${student.id}`)}>
      <div className="mini-match-head">
        <Avatar initials={student.initials} tone={student.accent} />
        <div><strong>{student.name}</strong><span>{student.skills[0]}</span></div>
        <span className="match-percentage">{compat.score}% match</span>
        <FavoriteButton active={isFav} size="sm" label={student.name} onToggle={onToggleFav} />
      </div>
      <p>{compat.factors[0].detail} · {compat.factors[2].detail}.</p>
      <div className="mini-match-bottom">
        <span><Clock3 size={13} /> {student.availability}</span>
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onRequest();
          }}
        >
          Connect <ArrowRight size={13} />
        </button>
      </div>
    </Card>
  );
}

function SessionCard({
  session,
  account,
  onOpen,
  onRespond,
  onViewRecap,
  onRebook,
  recapId,
  showPendingDetails = false,
}: {
  session: SessionRecord;
  account: DemoAccount;
  onOpen: () => void;
  onRespond?: (sessionId: number, action: 'accept' | 'decline') => void;
  onViewRecap?: (recapId: string) => void;
  onRebook?: (session: SessionRecord) => void;
  recapId?: string;
  showPendingDetails?: boolean;
}) {
  const { profile: worldProfile } = useWorldProfile();
  const display = sessionDisplay(session, worldProfile.time_zone);
  const isTutor = session.tutorId === account.id;
  const partnerName = isTutor ? session.learnerName : session.tutor;
  const partnerInitials = isTutor ? session.learnerInitials : session.initials;
  const partnerRoleLabel = isTutor ? 'Learner' : 'Tutor';
  const showTutorActions = Boolean(onRespond && session.status === 'Pending' && isTutor);
  const quizUnlock = session.status === 'Completed' ? isQuizUnlocked(session) : { unlocked: false };
  const quizInProgress = session.status === 'Completed' ? getInProgressAttempt(session.id) : null;
  const quizSubmitted = session.status === 'Completed' ? getLatestSubmittedAttempt(session.id) : null;
  const showCompletedBar = session.status === 'Completed' || (session.status === 'Cancelled' && Boolean(onRebook));

  return (
    <Card className={`session-card ${showPendingDetails || showCompletedBar ? 'session-card-expanded' : ''}`}>
      <div className="session-card-main">
        <div className="date-block">
          <strong>{display.date.split(',')[0]}</strong>
          <span>{display.date.split(',')[1] || `${session.durationMinutes} min`}</span>
        </div>
        <div className="session-info">
          <div className="session-title">
            <strong>{session.skill}</strong>
            <Badge tone={session.status === 'Confirmed' ? 'pink' : session.status === 'Completed' ? 'white' : 'cream'}>
              {session.status}
            </Badge>
            <Badge tone={isTutor ? 'cream' : 'pink'}>{isTutor ? 'Tutoring' : 'Learning'}</Badge>
            <Badge tone="cola">{session.learningGoal}</Badge>
          </div>
          <div className="session-person">
            <Avatar initials={partnerInitials} tone={isTutor ? 'cream' : 'pink'} size="sm" />
            <span>with <strong>{partnerName}</strong> ({partnerRoleLabel})</span>
          </div>
          <div className="session-topic-line">
            <Target size={13} />
            <span>{session.topic}</span>
          </div>
          <div className="session-detail">
            <span><Clock3 size={14} /> {display.time}</span>
            <span>{session.mode === 'Online' ? <Laptop size={14} /> : <MapPin size={14} />} {session.location}</span>
          </div>
        </div>
        <div className="session-points">
          <strong>{session.points}</strong>
          <span>points</span>
        </div>
        <button className="session-open" onClick={onOpen} aria-label={`Open ${session.skill} session details`}>
          <ChevronRight size={18} />
        </button>
      </div>
      {showCompletedBar && (
        <div className="session-recap-bar">
          <span className="session-recap-hint">
            <NotebookPen size={13} />
            {quizSubmitted?.result
              ? `Quiz score: ${quizSubmitted.result.scorePercentage}% (${quizSubmitted.result.understandingLevel})`
              : quizInProgress
                ? `Quiz in progress · Q${quizInProgress.currentIndex + 1}/${quizInProgress.questions.length}`
                : !quizUnlock.unlocked
                  ? quizUnlock.reason
                  : 'Demo summary & post-session quiz available'}
          </span>
          <div className="session-completed-actions">
            {onRebook && !isTutor && (
              <Button variant="outline" size="sm" onClick={() => onRebook(session)}>
                <RefreshCw size={13} /> Rebook
              </Button>
            )}
            {session.status === 'Completed' && recapId && onViewRecap && (
              <Button variant="outline" size="sm" onClick={() => onViewRecap(recapId)}>
                View recap
              </Button>
            )}
            {session.status === 'Completed' && (
              <Button
                variant={quizUnlock.unlocked ? 'soft' : 'ghost'}
                size="sm"
                disabled={!quizUnlock.unlocked}
                onClick={() => go(`/sessions/${session.id}/quiz`)}
              >
                <BrainCircuit size={13} />
                {!quizUnlock.unlocked
                  ? 'Quiz locked'
                  : isTutor
                    ? quizSubmitted
                      ? 'View Quiz Results'
                      : 'Set Quiz Topics'
                    : quizInProgress
                      ? 'Resume Quiz'
                      : quizSubmitted
                        ? 'Quiz Results'
                        : 'Take Quiz'}
              </Button>
            )}
          </div>
        </div>
      )}
      {showPendingDetails && (
        <div className="session-request-meta">
          <div className="request-meta-grid">
            <div>
              <span className="card-eyebrow">Goal type</span>
              <strong>{session.learningGoal}</strong>
            </div>
            <div>
              <span className="card-eyebrow">Topic</span>
              <strong>{session.topic}</strong>
            </div>
            {session.goalDescription && (
              <div className="request-meta-full">
                <span className="card-eyebrow">Goal description</span>
                <p>{session.goalDescription}</p>
              </div>
            )}
            {session.bookingNote && (
              <div className="request-meta-full">
                <span className="card-eyebrow">Booking note</span>
                <p>{session.bookingNote}</p>
              </div>
            )}
          </div>
          <div className="request-meta-footer">
            {showTutorActions ? (
              <>
                <span className="request-meta-hint">Requested by {session.learnerName} · {session.durationMinutes} min</span>
                <div className="request-action-buttons">
                  <Button variant="outline" size="sm" onClick={() => onRespond?.(session.id, 'decline')}>
                    Decline
                  </Button>
                  <Button size="sm" onClick={() => onRespond?.(session.id, 'accept')}>
                    <Check size={14} /> Accept request
                  </Button>
                </div>
              </>
            ) : session.status === 'Pending' ? (
              <span className="request-meta-hint">Waiting for {session.tutor} to accept or decline.</span>
            ) : null}
          </div>
        </div>
      )}
    </Card>
  );
}

function Matches({
  account,
  sessions,
  contracts,
  isFavorite,
  onToggleFavorite,
  onStartContract,
  onRequest,
}: {
  account: DemoAccount;
  sessions: SessionRecord[];
  contracts: StudyBuddyContract[];
  isFavorite: (studentId: number) => boolean;
  onToggleFavorite: (student: Student) => void;
  onStartContract: (student: Student) => void;
  onRequest: (student: Student, prefill?: BookingPrefill) => void;
}) {
  const { slots: savedWorldSlots } = useWorldProfile();
  const [filter, setFilter] = useState<'Recommended' | 'Highest rated' | 'Available now'>('Recommended');
  const [showOrbit, setShowOrbit] = useState(false);
  const [onlyAvailableNow, setOnlyAvailableNow] = useState(false);
  const [minute, setMinute] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setMinute(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const viewerSlots = useMemo(() => savedWorldSlots ?? loadAvailability(), [savedWorldSlots]);

  const enriched = useMemo(() => {
    return students
      .filter((student) => student.id !== account.id)
      .map((student) => ({
        student,
        compat: computeCompatibility({
          student,
          account,
          viewerSlots,
          allSessions: sessions,
        }),
        nowStatus: isStudentAvailableNow(student, sessions, 15, minute),
      }));
  }, [account, viewerSlots, sessions, minute]);

  const filtered = useMemo(() => {
    const base =
      filter === 'Available now' || onlyAvailableNow
        ? enriched.filter((item) => item.nowStatus.available && item.compat.factors.some(f => f.label === 'Skill match' && f.matched))
        : enriched;
    if (filter === 'Highest rated') {
      return [...base].sort((a, b) => b.student.rating - a.student.rating);
    }
    return [...base].sort((a, b) => b.compat.score - a.compat.score);
  }, [enriched, filter, onlyAvailableNow]);

  const availableNowCount = enriched.filter((item) => item.nowStatus.available && item.compat.factors.some(f => f.label === 'Skill match' && f.matched)).length;

  return (
    <>
      <PageTitle
        eyebrow="Find your people"
        title="Matches with momentum."
        description="Thoughtful pairings based on what you know, what you want, and when you’re free."
        action={
          <div className="match-header-actions">
            <Button
              variant={filter === 'Available now' || onlyAvailableNow ? 'primary' : 'outline'}
              size="sm"
              onClick={() => {
                if (filter === 'Available now') {
                  setFilter('Recommended');
                  setOnlyAvailableNow(false);
                } else {
                  setFilter('Available now');
                  setOnlyAvailableNow(true);
                }
              }}
            >
              <Zap size={14} /> Available now ({availableNowCount})
            </Button>
            <Button variant="soft" onClick={() => setShowOrbit((open) => !open)}>
              <Flame size={15} /> {showOrbit ? 'Hide spinner' : 'Spin for Buddy'}
            </Button>
          </div>
        }
      />
      <div className="match-banner">
        <div className="match-banner-icon"><Sparkles size={21} /></div>
        <div><strong>Your profile is 86% complete</strong><span>Add your availability to unlock more precise matches.</span></div>
        <Button variant="outline" size="sm" onClick={() => go('/sessions?tab=availability')}>Finish profile</Button>
      </div>
      {showOrbit && (
        <div className="matches-orbit-wrap">
          <StudyBuddyOrbitPicker
            students={students}
            contracts={contracts}
            isFavorite={isFavorite}
            onToggleFavorite={onToggleFavorite}
            onStartContract={onStartContract}
            onRequestSession={(s) => onRequest(s)}
          />
        </div>
      )}
      <div className="tabs-row">
        <div className="tabs">
          <button className={filter === 'Recommended' ? 'active' : ''} onClick={() => { setFilter('Recommended'); setOnlyAvailableNow(false); }}>For you <span>{enriched.length}</span></button>
          <button className={filter === 'Available now' ? 'active' : ''} onClick={() => { setFilter('Available now'); setOnlyAvailableNow(true); }}>Available now <span>{availableNowCount}</span></button>
          <button className={filter === 'Highest rated' ? 'active' : ''} onClick={() => { setFilter('Highest rated'); setOnlyAvailableNow(false); }}>Highest rated</button>
          <button onClick={() => go('/explore')}>Browse all</button>
        </div>
        <div className="view-toggle"><button className="active"><ListFilter size={15} /></button><button><LayoutGridIcon /></button></div>
      </div>
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Zap size={24} />}
          title="No one is available right this minute"
          description="All matching tutors are either offline or currently in an immediate session. You can still book a future overlapping slot."
          action={<Button onClick={() => { setFilter('Recommended'); setOnlyAvailableNow(false); }}>Show all matches</Button>}
        />
      ) : (
        <div className="match-grid">
          {filtered.map(({ student, compat, nowStatus }) => {
            const contract = contracts.find((item) => item.partnerId === String(student.id));
            const streakBadge = contract ? (
              contract.streakActive ? (
                <Badge tone="cream" dot><Flame size={11} /> Streak +10%</Badge>
              ) : (
                <Badge tone="pink">Buddy {contract.completedSessions}/{contract.targetSessions}</Badge>
              )
            ) : undefined;
            return (
              <div className="match-card-wrap" key={student.id}>
                <div className="match-score">
                  <Sparkles size={13} /> {compat.score}% match
                  {nowStatus.available && <span className="now-dot" title="Free for 15 minutes"> · Now</span>}
                </div>
                <StudentCard
                  student={student}
                  streakBadge={streakBadge}
                  favoriteControl={
                    <FavoriteButton
                      active={isFavorite(student.id)}
                      label={student.name}
                      onToggle={() => onToggleFavorite(student)}
                    />
                  }
                  onRequest={() =>
                    onRequest(
                      student,
                      filter === 'Available now' && nowStatus.available
                        ? { immediate: true, duration: 15 }
                        : undefined
                    )
                  }
                  onView={() => go(`/profile/${student.id}`)}
                />
                <div className="match-reason">
                  <small>{nowStatus.reason}</small>
                  <div className="match-reason-factors">
                    {compat.factors.map((f) => (
                      <span key={f.label} className={f.matched ? 'matched' : ''}>
                        {f.matched ? '✓' : '·'} {f.detail}
                      </span>
                    ))}
                  </div>
                  {nowStatus.available && (
                    <button
                      type="button"
                      className="immediate-link"
                      onClick={() => onRequest(student, { immediate: true, duration: 15 })}
                    >
                      <Zap size={11} /> Instant 15m help
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

function FavoritesPage({
  favoriteIds,
  contracts,
  onToggleFavorite,
  onRequest,
}: {
  favoriteIds: number[];
  contracts: StudyBuddyContract[];
  onToggleFavorite: (student: Student) => void;
  onRequest: (student: Student) => void;
}) {
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'recent' | 'rating'>('recent');

  const savedStudents = useMemo(() => {
    const mapped = favoriteIds
      .map((id) => students.find((student) => student.id === id))
      .filter((student): student is Student => Boolean(student));
    const trimmed = query.trim().toLowerCase();
    const filtered = trimmed
      ? mapped.filter((student) =>
          `${student.name} ${student.branch} ${student.skills.join(' ')}`.toLowerCase().includes(trimmed)
        )
      : mapped;
    return sortBy === 'rating'
      ? [...filtered].sort((a, b) => b.rating - a.rating)
      : filtered;
  }, [favoriteIds, query, sortBy]);

  const hasAnySaved = favoriteIds.some((id) => students.some((student) => student.id === id));

  return (
    <>
      <PageTitle
        eyebrow="Saved campus peers"
        title="Favourite Tutors"
        description="Bookmark tutors you click with and jump straight back into learning whenever you're ready."
        action={
          <Button variant="outline" onClick={() => go('/explore')}>
            Explore tutors <ArrowRight size={15} />
          </Button>
        }
      />

      {hasAnySaved ? (
        <>
          <div className="feed-toolbar favorites-toolbar">
            <div className="big-search">
              <Search size={17} />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search saved tutors by name or skill"
              />
            </div>
            <div className="filter-selects">
              <AppSelect
                aria-label="Sort favourite tutors"
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value as 'recent' | 'rating')}
              >
                <option value="recent">Sort: Recently added</option>
                <option value="rating">Sort: Highest rated</option>
              </AppSelect>
            </div>
          </div>

          <div className="explore-result-meta">
            <span>
              <strong>{savedStudents.length}</strong> saved {savedStudents.length === 1 ? 'tutor' : 'tutors'}
              {query.trim() ? ` matching “${query.trim()}”` : ''}
            </span>
          </div>

          {savedStudents.length > 0 ? (
            <div className="student-grid favorites-grid">
              {savedStudents.map((student) => {
                const contract = contracts.find((item) => item.partnerId === String(student.id));
                const streakBadge = contract?.streakActive ? (
                  <Badge tone="cream" dot><Flame size={11} /> Streak +10%</Badge>
                ) : undefined;
                return (
                  <StudentCard
                    key={student.id}
                    student={student}
                    streakBadge={streakBadge}
                    favoriteControl={
                      <FavoriteButton
                        active
                        label={student.name}
                        onToggle={() => onToggleFavorite(student)}
                      />
                    }
                    onView={() => go(`/profile/${student.id}`)}
                    onRequest={() => onRequest(student)}
                  />
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={<Bookmark size={24} />}
              title="No matching favourites"
              description={`None of your saved tutors match “${query.trim()}”.`}
              action={<Button variant="outline" size="sm" onClick={() => setQuery('')}>Clear search</Button>}
            />
          )}
        </>
      ) : (
        <EmptyState
          icon={<Bookmark size={26} />}
          title="No favourite tutors yet"
          description="Tap the bookmark icon on any tutor card or profile to save them here for quick booking later."
          action={
            <Button onClick={() => go('/explore')}>
              Explore tutors <ArrowRight size={15} />
            </Button>
          }
        />
      )}
    </>
  );
}
function LayoutGridIcon() { return <span className="layout-grid-icon"><i /><i /><i /><i /></span>; }

function SessionsPage({
  account,
  sessions,
  recaps,
  onRebook,
}: {
  account: DemoAccount;
  sessions: SessionRecord[];
  recaps: SessionRecap[];
  onRebook: (session: SessionRecord) => void;
}) {
  const { slots: savedWorldSlots, saveWeeklySlots } = useWorldProfile();
  const initialParam = new URLSearchParams(window.location.search).get('tab');
  const initialTab =
    initialParam === 'availability'
      ? 'Availability'
      : initialParam === 'pending'
        ? 'Pending Requests'
        : 'Upcoming';
  const [tab, setTab] = useState(initialTab);
  const [selectedSlots, setSelectedSlots] = useState<string[]>(() => loadAvailability());
  const [dirtySlots, setDirtySlots] = useState(false);
  const [savingAvailability, setSavingAvailability] = useState(false);
  useEffect(() => {
    if (savedWorldSlots && !dirtySlots) setSelectedSlots(savedWorldSlots);
  }, [savedWorldSlots, dirtySlots]);
  const [importedBusyEvents, setImportedBusyEvents] = useState<ImportedBusyEvent[]>(() => loadImportedBusyEvents());
  const [icsPreview, setIcsPreview] = useState<{
    fileName: string;
    newEvents: ImportedBusyEvent[];
    duplicateCount: number;
  } | null>(null);
  const [icsError, setIcsError] = useState('');
  const [newDay, setNewDay] = useState<string>('Fri');
  const [newTime, setNewTime] = useState<string>('6:00 PM');
  const [feedback, setFeedback] = useState<string>('');
  const [requestError, setRequestError] = useState<string>('');

  const busySlotSet = useMemo(() => {
    const set = new Set<string>();
    importedBusyEvents.forEach((ev) => ev.slots.forEach((s) => set.add(s)));
    return set;
  }, [importedBusyEvents]);

  useEffect(() => {
    const syncTabFromUrl = () => {
      const param = new URLSearchParams(window.location.search).get('tab');
      if (param === 'availability') setTab('Availability');
      else if (param === 'pending') setTab('Pending Requests');
    };
    syncTabFromUrl();
    window.addEventListener('popstate', syncTabFromUrl);
    return () => window.removeEventListener('popstate', syncTabFromUrl);
  }, [account.id]);

  const bookedSlotKeys = useMemo(() => {
    const keys = new Set<string>();
    sessions.forEach((session) => {
      if (session.status === 'Cancelled') return;
      const day = CALENDAR_DAYS.find((item) => session.date.startsWith(item.key))?.key;
      const match = session.time.match(/^(\d{1,2}):(\d{2})/);
      const meridiem = session.time.match(/(AM|PM)/i)?.[1]?.toUpperCase();
      if (day && match && meridiem) keys.add(`${day}|${Number(match[1])}:00 ${meridiem}`);
    });
    return keys;
  }, [sessions]);

  const saveSlots = (next: string[], message?: string) => {
    setSelectedSlots(next);
    try {
      localStorage.setItem(AVAILABILITY_STORAGE_KEY, JSON.stringify(next));
      setDirtySlots(true);
    } catch {
      setFeedback('Could not save availability in this browser.');
      return;
    }
    if (message) setFeedback(message);
  };
  const syncAvailability = async () => {
    setSavingAvailability(true);
    try {
      const error = await saveWeeklySlots(selectedSlots);
      if (error) { setFeedback(error); return; }
      try { localStorage.setItem(AVAILABILITY_STORAGE_KEY, JSON.stringify(selectedSlots)); } catch { /* Remote save may still succeed. */ }
      setDirtySlots(false); setFeedback('Availability saved.');
    } finally { setSavingAvailability(false); }
  };
  const toggleSlot = (slotKey: string) => {
    if (busySlotSet.has(slotKey)) {
      setFeedback('That slot is blocked by your imported .ics timetable.');
      return;
    }
    const exists = selectedSlots.includes(slotKey);
    const next = exists ? selectedSlots.filter((item) => item !== slotKey) : [...selectedSlots, slotKey];
    setSelectedSlots(next);
    setDirtySlots(true);
    try {
      localStorage.setItem(AVAILABILITY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // handled on explicit save
    }
    setFeedback(exists ? 'Slot removed (saved).' : 'Slot selected (saved).');
  };
  const toggleDay = (dayKey: string) => {
    const openDaySlots = CALENDAR_SLOTS.map((time) => `${dayKey}|${time}`).filter(
      (key) => !bookedSlotKeys.has(key) && !busySlotSet.has(key)
    );
    const hasAny = openDaySlots.some((slot) => selectedSlots.includes(slot));
    const next = hasAny
      ? selectedSlots.filter((slot) => !slot.startsWith(`${dayKey}|`))
      : Array.from(new Set([...selectedSlots, ...openDaySlots]));
    saveSlots(next, hasAny ? `Cleared open slots on ${dayKey}.` : `Added open slots on ${dayKey}.`);
  };
  const addAvailableTime = (event: React.FormEvent) => {
    event.preventDefault();
    const slotKey = `${newDay}|${newTime}`;
    if (bookedSlotKeys.has(slotKey)) {
      setFeedback(`You already have a session booked on ${newDay} at ${newTime}.`);
      return;
    }
    if (busySlotSet.has(slotKey)) {
      setFeedback(`${newDay} at ${newTime} is marked busy in your imported .ics timetable.`);
      return;
    }
    if (selectedSlots.includes(slotKey)) {
      setFeedback(`${newDay} at ${newTime} is already marked available.`);
      return;
    }
    saveSlots([...selectedSlots, slotKey], `Added ${newDay} at ${newTime} to your availability.`);
  };
  const clearSlots = () => saveSlots([], 'Cleared all available time slots.');

  const handleIcsFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    setIcsError('');
    setIcsPreview(null);
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.ics') && file.type !== 'text/calendar') {
      setIcsError('Please upload a valid .ics calendar file.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setIcsError('Calendar file is too large (max 2 MB).');
      return;
    }
    try {
      const content = await file.text();
      const preview = previewIcsImport(content, importedBusyEvents);
      if (!preview.ok) {
        setIcsError(preview.error);
        return;
      }
      setIcsPreview({
        fileName: file.name,
        newEvents: preview.newEvents,
        duplicateCount: preview.duplicateCount,
      });
    } catch {
      setIcsError('Could not read the selected .ics file.');
    }
  };

  const confirmIcsImport = () => {
    if (!icsPreview) return;
    const merged = [...importedBusyEvents, ...icsPreview.newEvents];
    saveImportedBusyEvents(merged);
    setImportedBusyEvents(merged);
    const newlyBusy = new Set<string>();
    icsPreview.newEvents.forEach((ev) => ev.slots.forEach((s) => newlyBusy.add(s)));
    const pruned = selectedSlots.filter((s) => !newlyBusy.has(s));
    if (pruned.length !== selectedSlots.length) {
      saveSlots(pruned);
    }
    setFeedback(
      `Imported ${icsPreview.newEvents.length} busy timetable ${icsPreview.newEvents.length === 1 ? 'event' : 'events'} from ${icsPreview.fileName}.`
    );
    setIcsPreview(null);
  };

  const handleClearIcs = () => {
    clearImportedBusyEvents();
    setImportedBusyEvents([]);
    setIcsPreview(null);
    setFeedback('Cleared imported .ics timetable busy periods.');
  };

  const handleRespond = (sessionId: number, action: 'accept' | 'decline') => {
    setRequestError('');
    const result = respondToSessionRequest(sessionId, action, account);
    if (!result.ok) {
      playSound('error');
      setRequestError(result.error);
      return;
    }
    if (action === 'accept') playSound('achievement');
    setFeedback(
      action === 'accept'
        ? `Confirmed session "${result.session.topic}" with ${result.session.learnerName}.`
        : `Declined request "${result.session.topic}".`
    );
  };

  const pendingCount = sessions.filter((session) => session.status === 'Pending').length;
  const visible = sessions.filter((session) =>
    tab === 'Upcoming'
      ? session.status === 'Confirmed'
      : tab === 'Pending Requests'
        ? session.status === 'Pending'
        : tab === 'Completed'
          ? session.status === 'Completed'
          : session.status === 'Cancelled'
  );

  return (
    <>
      <PageTitle
        eyebrow="Your learning calendar"
        title="My sessions"
        description="Keep your tutoring and learning swaps in one calm, clear place."
        action={
          <div className="session-page-actions">
            <Button variant="ghost" size="sm" onClick={() => { resetDemoSessions(); setFeedback('Demo sessions reset.'); setRequestError(''); }}>
              <RotateCcw size={14} /> Reset demo
            </Button>
            <Button onClick={() => go('/matches')}>Book a session <Plus size={16} /></Button>
          </div>
        }
      />
      {(feedback || requestError) && (
        <div className={`inline-feedback-bar ${requestError ? 'error' : ''}`} role={requestError ? 'alert' : 'status'}>
          <span>{requestError || feedback}</span>
          <button type="button" aria-label="Dismiss message" onClick={() => { setFeedback(''); setRequestError(''); }}>
            <X size={14} />
          </button>
        </div>
      )}
      <div className="tabs-row session-tabs">
        <div className="tabs">
          {['Upcoming', 'Pending Requests', 'Completed', 'Cancelled', 'Availability'].map((item) => (
            <button key={item} className={tab === item ? 'active' : ''} onClick={() => setTab(item)}>
              {item}
              {item === 'Pending Requests' && pendingCount > 0 && <span>{pendingCount}</span>}
            </button>
          ))}
        </div>
        <Button variant="soft" size="sm" onClick={() => setTab('Availability')}>
          <Calendar size={15} /> {tab === 'Availability' ? 'Editing calendar' : 'Manage availability'}
        </Button>
      </div>
      {tab === 'Availability' ? (
        <Card className="sessions-calendar-card">
          <div className="sessions-calendar-head">
            <div>
              <span className="card-eyebrow">Weekly calendar</span>
              <h2>Booked sessions & availability</h2>
              <p>Your booked swaps appear directly on the calendar. Click any open slot to toggle availability, or add a time below.</p>
            </div>
            {feedback && <Badge tone="cream">{feedback}</Badge>}
          </div>
          <form className="add-slot-bar" onSubmit={addAvailableTime}>
            <label className="add-slot-field">
              <span>Day</span>
              <AppSelect className="field" value={newDay} onChange={(event) => setNewDay(event.target.value)}>
                {CALENDAR_DAYS.map((day) => <option key={day.key} value={day.key}>{day.label}</option>)}
              </AppSelect>
            </label>
            <label className="add-slot-field">
              <span>Time</span>
              <AppSelect className="field" value={newTime} onChange={(event) => setNewTime(event.target.value)}>
                {CALENDAR_SLOTS.map((time) => <option key={time} value={time}>{time}</option>)}
              </AppSelect>
            </label>
            <Button type="submit" size="sm"><Plus size={14} /> Add available time</Button>
            <Button
              type="button"
              variant={dirtySlots ? 'primary' : 'outline'}
              size="sm"
              disabled={savingAvailability}
              onClick={() => void syncAvailability()}
            >
              <Check size={14} /> Save availability
            </Button>
          </form>
          <WeeklyCalendar
            selectedSlots={selectedSlots}
            bookedSessions={sessions}
            busySlots={busySlotSet}
            onToggleSlot={toggleSlot}
            onToggleDay={toggleDay}
            onOpenSession={(id) => go(`/sessions/${id}`)}
            onClear={clearSlots}
          />
          <div className="ics-import-panel">
            <div className="ics-import-head">
              <div>
                <span className="card-eyebrow">Timetable import (.ics)</span>
                <h3>Block busy class hours automatically</h3>
                <p>Upload your university or Google Calendar <code>.ics</code> file. Imported events are marked as <strong>busy</strong> so you won’t be matched during class.</p>
              </div>
              <div className="ics-import-actions">
                <label className="ics-upload-btn">
                  <Upload size={14} />
                  <span>Import .ics file</span>
                  <input type="file" accept=".ics,text/calendar" onChange={handleIcsFile} />
                </label>
                {importedBusyEvents.length > 0 && (
                  <Button variant="ghost" size="sm" onClick={handleClearIcs}>
                    Clear imported ({importedBusyEvents.length})
                  </Button>
                )}
              </div>
            </div>
            {icsError && <p className="form-error" role="alert">{icsError}</p>}
            {icsPreview && (
              <div className="ics-preview-box">
                <div className="ics-preview-head">
                  <div>
                    <strong>Preview: {icsPreview.fileName}</strong>
                    <span>
                      {icsPreview.newEvents.length} new busy {icsPreview.newEvents.length === 1 ? 'event' : 'events'}
                      {icsPreview.duplicateCount > 0 ? ` · ${icsPreview.duplicateCount} duplicate skipped` : ''}
                    </span>
                  </div>
                  <div className="ics-preview-buttons">
                    <Button variant="ghost" size="sm" onClick={() => setIcsPreview(null)}>Cancel</Button>
                    <Button size="sm" disabled={icsPreview.newEvents.length === 0} onClick={confirmIcsImport}>
                      <Check size={14} /> Confirm import
                    </Button>
                  </div>
                </div>
                {icsPreview.newEvents.length > 0 ? (
                  <div className="ics-preview-list">
                    {icsPreview.newEvents.slice(0, 6).map((ev) => (
                      <div key={ev.id} className="ics-preview-item">
                        <strong>{ev.summary}</strong>
                        <span>{ev.days.join(', ')} · {ev.startTime} – {ev.endTime}</span>
                        {ev.recurring && <Badge tone="cream">Weekly</Badge>}
                      </div>
                    ))}
                    {icsPreview.newEvents.length > 6 && (
                      <small className="ics-more-note">+ {icsPreview.newEvents.length - 6} more events</small>
                    )}
                  </div>
                ) : (
                  <p className="ics-dup-note">All events in this file were already imported.</p>
                )}
              </div>
            )}
          </div>
          <p className="settings-help">
            <Info size={14} /> Click any booked session block to view its details. Local timezone: {getLocalTimezoneLabel()}.
          </p>
        </Card>
      ) : (
        <div className="full-session-list">
          {visible.map((session) => {
            const matchingRecap = recaps.find((recap) => recap.sessionId === session.id);
            return (
              <SessionCard
                key={session.id}
                session={session}
                account={account}
                recapId={matchingRecap?.id}
                onViewRecap={(id) => go(`/recaps/${id}`)}
                onRebook={tab === 'Completed' || tab === 'Cancelled' ? onRebook : undefined}
                showPendingDetails={tab === 'Pending Requests'}
                onRespond={handleRespond}
                onOpen={() => go(`/sessions/${session.id}`)}
              />
            );
          })}
          {visible.length === 0 && (
            <EmptyState
              icon={<Calendar size={24} />}
              title={tab === 'Pending Requests' ? 'No pending requests' : 'Nothing here yet'}
              description={
                tab === 'Pending Requests'
                  ? 'New booking requests and learning goals will show up here.'
                  : 'Your learning history for this filter will show up here.'
              }
              action={<Button onClick={() => go('/matches')}>Find a match</Button>}
            />
          )}
        </div>
      )}
    </>
  );
}

function SessionDetails({
  sessionId,
  account,
  onRebook,
}: {
  sessionId: string;
  account: DemoAccount;
  onRebook: (session: SessionRecord) => void;
}) {
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [copiedMeet, setCopiedMeet] = useState(false);
  const [showNoShowModal, setShowNoShowModal] = useState(false);
  const parsedId = Number(sessionId);
  const { profile: worldProfile } = useWorldProfile();
  const session = Number.isFinite(parsedId) ? getSessionById(parsedId) : null;

  if (!session) {
    return (
      <>
        <button className="back-inline" onClick={() => go('/sessions')}><ArrowLeft size={15} /> Back to sessions</button>
        <EmptyState
          icon={<Calendar size={24} />}
          title="Session not found"
          description="This session link may be outdated or the demo data was reset."
          action={<Button onClick={() => go('/sessions')}>Back to my sessions</Button>}
        />
      </>
    );
  }

  const isParticipant = session.learnerId === account.id || session.tutorId === account.id;
  if (!isParticipant) {
    return (
      <>
        <button className="back-inline" onClick={() => go('/sessions')}><ArrowLeft size={15} /> Back to sessions</button>
        <EmptyState
          icon={<Lock size={24} />}
          title="Session is private to participants"
          description={`You’re currently viewing as ${account.name}. Switch to a participant in this session to view its details.`}
          action={<Button onClick={() => go('/sessions')}>Back to my sessions</Button>}
        />
      </>
    );
  }

  const display = sessionDisplay(session, worldProfile.time_zone);
  const isTutor = session.tutorId === account.id;
  const partnerName = isTutor ? session.learnerName : session.tutor;
  const partnerInitials = isTutor ? session.learnerInitials : session.initials;
  const partnerStudent = students.find((student) => student.id === (isTutor ? session.learnerId : session.tutorId));
  const badgeTone = session.status === 'Confirmed' ? 'pink' : session.status === 'Completed' ? 'white' : 'cream';
  const existingRecap = getRecapBySessionId(session.id);
  const quizUnlock = isQuizUnlocked(session);
  const inProgressQuiz = getInProgressAttempt(session.id);
  const latestQuiz = getLatestSubmittedAttempt(session.id);
  const savedQuizTopics = getSessionTopics(session.id);

  const handleRespond = (action: 'accept' | 'decline') => {
    setError('');
    const result = respondToSessionRequest(session.id, action, account);
    if (!result.ok) {
      playSound('error');
      setError(result.error);
      return;
    }
    if (action === 'accept') playSound('achievement');
    setFeedback(
      action === 'accept'
        ? 'Session confirmed! Both participants can now prepare.'
        : 'Request declined and moved to Cancelled.'
    );
  };

  return (
    <>
      <button className="back-inline" onClick={() => go('/sessions')}><ArrowLeft size={15} /> Back to sessions</button>
      <div className="detail-head">
        <div>
          <Badge tone={badgeTone} dot>{session.status} session</Badge>
          <h1>{session.skill}</h1>
          <p>{display.date} · {display.time} · {session.durationMinutes} min</p>
        </div>
        <div className="detail-head-actions">
          {session.status === 'Pending' && isTutor ? (
            <>
              <Button variant="outline" onClick={() => handleRespond('decline')}>Decline</Button>
              <Button onClick={() => handleRespond('accept')}><Check size={15} /> Accept request</Button>
            </>
          ) : session.status === 'Completed' ? (
            <>
              {!isTutor && (
                <Button variant="outline" onClick={() => onRebook(session)}>
                  <RefreshCw size={15} /> Rebook
                </Button>
              )}
              <Button variant="soft" onClick={() => go('/recaps')}>All notes</Button>
              {existingRecap && (
                <Button onClick={() => go(`/recaps/${existingRecap.id}`)}>
                  <NotebookPen size={15} /> View recap
                </Button>
              )}
            </>
          ) : (
            <>
              {session.status === 'Cancelled' && !isTutor && (
                <Button variant="outline" onClick={() => onRebook(session)}>
                  <RefreshCw size={15} /> Rebook
                </Button>
              )}
              <Button variant="soft"><MoreHorizontal size={17} /> More</Button>
              {session.status === 'Confirmed' && (
                <Button onClick={() => go(`/sessions/${session.id}/room`)}>
                  <Video size={15} /> Join session
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {(feedback || error) && (
        <div className={`inline-feedback-bar ${error ? 'error' : ''}`} role={error ? 'alert' : 'status'}>
          <span>{error || feedback}</span>
          <button type="button" aria-label="Dismiss message" onClick={() => { setFeedback(''); setError(''); }}>
            <X size={14} />
          </button>
        </div>
      )}

      <div className="session-detail-grid">
        <div>
          <Card className="session-goal-card">
            <div className="card-heading">
              <div>
                <span className="card-eyebrow">Session learning goal</span>
                <h3>{session.topic}</h3>
              </div>
              <Badge tone="cola">{session.learningGoal}</Badge>
            </div>
            {session.goalDescription ? (
              <p className="session-goal-desc">{session.goalDescription}</p>
            ) : (
              <p className="session-goal-desc muted">No additional goal description provided.</p>
            )}
            {session.bookingNote && (
              <div className="session-note-box">
                <span className="card-eyebrow">Booking note from {session.learnerName}</span>
                <p>{session.bookingNote}</p>
              </div>
            )}
          </Card>

          <Card className="session-overview">
            <div className="overview-row">
              <div className="overview-icon"><Calendar size={18} /></div>
              <div><span>Date & time</span><strong>{display.date} · {display.time}</strong><small>{session.durationMinutes} minute session</small></div>
            </div>
            <div className="overview-row">
              <div className="overview-icon"><MapPin size={18} /></div>
              <div><span>Where you’ll meet</span><strong>{session.location}</strong><small>{session.mode === 'Online' ? 'Online session' : 'Public campus space'}</small></div>
              <button aria-label="Copy location"><Copy size={15} /></button>
            </div>
            {session.mode === 'Online' && (
              <div className="overview-row meet-overview-row">
                <div className="overview-icon"><Video size={18} /></div>
                <div>
                  <span>Google Meet</span>
                  {session.meetUrl ? (
                    <>
                      <strong>{session.meetUrl}</strong>
                      <small>Ready to join · synced with Google Calendar</small>
                    </>
                  ) : session.meetStatus === 'failed' || session.meetStatus === 'not_connected' ? (
                    <>
                      <strong>Meet link unavailable</strong>
                      <small>{session.meetError || 'Google Calendar OAuth is not connected. Use the Xchange Session Room instead.'}</small>
                    </>
                  ) : (
                    <>
                      <strong>Built-in Xchange Session Room</strong>
                      <small>Connect Google Calendar in Settings to attach Meet links automatically.</small>
                    </>
                  )}
                </div>
                {session.meetUrl ? (
                  <div className="meet-row-actions">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        void navigator.clipboard?.writeText(session.meetUrl || '');
                        setCopiedMeet(true);
                        window.setTimeout(() => setCopiedMeet(false), 2000);
                      }}
                    >
                      <Copy size={13} /> {copiedMeet ? 'Copied' : 'Copy'}
                    </Button>
                    <a className="button button-soft button-sm" href={session.meetUrl} target="_blank" rel="noreferrer">
                      Open <ExternalLink size={13} />
                    </a>
                  </div>
                ) : (
                  <Button variant="ghost" size="sm" onClick={() => go('/settings?tab=connected')}>
                    Settings
                  </Button>
                )}
              </div>
            )}
            <div className="overview-row">
              <div className="overview-icon"><Coins size={18} /></div>
              <div><span>Points exchange</span><strong>{session.points} points</strong><small>Held until both sides check in</small></div>
              <Badge tone="cream">Protected</Badge>
            </div>
          </Card>

          <Card className="agenda-card">
            <div className="card-heading">
              <div>
                <span className="card-eyebrow">Shared agenda</span>
                <h3>What would you like to leave with?</h3>
              </div>
            </div>
            <div className="agenda-note"><Target size={15} /> Focused on: <strong>{session.topic}</strong> ({session.learningGoal}).</div>
            <p className="settings-help"><Info size={14} /> Interactive shared checklist and starter templates will arrive in the next step.</p>
          </Card>

          {session.status === 'Completed' && (
            <Card className="quiz-entry-card">
              <div className="card-heading">
                <div>
                  <span className="card-eyebrow">{isTutor ? 'Teacher quiz insights' : 'Post-session quiz'}</span>
                  <h3>
                    {isTutor
                      ? latestQuiz?.result
                        ? `${session.learnerName} scored ${latestQuiz.result.scorePercentage}%`
                        : 'Check learner understanding'
                      : latestQuiz?.result
                        ? `Latest score: ${latestQuiz.result.scorePercentage}%`
                        : inProgressQuiz
                          ? 'Resume your unfinished quiz'
                          : 'Take Quiz'}
                  </h3>
                </div>
                <Badge tone={!quizUnlock.unlocked ? 'white' : latestQuiz?.result?.understandingLevel === 'Nailed It' ? 'cream' : 'pink'}>
                  {!quizUnlock.unlocked
                    ? 'Locked'
                    : latestQuiz?.result
                      ? latestQuiz.result.understandingLevel
                      : inProgressQuiz
                        ? 'In progress'
                        : '8 questions'}
                </Badge>
              </div>
              {!quizUnlock.unlocked ? (
                <p className="quiz-entry-copy">{quizUnlock.reason}</p>
              ) : isTutor ? (
                latestQuiz?.result ? (
                  <div className="quiz-teacher-preview">
                    <p className="quiz-entry-copy">
                      Weak topics to revisit:{' '}
                      <strong>
                        {latestQuiz.result.weakTopics.length > 0
                          ? latestQuiz.result.weakTopics.join(', ')
                          : 'None flagged — strong across all topics!'}
                      </strong>
                    </p>
                    <p className="quiz-entry-copy">
                      Misconceptions (wrong + Sure):{' '}
                      <strong>{latestQuiz.result.misconceptions.length}</strong>
                    </p>
                  </div>
                ) : (
                  <p className="quiz-entry-copy">
                    {savedQuizTopics.length > 0
                      ? `${savedQuizTopics.length} topics saved. Waiting for ${session.learnerName} to take the quiz.`
                      : `List the topics covered in this session so ${session.learnerName} gets an 8-question understanding check.`}
                  </p>
                )
              ) : (
                <p className="quiz-entry-copy">
                  4 concept MCQs, 2 scenarios, 1 True/False with reason, and 1 explain-in-your-own-words question. Results are shared with {session.tutor}.
                </p>
              )}
              <div className="quiz-entry-actions">
                <Button
                  size="sm"
                  disabled={!quizUnlock.unlocked}
                  onClick={() => go(`/sessions/${session.id}/quiz`)}
                >
                  <BrainCircuit size={14} />
                  {!quizUnlock.unlocked
                    ? 'Unlocks after final part'
                    : isTutor
                      ? latestQuiz
                        ? 'View full report'
                        : 'Set covered topics'
                      : inProgressQuiz
                        ? 'Resume Quiz'
                        : latestQuiz
                          ? 'View Results'
                          : 'Take Quiz'}
                </Button>
                {savedQuizTopics.length > 0 && (
                  <span className="quiz-topic-count">{savedQuizTopics.length} topics listed</span>
                )}
              </div>
            </Card>
          )}
        </div>
        <div className="detail-right">
          <Card className="person-detail">
            <span className="card-eyebrow">{isTutor ? 'Your learner' : 'Your learning partner'}</span>
            <div className="person-detail-profile">
              <Avatar initials={partnerInitials} tone={isTutor ? 'cream' : 'pink'} size="lg" />
              <div>
                <h3>{partnerName} <span className="verified"><Check size={11} /></span></h3>
                <p>{partnerStudent ? `${partnerStudent.branch} · ${partnerStudent.year}` : 'Computer Science · 3rd year'}</p>
                <Stars rating={partnerStudent?.rating ?? 4.8} />
              </div>
            </div>
            <p className="person-bio">
              {partnerStudent ? `${partnerStudent.role}. Always happy to share notes, examples, and practical feedback.` : 'Frontend builder & curious generalist learning across campus.'}
            </p>
            <button className="profile-link" onClick={() => go(isTutor ? '/profile' : `/profile/${session.tutorId}`)}>
              View full profile <ArrowRight size={14} />
            </button>
          </Card>
          <Card className="checkin-card">
            <div className="checkin-icon"><ShieldCheck size={19} /></div>
            <div>
              <strong>Check in when you arrive</strong>
              <p>Both learners check in to release points and keep the session safe.</p>
            </div>
            <Button variant="soft" size="sm" disabled={session.status !== 'Confirmed'}>Check in</Button>
          </Card>
          <SessionSafetyControlsBar
            partnerName={partnerStudent?.name || session.tutor}
            onBookFollowUp={() => onRebook(session)}
          />
          <button className="report-link" onClick={() => setShowNoShowModal(true)}><Flag size={14} /> Report a no-show / dispute</button>
          {showNoShowModal && (
            <NoShowDisputeModal
              defaultCategory="No-show dispute"
              onClose={() => setShowNoShowModal(false)}
            />
          )}
        </div>
      </div>
    </>
  );
}

function QuizPage({
  sessionId,
  account,
  onNotify,
}: {
  sessionId: string;
  account: DemoAccount;
  onNotify: (message: string) => void;
}) {
  const parsedId = Number(sessionId);
  const session = Number.isFinite(parsedId) ? getSessionById(parsedId) : null;
  const [, setQuizVersion] = useState(0);
  const [topicInput, setTopicInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isGrading, setIsGrading] = useState(false);
  const [viewMode, setViewMode] = useState<'setup' | 'taking' | 'results'>('setup');
  const [activeAttempt, setActiveAttempt] = useState<Attempt | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    return subscribeToQuizChanges(() => setQuizVersion((v) => v + 1));
  }, []);

  useEffect(() => {
    if (!session) return;
    const inProgress = getInProgressAttempt(session.id);
    const latest = getLatestSubmittedAttempt(session.id);
    if (account.id === session.tutorId) {
      setActiveAttempt(latest);
      setViewMode(latest ? 'results' : 'setup');
    } else if (inProgress) {
      setActiveAttempt(inProgress);
      setViewMode('taking');
    } else if (latest) {
      setActiveAttempt(latest);
      setViewMode('results');
    } else {
      setActiveAttempt(null);
      setViewMode('setup');
    }
  }, [session?.id, account.id]);

  if (!session) {
    return (
      <>
        <button className="back-inline" onClick={() => go('/sessions')}><ArrowLeft size={15} /> Back to sessions</button>
        <EmptyState
          icon={<BrainCircuit size={24} />}
          title="Quiz session not found"
          description="We could not find a session matching that ID."
          action={<Button onClick={() => go('/sessions')}>Back to my sessions</Button>}
        />
      </>
    );
  }

  const isTutor = session.tutorId === account.id;
  const unlock = isQuizUnlocked(session);
  const topics = getSessionTopics(session.id);
  const suggestions = suggestSessionTopics(session).filter((item) => !topics.includes(item));
  const allAttempts = listAttemptsForSession(session.id);
  const latestSubmitted = getLatestSubmittedAttempt(session.id);
  const inProgressAttempt = getInProgressAttempt(session.id);

  const handleAddTopic = (raw?: string) => {
    const value = (raw ?? topicInput).trim();
    if (!value) return;
    saveSessionTopics(session.id, [...topics, value]);
    if (!raw) setTopicInput('');
    setErrorMsg('');
  };

  const handleRemoveTopic = (topic: string) => {
    saveSessionTopics(
      session.id,
      topics.filter((item) => item !== topic)
    );
  };

  const startNewQuiz = async (targetTopics: string[], isRetryWeak = false) => {
    const finalTopics = targetTopics.length > 0 ? targetTopics : [session.topic || session.skill];
    if (topics.length === 0) {
      saveSessionTopics(session.id, finalTopics);
    }
    setErrorMsg('');
    setIsGenerating(true);
    try {
      const attemptNumber = allAttempts.length + 1;
      const questions = await mockQuizService.generateQuiz({
        session,
        topics: finalTopics,
        variant: attemptNumber - 1,
        focusWeakTopics: isRetryWeak,
      });
      const newAttempt: Attempt = {
        id: `quiz-${session.id}-${Date.now()}`,
        sessionId: session.id,
        learnerId: account.id,
        learnerName: account.name,
        tutorId: session.tutorId,
        topics: finalTopics,
        questions,
        answers: {},
        currentIndex: 0,
        status: 'in-progress',
        attemptNumber,
        isRetryWeakTopics: isRetryWeak,
        startedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      discardInProgressAttempt(session.id);
      saveAttempt(newAttempt);
      setActiveAttempt(newAttempt);
      setViewMode('taking');
    } catch {
      setErrorMsg('Could not generate quiz questions. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  const updateCurrentAnswer = (questionId: string, patch: Partial<QuizAnswer>) => {
    if (!activeAttempt || activeAttempt.status !== 'in-progress') return;
    const prev = activeAttempt.answers[questionId] || {
      questionId,
      selectedAnswer: '',
    };
    const updated: Attempt = {
      ...activeAttempt,
      answers: {
        ...activeAttempt.answers,
        [questionId]: { ...prev, ...patch },
      },
      updatedAt: new Date().toISOString(),
    };
    setActiveAttempt(updated);
    saveAttempt(updated);
  };

  const moveQuestion = (nextIndex: number) => {
    if (!activeAttempt) return;
    const bounded = Math.min(Math.max(0, nextIndex), activeAttempt.questions.length - 1);
    const updated: Attempt = {
      ...activeAttempt,
      currentIndex: bounded,
      updatedAt: new Date().toISOString(),
    };
    setActiveAttempt(updated);
    saveAttempt(updated);
  };

  const handleSubmitQuiz = async () => {
    if (!activeAttempt) return;
    setErrorMsg('');
    setIsGrading(true);
    try {
      const result = await gradeQuizAttempt(activeAttempt, session.tutor, mockQuizService);
      const submitted: Attempt = {
        ...activeAttempt,
        status: 'submitted',
        submittedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        result,
      };
      saveAttempt(submitted);
      setActiveAttempt(submitted);
      setViewMode('results');
      onNotify(`Quiz graded: ${result.scorePercentage}% (${result.understandingLevel}).`);
    } catch {
      setErrorMsg('Could not grade quiz. Please try again.');
    } finally {
      setIsGrading(false);
    }
  };

  const questionTypeLabel = (type: QuizQuestionType) => {
    if (type === 'mcq-concept') return 'Multiple choice · Concept';
    if (type === 'scenario') return 'Scenario · Application';
    if (type === 'true-false-reason') return 'True / False + Reason';
    return 'Explain in your own words';
  };

  const currentQuestion =
    viewMode === 'taking' && activeAttempt
      ? activeAttempt.questions[activeAttempt.currentIndex]
      : null;
  const currentAnswer = currentQuestion && activeAttempt
    ? activeAttempt.answers[currentQuestion.id] || { questionId: currentQuestion.id, selectedAnswer: '' }
    : null;
  const canProceedFromCurrent = Boolean(
    currentQuestion &&
      currentAnswer &&
      currentAnswer.selectedAnswer.trim().length > 0 &&
      currentAnswer.confidence
  );
  const answeredCount = activeAttempt
    ? activeAttempt.questions.filter((q) => {
        const ans = activeAttempt.answers[q.id];
        return Boolean(ans && ans.selectedAnswer.trim().length > 0 && ans.confidence);
      }).length
    : 0;

  return (
    <div className="quiz-shell">
      <button className="back-inline" onClick={() => go(`/sessions/${session.id}`)}>
        <ArrowLeft size={15} /> Back to session
      </button>

      <div className="detail-head quiz-detail-head">
        <div>
          <div className="recap-head-badges">
            <Badge tone="cream">Post-Session Quiz</Badge>
            <Badge tone="pink">{session.skill}</Badge>
            {isTutor && <Badge tone="cola">Teacher View</Badge>}
          </div>
          <h1>{isTutor ? `${session.learnerName}’s Quiz Check` : `${session.skill} Quiz`}</h1>
          <p>{session.date} · with {isTutor ? session.learnerName : session.tutor} · Demo AI service (no API key)</p>
        </div>
        {!isTutor && viewMode === 'results' && latestSubmitted && (
          <div className="detail-head-actions">
            <Button variant="outline" size="sm" onClick={() => setViewMode('setup')}>
              Topics & setup
            </Button>
            <Button
              size="sm"
              onClick={() => {
                const weak = latestSubmitted.result?.weakTopics || [];
                void startNewQuiz(weak.length > 0 ? weak : topics, weak.length > 0);
              }}
            >
              <RotateCcw size={14} /> Retry weak topics
            </Button>
          </div>
        )}
      </div>

      {!unlock.unlocked ? (
        <EmptyState
          icon={<Lock size={26} />}
          title="Quiz locked"
          description={unlock.reason || 'Complete the final part of this session to unlock the quiz.'}
          action={<Button onClick={() => go(`/sessions/${session.id}`)}>Back to session</Button>}
        />
      ) : isGenerating || isGrading ? (
        <Card className="recap-loading-card" aria-live="polite">
          <div className="recap-spinner" aria-hidden="true" />
          <Badge tone="cream">{isGrading ? 'Grading rubric' : 'Generating quiz'}</Badge>
          <h2>{isGrading ? 'Scoring your answers...' : 'Building 8 tailored questions...'}</h2>
          <p>
            {isGrading
              ? 'Checking concept accuracy, confidence calibration, and misconception flags.'
              : 'Creating 4 concept MCQs, 2 scenario questions, 1 True/False with reason, and 1 written explanation.'}
          </p>
        </Card>
      ) : isTutor ? (
        <div className="quiz-teacher-layout">
          <Card className="quiz-topics-card">
            <span className="card-eyebrow">Step 1 · Session topics</span>
            <h3>Topics covered in this session</h3>
            <p className="quiz-muted-copy">
              List the exact topics you taught. The learner&rsquo;s 8-question quiz will be generated strictly from these topics.
            </p>
            <form
              className="quiz-topic-form"
              onSubmit={(event) => {
                event.preventDefault();
                handleAddTopic();
              }}
            >
              <input
                className="field"
                value={topicInput}
                onChange={(event) => setTopicInput(event.target.value)}
                placeholder="Add a topic covered (e.g. Auto layout constraints)"
              />
              <Button type="submit" size="sm"><Plus size={14} /> Add</Button>
            </form>
            <div className="quiz-topic-chips">
              {topics.map((topic) => (
                <span key={topic} className="quiz-topic-chip">
                  <span>{topic}</span>
                  <button type="button" aria-label={`Remove ${topic}`} onClick={() => handleRemoveTopic(topic)}>
                    <X size={12} />
                  </button>
                </span>
              ))}
              {topics.length === 0 && <span className="quiz-empty-inline">No topics added yet.</span>}
            </div>
            {suggestions.length > 0 && (
              <div className="quiz-suggestions">
                <span>Quick add:</span>
                {suggestions.map((item) => (
                  <button key={item} type="button" onClick={() => handleAddTopic(item)}>
                    + {item}
                  </button>
                ))}
              </div>
            )}
          </Card>

          <Card className="quiz-teacher-report-card">
            <span className="card-eyebrow">Learner results</span>
            {latestSubmitted?.result ? (
              <>
                <div className="quiz-score-banner">
                  <div>
                    <strong>{latestSubmitted.result.scorePercentage}%</strong>
                    <span>{latestSubmitted.result.earnedPoints} / {latestSubmitted.result.totalQuestions} points</span>
                  </div>
                  <Badge
                    tone={
                      latestSubmitted.result.understandingLevel === 'Nailed It'
                        ? 'cream'
                        : latestSubmitted.result.understandingLevel === 'Getting There'
                          ? 'pink'
                          : 'cola'
                    }
                  >
                    {latestSubmitted.result.understandingLevel}
                  </Badge>
                </div>

                <div className="quiz-teacher-block">
                  <strong>Weak topics to revisit</strong>
                  {latestSubmitted.result.weakTopics.length > 0 ? (
                    <div className="quiz-chip-list">
                      {latestSubmitted.result.weakTopics.map((topic) => (
                        <Badge key={topic} tone="cola">{topic}</Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="quiz-muted-copy">Great news — no weak topics flagged.</p>
                  )}
                </div>

                <div className="quiz-teacher-block">
                  <strong>Misconceptions ({latestSubmitted.result.misconceptions.length})</strong>
                  {latestSubmitted.result.misconceptions.length > 0 ? (
                    <div className="quiz-misconception-list">
                      {latestSubmitted.result.misconceptions.map((item) => (
                        <div key={item.questionId} className="quiz-misconception-item">
                          <span className="quiz-misconception-tag">Wrong · Marked Sure</span>
                          <strong>{item.topic}</strong>
                          <p>{item.prompt}</p>
                          <small>Learner answered: &ldquo;{item.learnerAnswer}&rdquo;</small>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="quiz-muted-copy">No high-confidence misconceptions detected.</p>
                  )}
                </div>
              </>
            ) : (
              <EmptyState
                icon={<BrainCircuit size={22} />}
                title="Waiting for learner attempt"
                description={`Once ${session.learnerName} submits the quiz, their score, weak topics, and misconceptions will appear here.`}
              />
            )}
          </Card>
        </div>
      ) : viewMode === 'setup' ? (
        <div className="quiz-setup-layout">
          <Card className="quiz-topics-card">
            <span className="card-eyebrow">Topics covered</span>
            <h3>Confirm what you covered with {session.tutor}</h3>
            <p className="quiz-muted-copy">
              {topics.length > 0
                ? 'Your teacher (or you) listed these topics. Add any missing topic before generating your 8 questions.'
                : 'Your teacher has not listed topics yet — add what you covered so questions match your session.'}
            </p>
            <form
              className="quiz-topic-form"
              onSubmit={(event) => {
                event.preventDefault();
                handleAddTopic();
              }}
            >
              <input
                className="field"
                value={topicInput}
                onChange={(event) => setTopicInput(event.target.value)}
                placeholder="e.g. Recursion trees, memoization..."
              />
              <Button type="submit" size="sm"><Plus size={14} /> Add</Button>
            </form>
            <div className="quiz-topic-chips">
              {topics.map((topic) => (
                <span key={topic} className="quiz-topic-chip">
                  <span>{topic}</span>
                  <button type="button" aria-label={`Remove ${topic}`} onClick={() => handleRemoveTopic(topic)}>
                    <X size={12} />
                  </button>
                </span>
              ))}
              {topics.length === 0 && <span className="quiz-empty-inline">Add at least one topic (or pick a suggestion below).</span>}
            </div>
            {suggestions.length > 0 && (
              <div className="quiz-suggestions">
                <span>Suggestions:</span>
                {suggestions.map((item) => (
                  <button key={item} type="button" onClick={() => handleAddTopic(item)}>
                    + {item}
                  </button>
                ))}
              </div>
            )}
          </Card>

          <Card className="quiz-start-card">
            <span className="card-eyebrow">Quiz blueprint</span>
            <h3>8 questions, one at a time</h3>
            <ul className="quiz-blueprint-list">
              <li><strong>4</strong> Multiple choice (concept)</li>
              <li><strong>2</strong> Scenario-based (application)</li>
              <li><strong>1</strong> True / False with your reason</li>
              <li><strong>1</strong> Explain it in your own words</li>
            </ul>
            <div className="quiz-share-notice">
              <Info size={15} />
              <span>Your results, weak topics, and confidence-flagged misconceptions are shared with <strong>{session.tutor}</strong> so they know what to revisit.</span>
            </div>
            {errorMsg && <p className="form-error" role="alert">{errorMsg}</p>}
            <div className="quiz-start-actions">
              {inProgressAttempt && (
                <Button
                  variant="soft"
                  onClick={() => {
                    setActiveAttempt(inProgressAttempt);
                    setViewMode('taking');
                  }}
                >
                  Resume Quiz (Q{inProgressAttempt.currentIndex + 1}/8)
                </Button>
              )}
              <Button
                onClick={() => void startNewQuiz(topics.length > 0 ? topics : suggestions.slice(0, 2))}
              >
                {inProgressAttempt ? 'Start Fresh Quiz' : 'Start Quiz'} <ArrowRight size={15} />
              </Button>
              {latestSubmitted && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setActiveAttempt(latestSubmitted);
                    setViewMode('results');
                  }}
                >
                  View latest score ({latestSubmitted.result?.scorePercentage}%)
                </Button>
              )}
            </div>
          </Card>
        </div>
      ) : viewMode === 'taking' && activeAttempt && currentQuestion && currentAnswer ? (
        <Card className="quiz-runner-card">
          <div className="quiz-progress-head">
            <span>Question <strong>{activeAttempt.currentIndex + 1}</strong> of {activeAttempt.questions.length}</span>
            <span>{answeredCount} answered · {activeAttempt.isRetryWeakTopics ? 'Retry weak topics' : 'Full check'}</span>
          </div>
          <ProgressBar
            value={Math.round(((activeAttempt.currentIndex + 1) / activeAttempt.questions.length) * 100)}
            tone="cola"
          />

          <div className="quiz-question-meta">
            <Badge tone="pink">{questionTypeLabel(currentQuestion.type)}</Badge>
            <Badge tone="cream">{currentQuestion.topic}</Badge>
          </div>

          {currentQuestion.scenario && (
            <div className="quiz-scenario-box">
              <span className="card-eyebrow">Scenario</span>
              <p>{currentQuestion.scenario}</p>
            </div>
          )}

          <h2 className="quiz-question-prompt">{currentQuestion.prompt}</h2>

          {(currentQuestion.type === 'mcq-concept' || currentQuestion.type === 'scenario') && (
            <div className="quiz-options-grid">
              {(currentQuestion.options || []).map((option) => {
                const selected = currentAnswer.selectedAnswer === option;
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={selected}
                    className={`quiz-option-btn ${selected ? 'selected' : ''}`}
                    onClick={() => updateCurrentAnswer(currentQuestion.id, { selectedAnswer: option })}
                  >
                    <span className="quiz-option-dot">{selected && <Check size={12} />}</span>
                    <span>{option}</span>
                  </button>
                );
              })}
            </div>
          )}

          {currentQuestion.type === 'true-false-reason' && (
            <div className="quiz-tf-wrap">
              <div className="quiz-tf-buttons">
                {(['True', 'False'] as const).map((choice) => {
                  const selected = currentAnswer.selectedAnswer === choice;
                  return (
                    <button
                      key={choice}
                      type="button"
                      aria-pressed={selected}
                      className={`quiz-option-btn tf ${selected ? 'selected' : ''}`}
                      onClick={() => updateCurrentAnswer(currentQuestion.id, { selectedAnswer: choice })}
                    >
                      <span className="quiz-option-dot">{selected && <Check size={12} />}</span>
                      <strong>{choice}</strong>
                    </button>
                  );
                })}
              </div>
              <label className="field-label" htmlFor="tf-reason">
                Why? <span>Give a short reason</span>
              </label>
              <textarea
                id="tf-reason"
                className="field textarea"
                value={currentAnswer.reason || ''}
                onChange={(event) => updateCurrentAnswer(currentQuestion.id, { reason: event.target.value })}
                placeholder="Explain briefly why you picked True or False..."
              />
            </div>
          )}

          {currentQuestion.type === 'open-ended' && (
            <div className="quiz-open-wrap">
              <label className="field-label" htmlFor="open-answer">
                Your explanation <span>Graded by mock keyword rubric</span>
              </label>
              <textarea
                id="open-answer"
                className="field textarea quiz-open-input"
                value={currentAnswer.selectedAnswer}
                onChange={(event) => updateCurrentAnswer(currentQuestion.id, { selectedAnswer: event.target.value })}
                placeholder="Explain the idea in plain language, when you use it, and one mistake to avoid..."
              />
            </div>
          )}

          {currentAnswer.selectedAnswer.trim().length > 0 && (
            <div className="quiz-confidence-block">
              <span className="card-eyebrow">How confident are you?</span>
              <div className="quiz-confidence-pills" role="group" aria-label="Confidence level">
                {(['Sure', 'Unsure', 'Guessed'] as ConfidenceLevel[]).map((level) => (
                  <button
                    key={level}
                    type="button"
                    aria-pressed={currentAnswer.confidence === level}
                    className={`quiz-conf-btn conf-${level.toLowerCase()} ${currentAnswer.confidence === level ? 'selected' : ''}`}
                    onClick={() => updateCurrentAnswer(currentQuestion.id, { confidence: level })}
                  >
                    {level}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="quiz-runner-notice">
            <Lock size={13} />
            <span>Answers and explanations stay hidden until you submit the quiz. Progress saves automatically.</span>
          </div>

          {errorMsg && <p className="form-error" role="alert">{errorMsg}</p>}

          <div className="quiz-runner-foot">
            <Button
              variant="ghost"
              size="sm"
              disabled={activeAttempt.currentIndex === 0}
              onClick={() => moveQuestion(activeAttempt.currentIndex - 1)}
            >
              <ArrowLeft size={14} /> Previous
            </Button>

            {activeAttempt.currentIndex < activeAttempt.questions.length - 1 ? (
              <Button
                size="sm"
                disabled={!canProceedFromCurrent}
                onClick={() => moveQuestion(activeAttempt.currentIndex + 1)}
              >
                Next question <ArrowRight size={14} />
              </Button>
            ) : (
              <Button
                disabled={!canProceedFromCurrent}
                onClick={() => void handleSubmitQuiz()}
              >
                Submit Quiz <Check size={15} />
              </Button>
            )}
          </div>
        </Card>
      ) : activeAttempt?.result ? (
        <div className="quiz-results-layout">
          <Card className="quiz-result-hero">
            <div className="quiz-result-score-wrap">
              <span className="card-eyebrow">Overall score</span>
              <div className="quiz-result-score-line">
                <strong>{activeAttempt.result.scorePercentage}%</strong>
                <Badge
                  tone={
                    activeAttempt.result.understandingLevel === 'Nailed It'
                      ? 'cream'
                      : activeAttempt.result.understandingLevel === 'Getting There'
                        ? 'pink'
                        : 'cola'
                  }
                >
                  {activeAttempt.result.understandingLevel}
                </Badge>
              </div>
              <span className="quiz-result-sub">
                {activeAttempt.result.earnedPoints} / {activeAttempt.result.totalQuestions} points earned
              </span>
            </div>
            <div className="quiz-result-hero-actions">
              <div className="quiz-share-notice compact">
                <Info size={14} />
                <span>Shared with <strong>{activeAttempt.result.teacherName}</strong> so they know what to revisit.</span>
              </div>
              <Button
                onClick={() => {
                  const weak = activeAttempt.result?.weakTopics || [];
                  void startNewQuiz(weak.length > 0 ? weak : activeAttempt.topics, weak.length > 0);
                }}
              >
                <RotateCcw size={14} /> Retry weak topics
              </Button>
            </div>
          </Card>

          {activeAttempt.result.misconceptions.length > 0 && (
            <div className="quiz-misconception-banner" role="alert">
              <Flag size={16} />
              <span>
                <strong>{activeAttempt.result.misconceptions.length} misconception{activeAttempt.result.misconceptions.length === 1 ? '' : 's'} flagged:</strong>{' '}
                You marked &ldquo;Sure&rdquo; on {activeAttempt.result.misconceptions.length === 1 ? 'an answer that was' : 'answers that were'} incorrect — great spots to revisit first.
              </span>
            </div>
          )}

          <Card className="quiz-breakdown-card">
            <span className="card-eyebrow">Topic-wise breakdown</span>
            <div className="quiz-breakdown-grid">
              {activeAttempt.result.topicBreakdown.map((item) => (
                <div key={item.topic} className={`quiz-topic-stat ${item.status}`}>
                  <div className="quiz-topic-stat-head">
                    <strong>{item.topic}</strong>
                    <Badge tone={item.status === 'strong' ? 'cream' : 'cola'}>
                      {item.status === 'strong' ? 'Strong' : 'Weak'} · {item.percentage}%
                    </Badge>
                  </div>
                  <ProgressBar value={item.percentage} tone={item.status === 'strong' ? 'cream' : 'cola'} />
                </div>
              ))}
            </div>
          </Card>

          <div className="quiz-review-list">
            <SectionHeading title="Question review" />
            {activeAttempt.result.questionResults.map((item, index) => (
              <Card
                key={item.questionId}
                className={`quiz-review-card ${item.isMisconception ? 'misconception' : item.isCorrect ? 'correct' : 'wrong'}`}
              >
                <div className="quiz-review-head">
                  <div className="quiz-review-badges">
                    <span className="quiz-q-num">Q{index + 1}</span>
                    <Badge tone="pink">{item.topic}</Badge>
                    <Badge tone="white">Confidence: {item.confidence}</Badge>
                    {item.isMisconception && (
                      <span className="quiz-misconception-tag">Misconception · Wrong + Sure</span>
                    )}
                  </div>
                  <Badge tone={item.isCorrect ? 'cream' : 'cola'}>
                    {item.isCorrect ? `Correct (${item.score})` : `Needs review (${item.score})`}
                  </Badge>
                </div>

                {item.scenario && <p className="quiz-review-scenario">{item.scenario}</p>}
                <h3>{item.prompt}</h3>

                <div className="quiz-review-answers">
                  <div>
                    <span className="card-eyebrow">Your answer</span>
                    <p>{item.learnerAnswer}</p>
                    {item.learnerReason && <small>Reason: {item.learnerReason}</small>}
                  </div>
                  <div>
                    <span className="card-eyebrow">Correct answer</span>
                    <p>{item.correctAnswer}</p>
                  </div>
                </div>

                <div className="quiz-review-explain">
                  <strong>{item.feedback}</strong>
                  <span>{item.explanation}</span>
                </div>
              </Card>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function MeetingRoom({
  sessionId,
  account,
  onNotify,
}: {
  sessionId: string;
  account: DemoAccount;
  onNotify: (message: string) => void;
}) {
  const parsedId = Number(sessionId);
  const session = Number.isFinite(parsedId) ? getSessionById(parsedId) : null;
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [micMuted, setMicMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [chatMessages, setChatMessages] = useState<MeetingChatMessage[]>([]);
  const [chatDraft, setChatDraft] = useState('');
  const [sharedNotes, setSharedNotes] = useState('');
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (generating || !session) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((current) => current + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [generating, session]);

  if (!session) {
    return (
      <>
        <button className="back-inline" onClick={() => go('/sessions')}><ArrowLeft size={15} /> Back to sessions</button>
        <EmptyState
          icon={<Video size={24} />}
          title="Meeting room not found"
          description="We could not find a session matching that ID."
          action={<Button onClick={() => go('/sessions')}>Back to my sessions</Button>}
        />
      </>
    );
  }

  const isParticipant = session.learnerId === account.id || session.tutorId === account.id;
  if (!isParticipant) {
    return (
      <>
        <button className="back-inline" onClick={() => go('/sessions')}><ArrowLeft size={15} /> Back to sessions</button>
        <EmptyState
          icon={<Lock size={24} />}
          title="Room is private to participants"
          description={`Switch to ${session.learnerName} or ${session.tutor} to join this session room.`}
          action={<Button onClick={() => go('/sessions')}>Back to my sessions</Button>}
        />
      </>
    );
  }

  const mins = Math.floor(elapsedSeconds / 60);
  const secs = elapsedSeconds % 60;
  const formattedTimer = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const isTutor = session.tutorId === account.id;

  const handleSendChat = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = chatDraft.trim();
    if (!trimmed) return;
    const now = new Date();
    const timeLabel = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    setChatMessages((current) => [
      ...current,
      {
        id: `msg-${Date.now()}`,
        sender: account.name.split(' ')[0],
        role: isTutor ? 'tutor' : 'learner',
        text: trimmed,
        time: timeLabel,
      },
    ]);
    setChatDraft('');
  };

  const handleEndSession = async () => {
    if (generating) return;
    setGenerating(true);
    try {
      const recap = await generateRecap(session, chatMessages, sharedNotes, elapsedSeconds);
      saveRecap(recap);
      completeSessionRecord(session.id);
      playSound('achievement');
      onNotify('Session recap saved to My Notes.');
      go(`/recaps/${recap.id}`);
    } catch {
      playSound('error');
      setGenerating(false);
      onNotify('Could not generate recap. Please try again.');
    }
  };

  return (
    <div className="meeting-room-shell">
      <div className="meeting-topbar">
        <div className="meeting-title-group">
          <button className="back-inline room-back" onClick={() => go(`/sessions/${session.id}`)} disabled={generating}>
            <ArrowLeft size={15} /> Session details
          </button>
          <div>
            <div className="meeting-title-row">
              <h1>{session.skill}</h1>
              <Badge tone="pink" dot>Simulated room</Badge>
            </div>
            <p>{session.topic} · {session.learningGoal}</p>
          </div>
        </div>
        <div className="meeting-topbar-actions">
          <div className="meeting-timer" aria-live="off" aria-label="Session timer">
            <span className="timer-dot" />
            <span>{formattedTimer}</span>
          </div>
          <Button variant="dark" onClick={handleEndSession} disabled={generating}>
            <PhoneOff size={15} /> End session
          </Button>
        </div>
      </div>

      {generating ? (
        <Card className="recap-loading-card" aria-live="polite">
          <div className="recap-spinner" aria-hidden="true" />
          <Badge tone="cream">Demo summary</Badge>
          <h2>Generating your recap...</h2>
          <p>Pulling together your agenda, meeting chat, and shared notepad into structured study notes.</p>
        </Card>
      ) : (
        <div className="meeting-grid">
          <div className="meeting-stage-col">
            <div className="video-tiles">
              <div className={`video-tile video-tile-tutor ${isTutor && camOff ? 'cam-off' : ''}`}>
                <div className="video-tile-badge"><Badge tone="cream">Tutor</Badge></div>
                <div className="video-tile-avatar">
                  <Avatar initials={session.initials} tone="pink" size="xl" />
                  <strong>{session.tutor}</strong>
                  <span>{isTutor && camOff ? 'Camera paused (simulated)' : 'Simulated video feed'}</span>
                </div>
                <div className="video-tile-foot">
                  <span>{session.tutor}</span>
                  <span className="video-media-state">{isTutor && micMuted ? <MicOff size={13} /> : <Mic size={13} />}</span>
                </div>
              </div>

              <div className={`video-tile video-tile-student ${!isTutor && camOff ? 'cam-off' : ''}`}>
                <div className="video-tile-badge"><Badge tone="white">Student</Badge></div>
                <div className="video-tile-avatar">
                  <Avatar initials={session.learnerInitials} tone="cream" size="xl" />
                  <strong>{session.learnerName}</strong>
                  <span>{!isTutor && camOff ? 'Camera paused (simulated)' : 'Simulated video feed'}</span>
                </div>
                <div className="video-tile-foot">
                  <span>{session.learnerName}</span>
                  <span className="video-media-state">{!isTutor && micMuted ? <MicOff size={13} /> : <Mic size={13} />}</span>
                </div>
              </div>
            </div>

            <div className="meeting-controls">
              <button
                type="button"
                className={`room-ctrl-btn ${micMuted ? 'off' : ''}`}
                aria-pressed={micMuted}
                onClick={() => setMicMuted((prev) => !prev)}
              >
                {micMuted ? <MicOff size={17} /> : <Mic size={17} />}
                <span>{micMuted ? 'Unmute' : 'Mute'}</span>
              </button>
              <button
                type="button"
                className={`room-ctrl-btn ${camOff ? 'off' : ''}`}
                aria-pressed={camOff}
                onClick={() => setCamOff((prev) => !prev)}
              >
                {camOff ? <VideoOff size={17} /> : <Video size={17} />}
                <span>{camOff ? 'Start video' : 'Stop video'}</span>
              </button>
              <span className="room-sim-note"><Info size={13} /> Prototype mode — no real video or audio is transmitted</span>
            </div>

            <Card className="room-notepad-card">
              <div className="card-heading">
                <div>
                  <span className="card-eyebrow">Shared notepad</span>
                  <h3>Topics & key points</h3>
                </div>
                <Badge tone="cream">Feeds into recap</Badge>
              </div>
              <textarea
                className="field textarea room-notepad-input"
                value={sharedNotes}
                onChange={(event) => setSharedNotes(event.target.value)}
                placeholder={'Jot down key concepts, questions ending with "?", or action items starting with "TODO:" or "- [ ] "...'}
              />
              <p className="settings-help">
                <Info size={13} /> When you end the session, your recap is built strictly from this notepad, your chat messages, and the session agenda.
              </p>
            </Card>
          </div>

          <Card className="room-chat-card">
            <div className="card-heading">
              <div>
                <span className="card-eyebrow">Meeting chat</span>
                <h3>Live messages</h3>
              </div>
              <Badge tone="pink">{chatMessages.length}</Badge>
            </div>
            <div className="room-chat-list">
              {chatMessages.length === 0 ? (
                <div className="room-chat-empty">
                  <MessageCircle size={20} />
                  <p>No messages yet. Share links, questions, or quick reminders here.</p>
                </div>
              ) : (
                chatMessages.map((msg) => (
                  <div key={msg.id} className={`room-chat-msg ${msg.role === (isTutor ? 'tutor' : 'learner') ? 'own' : ''}`}>
                    <div className="room-chat-msg-meta">
                      <strong>{msg.sender}</strong>
                      <span>{msg.time}</span>
                    </div>
                    <p>{msg.text}</p>
                  </div>
                ))
              )}
            </div>
            <form className="room-chat-form" onSubmit={handleSendChat}>
              <input
                value={chatDraft}
                onChange={(event) => setChatDraft(event.target.value)}
                placeholder="Type a message..."
              />
              <button type="submit" aria-label="Send message"><Send size={15} /></button>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}

function RecapsPage({ recaps }: { recaps: SessionRecap[] }) {
  const [query, setQuery] = useState('');
  const [skillFilter, setSkillFilter] = useState('All skills');
  const [tutorFilter, setTutorFilter] = useState('All tutors');

  const skillOptions = useMemo(
    () => ['All skills', ...Array.from(new Set(recaps.map((recap) => recap.skill)))],
    [recaps]
  );
  const tutorOptions = useMemo(
    () => ['All tutors', ...Array.from(new Set(recaps.map((recap) => recap.tutor)))],
    [recaps]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return recaps.filter((recap) => {
      const matchesSkill = skillFilter === 'All skills' || recap.skill === skillFilter;
      const matchesTutor = tutorFilter === 'All tutors' || recap.tutor === tutorFilter;
      const haystack = `${recap.skill} ${recap.tutor} ${recap.summary} ${recap.studyNotes} ${recap.keyConcepts.join(' ')}`.toLowerCase();
      return matchesSkill && matchesTutor && (!q || haystack.includes(q));
    });
  }, [recaps, query, skillFilter, tutorFilter]);

  return (
    <>
      <PageTitle
        eyebrow="Saved study notes"
        title="My Notes"
        description="Automatic session recaps, key concepts, open questions, and checklists saved from every finished swap."
        action={
          <Button variant="outline" onClick={() => go('/sessions')}>
            View sessions <ArrowRight size={15} />
          </Button>
        }
      />

      <div className="feed-toolbar recaps-toolbar">
        <div className="big-search">
          <Search size={17} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search notes, skills, or tutors"
          />
        </div>
        <div className="filter-selects">
          <AppSelect aria-label="Filter by skill" value={skillFilter} onChange={(event) => setSkillFilter(event.target.value)}>
            {skillOptions.map((item) => <option key={item}>{item}</option>)}
          </AppSelect>
          <AppSelect aria-label="Filter by tutor" value={tutorFilter} onChange={(event) => setTutorFilter(event.target.value)}>
            {tutorOptions.map((item) => <option key={item}>{item}</option>)}
          </AppSelect>
        </div>
      </div>

      {filtered.length > 0 ? (
        <div className="recaps-grid">
          {filtered.map((recap) => {
            const doneCount = recap.actionItems.filter((item) => item.done).length;
            return (
              <Card key={recap.id} className="recap-card" onClick={() => go(`/recaps/${recap.id}`)}>
                <div className="recap-card-top">
                  <Badge tone="cream">Demo summary</Badge>
                  <span className="recap-date-meta">{recap.date} · {recap.duration}</span>
                </div>
                <h3>{recap.skill}</h3>
                <div className="recap-tutor-line">
                  <Avatar initials={recap.tutorInitials} tone="pink" size="sm" />
                  <span>with <strong>{recap.tutor}</strong></span>
                </div>
                <p className="recap-card-summary">{recap.summary}</p>
                <div className="recap-card-foot">
                  <span>
                    {recap.actionItems.length > 0
                      ? `${doneCount}/${recap.actionItems.length} action items done`
                      : `${recap.keyConcepts.length} key concepts`}
                  </span>
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      go(`/recaps/${recap.id}`);
                    }}
                  >
                    Open recap <ArrowRight size={13} />
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={<NotebookPen size={24} />}
          title="No recaps match"
          description="Finish a session from My sessions or clear your filters to view saved study notes."
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setQuery('');
                setSkillFilter('All skills');
                setTutorFilter('All tutors');
              }}
            >
              Clear filters
            </Button>
          }
        />
      )}
    </>
  );
}

function RecapDetailPage({
  recapId,
  onNotify,
}: {
  recapId: string;
  onNotify: (message: string) => void;
}) {
  const [recap, setRecap] = useState<SessionRecap | null>(() => getRecapById(recapId));
  const [isEditingNotes, setIsEditingNotes] = useState(false);
  const [notesDraft, setNotesDraft] = useState(() => getRecapById(recapId)?.studyNotes || '');

  useEffect(() => {
    const sync = () => {
      const fresh = getRecapById(recapId);
      setRecap(fresh);
      if (!isEditingNotes && fresh) setNotesDraft(fresh.studyNotes);
    };
    sync();
    return subscribeToRecaps(sync);
  }, [recapId, isEditingNotes]);

  if (!recap) {
    return (
      <>
        <button className="back-inline" onClick={() => go('/recaps')}><ArrowLeft size={15} /> Back to My Notes</button>
        <EmptyState
          icon={<NotebookPen size={24} />}
          title="Recap not found"
          description="This recap may have been cleared from browser storage."
          action={<Button onClick={() => go('/recaps')}>Go to My Notes</Button>}
        />
      </>
    );
  }

  const handleToggleAction = (actionId: string) => {
    const nextItems = recap.actionItems.map((item) =>
      item.id === actionId ? { ...item, done: !item.done } : item
    );
    const updated = updateRecap(recap.id, { actionItems: nextItems });
    if (updated) setRecap(updated);
  };

  const handleSaveNotes = () => {
    const updated = updateRecap(recap.id, { studyNotes: notesDraft });
    if (updated) {
      setRecap(updated);
      setIsEditingNotes(false);
      onNotify('Study notes saved.');
    }
  };

  const handleCopy = async () => {
    const markdown = formatRecapMarkdown(recap);
    try {
      await navigator.clipboard.writeText(markdown);
      onNotify('Recap copied as Markdown.');
    } catch {
      const area = document.createElement('textarea');
      area.value = markdown;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
      onNotify('Recap copied as Markdown.');
    }
  };

  const handleDownload = () => {
    const markdown = formatRecapMarkdown(recap);
    const slug = recap.skill.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${slug || 'session'}-recap.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify('Downloaded recap as .md file.');
  };

  const doneCount = recap.actionItems.filter((item) => item.done).length;

  return (
    <>
      <button className="back-inline" onClick={() => go('/recaps')}><ArrowLeft size={15} /> Back to My Notes</button>

      <div className="detail-head recap-detail-head">
        <div>
          <div className="recap-head-badges">
            <Badge tone="cream" dot>Demo summary</Badge>
            <Badge tone="pink">{recap.skill}</Badge>
          </div>
          <h1>{recap.skill} Recap</h1>
          <p>{recap.date} · {recap.duration} · with {recap.tutor}</p>
        </div>
        <div className="detail-head-actions recap-head-actions">
          <Button variant="outline" size="sm" onClick={handleCopy}>
            <Copy size={14} /> Copy notes
          </Button>
          <Button variant="soft" size="sm" onClick={handleDownload}>
            <Download size={14} /> Download .md
          </Button>
        </div>
      </div>

      <div className="recap-demo-banner">
        <Info size={16} />
        <span>
          <strong>Demo summary:</strong> No real AI or audio transcription is connected yet. This recap is generated locally from your session agenda, chat, and shared notepad.
        </span>
      </div>

      <div className="recap-detail-grid">
        <div className="recap-main-col">
          <Card className="recap-section-card">
            <span className="card-eyebrow">Summary of what was covered</span>
            <p className="recap-summary-text">{recap.summary}</p>
          </Card>

          <Card className="recap-section-card">
            <div className="card-heading">
              <div>
                <span className="card-eyebrow">Study notes</span>
                <h3>Editable notes</h3>
              </div>
              {isEditingNotes ? (
                <div className="recap-edit-actions">
                  <Button variant="ghost" size="sm" onClick={() => { setNotesDraft(recap.studyNotes); setIsEditingNotes(false); }}>
                    Cancel
                  </Button>
                  <Button size="sm" onClick={handleSaveNotes}>
                    <Check size={14} /> Save notes
                  </Button>
                </div>
              ) : (
                <Button variant="outline" size="sm" onClick={() => { setNotesDraft(recap.studyNotes); setIsEditingNotes(true); }}>
                  <Edit3 size={14} /> Edit notes
                </Button>
              )}
            </div>
            {isEditingNotes ? (
              <textarea
                className="field textarea recap-notes-editor"
                value={notesDraft}
                onChange={(event) => setNotesDraft(event.target.value)}
                placeholder="Write or refine your study notes..."
              />
            ) : recap.studyNotes.trim() ? (
              <pre className="recap-notes-rendered">{recap.studyNotes}</pre>
            ) : (
              <p className="recap-empty-text">No study notes were captured yet. Click &ldquo;Edit notes&rdquo; to add your own.</p>
            )}
          </Card>
        </div>

        <div className="recap-side-col">
          <Card className="recap-section-card">
            <span className="card-eyebrow">Session details</span>
            <div className="recap-meta-list">
              <div><span>Tutor</span><strong>{recap.tutor}</strong></div>
              <div><span>Skill</span><strong>{recap.skill}</strong></div>
              <div><span>Date</span><strong>{recap.date}</strong></div>
              <div><span>Duration</span><strong>{recap.duration}</strong></div>
            </div>
          </Card>

          <Card className="recap-section-card">
            <span className="card-eyebrow">Key concepts</span>
            {recap.keyConcepts.length > 0 ? (
              <ul className="recap-bullet-list">
                {recap.keyConcepts.map((concept, idx) => (
                  <li key={idx}>{concept}</li>
                ))}
              </ul>
            ) : (
              <p className="recap-empty-text">No key concepts extracted from this session.</p>
            )}
          </Card>

          <Card className="recap-section-card">
            <span className="card-eyebrow">Questions left open</span>
            {recap.openQuestions.length > 0 ? (
              <ul className="recap-bullet-list questions">
                {recap.openQuestions.map((question, idx) => (
                  <li key={idx}>{question}</li>
                ))}
              </ul>
            ) : (
              <p className="recap-empty-text">No open questions were recorded.</p>
            )}
          </Card>

          <Card className="recap-section-card">
            <div className="card-heading">
              <span className="card-eyebrow">Action items</span>
              {recap.actionItems.length > 0 && (
                <Badge tone="pink">{doneCount}/{recap.actionItems.length}</Badge>
              )}
            </div>
            {recap.actionItems.length > 0 ? (
              <div className="recap-checklist">
                {recap.actionItems.map((item) => (
                  <label key={item.id} className={`recap-check-item ${item.done ? 'done' : ''}`}>
                    <input
                      type="checkbox"
                      checked={item.done}
                      onChange={() => handleToggleAction(item.id)}
                    />
                    <span>{item.text}</span>
                  </label>
                ))}
              </div>
            ) : (
              <p className="recap-empty-text">No action items recorded. Prefix lines with &ldquo;TODO:&rdquo; or &ldquo;- [ ] &rdquo; during sessions to auto-extract them.</p>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}

function Doubts({
  bounties,
  pointsBalance,
  onClaimBounty,
  onSolveBounty,
  onCreateBounty,
}: {
  bounties: BountyItem[];
  pointsBalance: number;
  onClaimBounty: (bountyId: string) => void;
  onSolveBounty: (bountyId: string) => void;
  onCreateBounty: (input: CreateBountyInput) => { ok: true } | { ok: false; error: string };
}) {
  const initialTab = new URLSearchParams(window.location.search).get('tab') === 'bounties' ? 'bounties' : 'feed';
  const [activeTab, setActiveTab] = useState<'feed' | 'bounties'>(initialTab);
  const [bountyFilter, setBountyFilter] = useState<'all' | 'urgent' | 'exam-week' | 'open' | 'claimed' | 'solved'>('all');
  const [bountyQuery, setBountyQuery] = useState('');
  const [ask, setAsk] = useState(false);
  const [postBountyOpen, setPostBountyOpen] = useState(false);
  const [liked, setLiked] = useState<number[]>([]);

  useEffect(() => {
    const syncFromUrl = () => {
      if (new URLSearchParams(window.location.search).get('tab') === 'bounties') {
        setActiveTab('bounties');
      }
    };
    window.addEventListener('popstate', syncFromUrl);
    return () => window.removeEventListener('popstate', syncFromUrl);
  }, []);

  const openBountiesCount = bounties.filter((item) => item.status === 'open').length;
  const filteredBounties = bounties.filter((bounty) => {
    const matchesFilter =
      bountyFilter === 'all' ||
      bounty.urgency === bountyFilter ||
      bounty.status === bountyFilter;
    const haystack = `${bounty.title} ${bounty.courseCode || ''} ${bounty.topic} ${bounty.description}`.toLowerCase();
    return matchesFilter && haystack.includes(bountyQuery.toLowerCase());
  });

  return (
    <>
      <PageTitle
        eyebrow="Learn out loud"
        title={activeTab === 'bounties' ? 'Exam-Week Bounty Board' : 'Doubt feed'}
        description={
          activeTab === 'bounties'
            ? 'Time-sensitive problems with surge point rewards. Claim first, solve clearly, collect instantly.'
            : 'Ask the question you almost didn’t. Someone on campus probably knows.'
        }
        action={
          activeTab === 'bounties' ? (
            <Button onClick={() => setPostBountyOpen(true)}>Post a Bounty <Plus size={16} /></Button>
          ) : (
            <div className="doubt-head-actions">
              <Button variant="outline" onClick={() => setPostBountyOpen(true)}>Post a Bounty</Button>
              <Button onClick={() => setAsk(true)}>Ask a doubt <Plus size={16} /></Button>
            </div>
          )
        }
      />

      <div className="stuck-mode">
        <div className="stuck-icon"><Zap size={20} /></div>
        <div>
          <strong>Stuck Mode · Surge Points</strong>
          <span>{openBountiesCount} open campus {openBountiesCount === 1 ? 'bounty' : 'bounties'} ready to claim. Solve urgent exam-week questions for bonus points.</span>
        </div>
        <Button variant="dark" size="sm" onClick={() => { setActiveTab('bounties'); go('/doubts?tab=bounties'); }}>
          Open Bounty Board <ArrowRight size={14} />
        </Button>
      </div>

      <div className="tabs-row doubt-tabs-row">
        <div className="tabs">
          <button className={activeTab === 'feed' ? 'active' : ''} onClick={() => setActiveTab('feed')}>
            Doubt feed
          </button>
          <button className={activeTab === 'bounties' ? 'active' : ''} onClick={() => setActiveTab('bounties')}>
            Bounty Board <span>{openBountiesCount}</span>
          </button>
        </div>
        <div className="bounty-balance-chip">
          <Coins size={14} />
          <span>Balance: <strong>{pointsBalance} pts</strong></span>
        </div>
      </div>

      {activeTab === 'feed' ? (
        <>
          <div className="feed-toolbar">
            <div className="big-search"><Search size={17} /><input placeholder="Search doubts" /></div>
            <div className="filter-pills">
              <button className="active">All</button>
              <button>My skills</button>
              <button>Unanswered</button>
              <button><Filter size={14} /> Filters</button>
            </div>
          </div>
          <div className="doubt-layout">
            <div className="question-list">
              {questions.map((question) => (
                <Card className="question-card" key={question.id}>
                  <div className="question-votes">
                    <button
                      className={liked.includes(question.id) ? 'liked' : ''}
                      onClick={() => setLiked((current) => current.includes(question.id) ? current.filter((id) => id !== question.id) : [...current, question.id])}
                    >
                      <ThumbsUp size={16} />
                    </button>
                    <strong>{question.votes + (liked.includes(question.id) ? 1 : 0)}</strong>
                    <span>helpful</span>
                  </div>
                  <div className="question-main">
                    <div className="question-meta">
                      <Avatar initials={question.initials} tone={question.accent} size="sm" />
                      <span>{question.author} · {question.time}</span>
                      <Badge tone={question.accent}>{question.tag}</Badge>
                    </div>
                    <h3>{question.title}</h3>
                    <p>{question.body}</p>
                    <AvailableTutorsForDoubt
                      tag={question.tag}
                      onConnect={() => go('/matches')}
                    />
                    <div className="question-footer">
                      <span><MessageCircle size={14} /> {question.answers} answers</span>
                      <button onClick={() => setAsk(true)}>View question <ArrowRight size={14} /></button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
            <Card className="answer-side">
              <div className="answer-side-icon"><Sparkles size={18} /></div>
              <h3>Need an answer fast?</h3>
              <p>Post an exam-week bounty with surge points so campus tutors jump on your problem first.</p>
              <Button variant="outline" onClick={() => setPostBountyOpen(true)}>Post a Bounty <ArrowRight size={14} /></Button>
            </Card>
          </div>
        </>
      ) : (
        <>
          <div className="feed-toolbar">
            <div className="big-search">
              <Search size={17} />
              <input
                value={bountyQuery}
                onChange={(event) => setBountyQuery(event.target.value)}
                placeholder="Search bounties by course code, topic, or title"
              />
            </div>
            <div className="filter-pills">
              {([
                ['all', 'All'],
                ['urgent', 'Urgent'],
                ['exam-week', 'Exam Week'],
                ['open', 'Open'],
                ['claimed', 'Claimed'],
                ['solved', 'Solved'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  className={bountyFilter === key ? 'active' : ''}
                  onClick={() => setBountyFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="bounty-grid">
            {filteredBounties.map((bounty) => (
              <BountyCard
                key={bounty.id}
                bounty={bounty}
                onClaim={onClaimBounty}
                onSolve={onSolveBounty}
              />
            ))}
          </div>
          {filteredBounties.length === 0 && (
            <EmptyState
              icon={<Zap size={24} />}
              title="No bounties match this filter"
              description="Try another filter or post the first bounty for this course."
              action={<Button size="sm" onClick={() => { setBountyFilter('all'); setBountyQuery(''); }}>Clear filters</Button>}
            />
          )}
        </>
      )}

      {ask && <DoubtModal onClose={() => setAsk(false)} />}
      {postBountyOpen && (
        <BountyModal
          pointsBalance={pointsBalance}
          onSubmit={onCreateBounty}
          onClose={() => setPostBountyOpen(false)}
        />
      )}
    </>
  );
}

const DEADLINE_OPTIONS = [
  'In 2h',
  'In 3h',
  'Tonight 11:00 PM',
  'Tomorrow 9:00 AM',
  'Tomorrow 5:00 PM',
  'Fri 6:00 PM',
] as const;

function BountyModal({
  pointsBalance,
  onSubmit,
  onClose,
}: {
  pointsBalance: number;
  onSubmit: (input: CreateBountyInput) => { ok: true } | { ok: false; error: string };
  onClose: () => void;
}) {
  const [title, setTitle] = useState('');
  const [courseCode, setCourseCode] = useState('');
  const [topic, setTopic] = useState('');
  const [description, setDescription] = useState('');
  const [urgency, setUrgency] = useState<BountyItem['urgency']>('exam-week');
  const [deadline, setDeadline] = useState<string>('Tonight 11:00 PM');
  const [rewardPoints, setRewardPoints] = useState(50);
  const [error, setError] = useState('');
  const [posted, setPosted] = useState(false);

  const clampedReward = Math.min(150, Math.max(15, Number.isFinite(rewardPoints) ? rewardPoints : 50));
  const projectedBalance = pointsBalance - clampedReward;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    const result = onSubmit({
      title,
      courseCode,
      topic,
      description,
      urgency,
      deadline,
      rewardPoints: clampedReward,
    });
    if (!result.ok) {
      playSound('error');
      setError(result.error);
      return;
    }
    setPosted(true);
  };

  return (
    <Modal title={posted ? 'Bounty posted' : 'Post a Bounty'} onClose={onClose}>
      {posted ? (
        <div className="success-modal">
          <div className="success-icon"><Check size={24} /></div>
          <h3>Surge bounty is live.</h3>
          <p>{clampedReward} pts were reserved from your wallet and will be awarded to the first peer who solves it.</p>
          <div className="booking-summary confirmed">
            <div><span>Title</span><strong>{title}</strong></div>
            <div><span>Reward</span><strong>+{clampedReward} pts</strong></div>
            <div><span>Remaining balance</span><strong>{pointsBalance} pts</strong></div>
          </div>
          <Button onClick={onClose}>Back to Bounty Board</Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          <label className="field-label" htmlFor="bounty-title">Problem title <span className="required-mark">Required</span></label>
          <input
            id="bounty-title"
            className="field"
            value={title}
            onChange={(event) => { setTitle(event.target.value); if (error) setError(''); }}
            placeholder="e.g. Fix recurrence relation in divide-and-conquer proof"
            maxLength={120}
          />

          <div className="bounty-form-row">
            <div>
              <label className="field-label" htmlFor="bounty-course">Course code <span>Optional</span></label>
              <input
                id="bounty-course"
                className="field"
                value={courseCode}
                onChange={(event) => setCourseCode(event.target.value)}
                placeholder="e.g. CS 201"
                maxLength={20}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="bounty-topic">Topic <span className="required-mark">Required</span></label>
              <input
                id="bounty-topic"
                className="field"
                value={topic}
                onChange={(event) => { setTopic(event.target.value); if (error) setError(''); }}
                placeholder="e.g. Dynamic programming"
                maxLength={40}
              />
            </div>
          </div>

          <label className="field-label" htmlFor="bounty-desc">Description</label>
          <textarea
            id="bounty-desc"
            className="field textarea"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Share what you've tried and what you need checked..."
            maxLength={350}
          />

          <div className="bounty-form-row">
            <div>
              <label className="field-label" htmlFor="bounty-urgency">Urgency</label>
              <AppSelect
                id="bounty-urgency"
                className="field"
                value={urgency}
                onChange={(event) => setUrgency(event.target.value as BountyItem['urgency'])}
              >
                <option value="urgent">Urgent</option>
                <option value="exam-week">Exam Week</option>
                <option value="standard">Standard</option>
              </AppSelect>
            </div>
            <div>
              <label className="field-label" htmlFor="bounty-deadline">Deadline</label>
              <AppSelect
                id="bounty-deadline"
                className="field"
                value={deadline}
                onChange={(event) => setDeadline(event.target.value)}
              >
                {DEADLINE_OPTIONS.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </AppSelect>
            </div>
          </div>

          <label className="field-label" htmlFor="bounty-reward-range">
            Reward points <span>15–150 pts</span>
          </label>
          <div className="bounty-reward-control">
            <input
              id="bounty-reward-range"
              type="range"
              min={15}
              max={150}
              step={5}
              value={clampedReward}
              onChange={(event) => { setRewardPoints(Number(event.target.value)); if (error) setError(''); }}
            />
            <input
              type="number"
              className="field bounty-reward-number"
              aria-label="Reward points amount"
              min={15}
              max={150}
              value={rewardPoints}
              onChange={(event) => { setRewardPoints(Number(event.target.value)); if (error) setError(''); }}
            />
          </div>

          <div className="booking-summary">
            <span className="card-eyebrow">Wallet escrow preview</span>
            <div><span>Current balance</span><strong>{pointsBalance} pts</strong></div>
            <div><span>Bounty reward</span><strong>-{clampedReward} pts</strong></div>
            <div className="summary-total">
              <span>Balance after posting</span>
              <strong className={projectedBalance < 0 ? 'bounty-insufficient' : ''}>{projectedBalance} pts</strong>
            </div>
          </div>

          {error && <p className="form-error" role="alert">{error}</p>}

          <div className="modal-actions">
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={projectedBalance < 0}>
              Post Bounty (-{clampedReward} pts) <Send size={15} />
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
function DoubtModal({ onClose }: { onClose: () => void }) { const [posted, setPosted] = useState(false); return <Modal title={posted ? 'Doubt posted' : 'Ask a doubt'} onClose={onClose}>{posted ? <div className="success-modal"><div className="success-icon"><Check size={24} /></div><h3>It’s out in the world.</h3><p>Your campus community can now help you get unstuck.</p><Button onClick={onClose}>Back to feed</Button></div> : <><label className="field-label">What are you stuck on?</label><input className="field" placeholder="Give your question a clear title" /><label className="field-label">Add some context</label><textarea className="field textarea tall" placeholder="Share what you’ve tried and where it breaks down..." /><ShortVideoDoubtRecorder /><div className="upload-box"><Image size={19} /><span>Attach a screenshot or file <small>PNG, JPG, PDF up to 10MB</small></span><button><Plus size={15} /></button></div><div className="modal-actions"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button onClick={() => setPosted(true)}>Post doubt <Send size={15} /></Button></div></>}</Modal>; }

function Pods() {
  const [joined, setJoined] = useState<number[]>(() => JSON.parse(localStorage.getItem('xchange-pods') || '[]') as number[]);
  const join = (id: number) => {
    if (joined.includes(id)) return;
    const next = [...joined, id];
    setJoined(next); localStorage.setItem('xchange-pods', JSON.stringify(next));
    playSound('levelUp');
  };
  return <><PageTitle eyebrow="Learn in good company" title="Study pods" description="Small groups, shared goals, and the gentle pressure that gets things done." action={<Button onClick={() => go('/pods/1')}>Create a pod <Plus size={16} /></Button>} /><div className="pod-feature"><div><Kicker>Designed for momentum</Kicker><h2>Make space for the work<br /><em>you keep postponing.</em></h2><p>A pod is a small, reliable circle of students learning toward the same outcome.</p><Button variant="dark" onClick={() => go('/pods/1')}>See a pod in action <ArrowRight size={15} /></Button></div><div className="pod-feature-visual"><div className="pod-people"><Avatar initials="AM" tone="cream" /><Avatar initials="MS" tone="pink" /><Avatar initials="IR" tone="cola" /><span>+4</span></div><span className="pod-goal">Weekly goal · 68%</span><ProgressBar value={68} tone="cola" /></div></div><div className="section-heading pod-heading"><h2>Discover a pod</h2><button>View your pods <ArrowRight size={15} /></button></div><div className="pod-grid">{pods.map((pod) => <Card key={pod.id} className={`pod-card pod-card-${pod.accent}`}><div className="pod-card-top"><Badge tone={pod.accent}>{pod.level}</Badge><button><MoreHorizontal size={17} /></button></div><div className="pod-icon"><Users size={21} /></div><h3>{pod.name}</h3><span className="pod-skill">{pod.skill}</span><p>{pod.goal}</p><div className="pod-progress"><div><span>Progress</span><strong>{pod.progress}%</strong></div><ProgressBar value={pod.progress} tone={pod.accent} /></div><div className="pod-card-bottom"><span><Users size={14} /> {pod.members}/{pod.max} members</span><button onClick={() => { join(pod.id); go(`/pods/${pod.id}`); }}>{joined.includes(pod.id) ? 'Open pod' : 'Join pod'} <ArrowRight size={14} /></button></div></Card>)}</div></>;
}

function PodDetails() {
  return <><button className="back-inline" onClick={() => go('/pods')}><ArrowLeft size={15} /> Back to pods</button><div className="detail-head pod-detail-head"><div><Badge tone="pink">Study pod · 5 members</Badge><h1>Ship your first portfolio</h1><p>Product design · Beginner friendly · Sundays at 11 AM</p></div><Button>Join the pod <Plus size={15} /></Button></div><div className="pod-detail-grid"><div><Card className="pod-goal-card"><div className="card-heading"><div><span className="card-eyebrow">Our shared goal</span><h3>Publish one polished portfolio case study by October.</h3></div><Badge tone="pink">68% complete</Badge></div><ProgressBar value={68} tone="pink" /><div className="checklist"><div className="done"><span><Check size={14} /></span><strong>Choose a project to feature</strong><small>Completed by everyone</small></div><div className="done"><span><Check size={14} /></span><strong>Write the problem statement</strong><small>Completed by 4/5 members</small></div><div><span>3</span><strong>Build the case study flow</strong><small>In progress · due Sunday</small></div><div><span>4</span><strong>Peer review circle</strong><small>Not started</small></div></div></Card><GroupAvailabilityFinder /><Card className="chat-card"><div className="card-heading"><div><span className="card-eyebrow">Pod chat</span><h3>A little encouragement goes a long way.</h3></div><button className="icon-button"><MoreHorizontal size={16} /></button></div><div className="chat-messages"><div><Avatar initials="MS" tone="pink" size="sm" /><p><strong>Maya</strong> I found a great example of a concise case study intro. Sharing in resources.</p></div><div className="chat-own"><p><strong>You</strong> Perfect timing. I’ll bring my first draft on Sunday.</p><Avatar initials="JD" tone="cola" size="sm" /></div></div><div className="chat-input"><input placeholder="Message your pod..." /><button><Send size={15} /></button></div></Card></div><div className="pod-detail-side"><PodTutorAndRotation onRequestTutor={() => go('/matches')} /><Card className="member-card"><div className="card-heading"><h3>Pod members</h3><button>See all</button></div>{[['MS', 'Maya Shah', 'Facilitator', 'pink'], ['AM', 'Aarav Mehta', 'Member', 'cream'], ['IR', 'Ishaan Rao', 'Member', 'cola'], ['ZK', 'Zoya Khan', 'Member', 'cream']].map(([initials, name, role, tone]) => <div className="member-row" key={name}><Avatar initials={initials} tone={tone as 'pink' | 'cream' | 'cola'} size="sm" /><div><strong>{name}</strong><span>{role}</span></div><button><MessageCircle size={15} /></button></div>)}</Card><Card className="resource-card"><div className="card-heading"><h3>Resources</h3><button><Plus size={15} /></button></div><div className="resource"><FileText size={16} /><div><strong>Case study checklist</strong><span>Shared by Maya · PDF</span></div><ChevronRight size={15} /></div><div className="resource"><LinkIcon size={16} /><div><strong>Portfolio inspiration</strong><span>Shared by Aarav · Link</span></div><ChevronRight size={15} /></div></Card></div></div></>;
}

function Communities() {
  const [sortBy, setSortBy] = useState('activity');
  const sortedCommunities = [...communities].sort((a, b) => sortBy === 'name' ? a.name.localeCompare(b.name) : b.posts - a.posts);
  return <><PageTitle eyebrow="Find your corner" title="Communities" description="Shared interests, generous feedback, and a reason to show up." action={<Button onClick={() => go('/communities/1')}>Start a discussion <Plus size={16} /></Button>} /><div className="community-hero"><div><Kicker>There’s room for your perspective</Kicker><h2>Find people who get<br /><em>why you care.</em></h2><p>Join conversations that make your interests feel a little less niche.</p></div><div className="community-hero-art"><div className="community-bubble bubble-one"><Code2 size={17} /></div><div className="community-bubble bubble-two"><PenTool size={17} /></div><div className="community-bubble bubble-three"><BrainCircuit size={17} /></div><div className="community-bubble bubble-four"><Music2Icon /></div><div className="community-center"><Users size={28} /></div></div></div><div className="section-heading"><h2>Browse communities</h2><AppSelect aria-label="Sort communities" value={sortBy} onChange={event => setSortBy(event.target.value)}><option value="activity">Most active</option><option value="name">Name A–Z</option></AppSelect></div><div className="community-grid">{sortedCommunities.map((community) => <Card className="community-card" key={community.id} onClick={() => go(`/communities/${community.id}`)}><div className={`community-icon icon-${community.accent}`}><CommunityIcon name={community.icon} /></div><div className="community-card-top"><h3>{community.name}</h3><Badge tone={community.accent}>{community.members} members</Badge></div><p>{community.description}</p><div className="community-bottom"><span>{community.posts} active discussions</span><ArrowRight size={16} /></div></Card>)}</div></>;
}
function CommunityIcon({ name }: { name: string }) { const icons: Record<string, React.ReactNode> = { Code2: <Code2 size={21} />, PenTool: <PenTool size={21} />, BrainCircuit: <BrainCircuit size={21} />, Lightbulb: <Lightbulb size={21} />, Music2: <Music2Icon />, Trophy: <Trophy size={21} /> }; return icons[name] || <Users size={21} />; }
function Music2Icon() { return <Mic2 size={21} />; }

function CommunityDetails() {
  return <><button className="back-inline" onClick={() => go('/communities')}><ArrowLeft size={15} /> Back to communities</button><div className="community-detail-top"><div className="community-detail-icon icon-cola"><Code2 size={27} /></div><div><Badge tone="cream">1.2k members</Badge><h1>Coding & Development</h1><p>Build in public, debug together, and share the small wins.</p></div><Button>Join community <Plus size={15} /></Button></div><SeasonalEventsAndChallenges /><div className="community-detail-layout"><div><div className="tabs-row"><div className="tabs"><button className="active">Discussions</button><button>Resources</button><button>Events</button></div><Button variant="soft" size="sm" onClick={() => go('/doubts')}>Start a post <Plus size={14} /></Button></div><div className="discussion-list">{questions.map((question, index) => <Card className="discussion-card" key={question.id}><div className="discussion-meta"><Avatar initials={question.initials} tone={question.accent} size="sm" /><span><strong>{question.author}</strong> shared in <b>General</b> · {index + 1}h ago</span></div><h3>{question.title}</h3><p>{question.body}</p><div className="discussion-footer"><span><MessageCircle size={14} /> {question.answers} replies</span><span><Heart size={14} /> {question.votes} likes</span><button>Open thread <ArrowRight size={14} /></button></div></Card>)}</div></div><Card className="community-side-card"><span className="card-eyebrow">About this community</span><p>A welcoming place for students who build, break, and learn how software works.</p><div className="side-stat"><Users size={16} /><span>1,208 members</span></div><div className="side-stat"><Calendar size={16} /><span>Next event · Friday 6 PM</span></div><div className="side-stat"><ShieldCheck size={16} /><span>Moderated community</span></div><hr /><span className="card-eyebrow">Popular tags</span><div className="tag-cloud"><Badge tone="cola">React</Badge><Badge tone="pink">Python</Badge><Badge tone="cream">Career</Badge><Badge tone="cola">Debugging</Badge></div></Card></div></>;
}

function Wallet({
  pointsBalance,
  contracts,
  onSimulateEarn,
  onAddPoints,
}: {
  pointsBalance: number;
  contracts: StudyBuddyContract[];
  onSimulateEarn: () => void;
  onAddPoints: (amount: number, label: string) => void;
}) {
  const activeContracts = contracts.filter((contract) => contract.streakActive);
  return (
    <>
      <PageTitle
        eyebrow="Your learning currency"
        title="Wallet & points"
        description="Keep track of what you’ve earned, spent, and made possible."
        action={<Button onClick={onSimulateEarn}><Plus size={15} /> Simulate earning</Button>}
      />
      {activeContracts.length > 0 && (
        <div className="wallet-streak-banner">
          <div className="wallet-streak-icon"><Flame size={19} /></div>
          <div>
            <strong>Duo Streak Bonus active (+10%)</strong>
            <span>
              Earning bonus points on swaps with {activeContracts.map((item) => item.partnerName).join(', ')}.
            </span>
          </div>
          <Button variant="outline" size="sm" onClick={() => go('/dashboard')}>Manage buddies</Button>
        </div>
      )}
      <div className="wallet-grid">
        <Card className="wallet-balance"><div className="wallet-balance-top"><span className="card-eyebrow">Spendable balance</span><WalletCards size={20} /></div><strong><AnimatedNumber value={pointsBalance} /></strong><span className="wallet-unit">points</span><div className="wallet-balance-bottom"><span><ArrowDownLeft size={14} /> {activeContracts.length > 0 ? `+10% streak bonus ready` : '+55 this month'}</span><button onClick={() => go('/matches')}>Spend points <ArrowRight size={14} /></button></div></Card>
        <Card className="wallet-stat"><div className="wallet-stat-icon earned"><ArrowDownLeft size={18} /></div><span className="card-eyebrow">Total earned</span><strong>420 <small>pts</small></strong><span className="positive">+12% vs last month</span></Card>
        <Card className="wallet-stat"><div className="wallet-stat-icon spent"><ArrowDownLeft size={18} /></div><span className="card-eyebrow">Total spent</span><strong>145 <small>pts</small></strong><span>Across 7 learning sessions</span></Card>
        <Card className="wallet-stat pending-stat"><div className="wallet-stat-icon pending"><Flame size={18} /></div><span className="card-eyebrow">Streak multiplier</span><strong>{activeContracts.length > 0 ? '1.1x' : '1.0x'}</strong><span>{activeContracts.length} active duo {activeContracts.length === 1 ? 'streak' : 'streaks'}</span></Card>
      </div>
      <div className="wallet-columns">
        <div>
          <SectionHeading title="Recent activity" link="View all" />
          <Card className="transactions">{transactions.map((transaction) => <div className="transaction" key={transaction.id}><div className={`transaction-icon ${transaction.type}`}><ArrowDownLeft size={16} /></div><div><strong>{transaction.label}</strong><span>{transaction.date}</span></div><strong className={transaction.type === 'earned' ? 'amount-positive' : 'amount-negative'}>{transaction.amount}</strong></div>)}</Card>
        </div>
        <div>
          <SectionHeading title="Ways to earn" />
          <Card className="earn-card">
            <div className="earn-item"><div className="earn-icon"><BookOpen size={18} /></div><div><strong>Teach a session</strong><span>Earn 25–60 points per hour</span></div><ArrowRight size={15} /></div>
            <div className="earn-item"><div className="earn-icon"><Flame size={18} /></div><div><strong>Keep a Study Buddy streak</strong><span>+10% bonus pts after 3 swaps together</span></div><ArrowRight size={15} /></div>
            <div className="earn-item"><div className="earn-icon"><CircleHelp size={18} /></div><div><strong>Answer a doubt</strong><span>Earn up to 10 points for helpful answers</span></div><ArrowRight size={15} /></div>
          </Card>
        </div>
      </div>
      <PointsEconomyPanel pointsBalance={pointsBalance} onAddPoints={onAddPoints} />
      <div className="wallet-note"><Info size={17} /><span><strong>Points economy note:</strong> Demo purchase and cash-out flows are simulated for prototype testing. Your reputation score is separate and reflects reliability, not your balance.</span></div>
    </>
  );
}

function Profile({
  id,
  account,
  pointsBalance,
  contracts,
  isFavorite,
  onToggleFavorite,
  onRequest,
}: {
  id?: string;
  account: DemoAccount;
  pointsBalance: number;
  contracts: StudyBuddyContract[];
  isFavorite: (studentId: number) => boolean;
  onToggleFavorite: (student: Student) => void;
  onRequest: (student: Student) => void;
}) {
  const own = !id || id === 'me' || Number(id) === account.id;
  const student: Student = own
    ? { id: account.id, name: account.name, initials: account.initials, branch: account.branch, year: account.year, college: account.college, role: 'Tutor & learner', rating: 4.8, sessions: 21, points: pointsBalance, tier: 'Trusted member', skills: account.teach, wants: account.want, availability: 'Tue, Thu · Evenings', verified: true, accent: account.accent }
    : students.find((item) => item.id === Number(id)) || students[0];
  const partnerContract = !own ? contracts.find((item) => item.partnerId === String(student.id)) : undefined;
  const ownActiveStreaks = own ? contracts.filter((item) => item.streakActive).length : 0;
  const ownAvailability = useMemo(() => own ? formatAvailabilitySummary(loadAvailability()) : null, [own]);
  return <><div className="profile-cover"><div className="profile-pattern" /></div><div className="profile-page-head"><Avatar initials={student.initials} tone={student.accent} size="xl" /><div><div className="profile-name-row"><h1>{student.name}</h1>{student.verified && <Badge tone="pink" dot>College verified</Badge>}{partnerContract?.streakActive && <Badge tone="cream" dot><Flame size={11} /> Streak +10%</Badge>}{own && ownActiveStreaks > 0 && <Badge tone="cream" dot><Flame size={11} /> {ownActiveStreaks} active {ownActiveStreaks === 1 ? 'streak' : 'streaks'}</Badge>}</div><p>{student.branch} · {student.year} · {student.college}</p><div className="profile-meta"><Stars rating={student.rating} /><span><Award size={14} /> {student.tier}</span><span><CalendarCheck size={14} /> {student.sessions} sessions</span>{own && <span><Coins size={14} /> {pointsBalance} pts</span>}</div></div><div className="profile-head-actions">{own ? <Button onClick={() => go('/settings')}><Edit3 size={15} /> Edit profile</Button> : <><FavoriteButton active={isFavorite(student.id)} label={student.name} onToggle={() => onToggleFavorite(student)} /><Button onClick={() => onRequest(student)}>Request session <ArrowRight size={15} /></Button></>}<button className="icon-button"><MoreHorizontal size={18} /></button></div></div><div className="profile-layout"><div><Card className="about-card"><div className="card-heading"><h3>About {own ? 'you' : student.name.split(' ')[0]}</h3><button><Edit3 size={15} /></button></div><p>{own ? 'I like making complex things feel simple, whether that is a frontend system or a study plan. I tutor React and data structures, and I am learning design feedback.' : student.role + '. ' + 'Always happy to share notes, examples, and the honest version of what worked.'}</p></Card><IntroVideoCard studentId={student.id} name={student.name} own={own} /><Card className="skills-profile-card"><div className="card-heading"><h3>Courses & skills</h3><button><Edit3 size={15} /></button></div><div className="profile-skill-section"><span><Badge tone="cream">Tutoring</Badge> {own ? 'Courses you tutor' : `Courses ${student.name.split(' ')[0]} tutors`}</span><div>{student.skills.map((skill) => <Badge key={skill} tone="cola">{skill}</Badge>)}</div></div><div className="profile-skill-section"><span><Badge tone="pink">Learning</Badge> {own ? 'Courses you are learning' : `Courses ${student.name.split(' ')[0]} is learning`}</span><div>{student.wants.map((skill) => <Badge key={skill} tone="pink">{skill}</Badge>)}</div></div></Card><SkillEndorsementsCard studentId={student.id} skills={student.skills} own={own} /><Card className="proof-card"><div className="card-heading"><h3>Proof of practice</h3><button><Plus size={15} /></button></div><div className="proof-links"><div><div className="proof-icon"><LinkIcon size={16} /></div><div><strong>{student.name.split(' ')[0].toLowerCase()}builds.dev</strong><span>Personal portfolio</span></div><ChevronRight size={15} /></div><div><div className="proof-icon"><FileText size={16} /></div><div><strong>{student.skills[0]} notes</strong><span>Shared resource</span></div><ChevronRight size={15} /></div></div></Card></div><div className="profile-side"><Card className="availability-card"><div className="card-heading"><span className="card-eyebrow">Availability</span>{own && <button className="profile-edit-link" onClick={() => go('/sessions?tab=availability')}>Edit</button>}</div><h3>{own && ownAvailability ? (ownAvailability.days.length ? `Available ${ownAvailability.summary}` : 'No weekly slots selected') : `Usually free ${student.availability}`}</h3><div className="availability-row">{(own && ownAvailability && ownAvailability.days.length ? ownAvailability.days : ['Tue', 'Thu', 'Sat']).map((day, idx, arr) => <span key={day} className="availability-day-group"><span>{day}</span>{idx < arr.length - 1 && <i />}</span>)}</div><small>Times shown in your campus timezone</small></Card><StudentTrustSafetyCard /><Card className="reliability-card"><div className="reliability-icon"><ShieldCheck size={18} /></div><div><span className="card-eyebrow">Reliability</span><strong>Excellent</strong><p>100% of sessions completed on time</p></div></Card><Button variant="soft" onClick={() => go('/sessions')} >View all sessions <ArrowRight size={15} /></Button></div></div>{own && <WorldProfileEditor />}</>;
}

function Messages() {
  const [selected, setSelected] = useState(0);
  return <><PageTitle eyebrow="Keep the loop going" title="Messages" description="Conversations open up after a session request or booking." action={<Button><Plus size={15} /> New message</Button>} /><div className="messages-shell"><div className="conversation-list"><div className="conversation-search"><Search size={15} /><input placeholder="Search messages" /></div>{[['MS', 'Maya Shah', 'Can’t wait for tomorrow!', '8m', true], ['IR', 'Ishaan Rao', 'Here’s the notebook I mentioned.', '2h', false], ['ZK', 'Zoya Khan', 'That makes so much sense.', 'Yesterday', false]].map(([initials, name, preview, time, unread], index) => <button className={`conversation ${selected === index ? 'active' : ''}`} key={name as string} onClick={() => setSelected(index)}><Avatar initials={initials as string} tone={index === 0 ? 'pink' : index === 1 ? 'cola' : 'cream'} /><div><strong>{name as string}</strong><span>{preview as string}</span></div><small>{time as string}</small>{unread && <i />}</button>)}</div><div className="chat-window"><div className="chat-window-head"><div><Avatar initials={selected === 0 ? 'MS' : selected === 1 ? 'IR' : 'ZK'} tone="pink" /><div><strong>{selected === 0 ? 'Maya Shah' : selected === 1 ? 'Ishaan Rao' : 'Zoya Khan'}</strong><span><span className="online-dot" /> Online now</span></div></div><button><MoreHorizontal size={18} /></button></div><div className="chat-thread"><div className="chat-date">Today</div><div className="thread-message received"><p>Hey Jordan, thanks for reaching out. I had a look at your note.</p><span>4:18 PM</span></div><div className="thread-message received"><p>We can definitely cover auto layout in tomorrow’s session. Bring the screen you’re working on.</p><span>4:19 PM</span></div><div className="thread-message sent"><p>That’s perfect. I’m bringing the mobile flow and a few questions about components.</p><span>4:22 PM · Seen</span></div><div className="thread-message received"><p>Can’t wait for tomorrow!</p><span>4:25 PM</span></div></div><div className="chat-compose"><button><Plus size={17} /></button><input placeholder="Write a message..." /><button className="send-button"><Send size={16} /></button></div></div></div></>;
}

function Leaderboard() {
  const [sortBy, setSortBy] = useState<'points' | 'sessions' | 'answers'>('points');
  const sortedLeaderboard = [...leaderboard].sort((a, b) => b[sortBy] - a[sortBy]);
  return <><PageTitle eyebrow="Recognition, not competition" title="Campus leaderboard" description="A weekly snapshot of the people making learning more generous." action={<AppSelect aria-label="Sort leaderboard table" value={sortBy} onChange={event => setSortBy(event.target.value as typeof sortBy)}><option value="points">Sort: Points</option><option value="sessions">Sort: Sessions</option><option value="answers">Sort: Answers</option></AppSelect>} /><div className="leaderboard-hero"><div><Kicker>Week of 16 September</Kicker><h2>Good energy<br /><em>travels fast.</em></h2><p>Every answer, session, and shared resource counts toward your campus impact.</p></div><div className="podium">{leaderboard.slice(0, 3).map((person, index) => <div className={`podium-person podium-${index + 1}`} key={person.rank}><div className="podium-avatar-wrap"><Avatar initials={person.initials} tone={index === 0 ? 'cream' : index === 1 ? 'pink' : 'cola'} size="lg" /><span>{person.rank}</span></div><strong>{person.name}</strong><span>{person.points} points</span></div>)}</div></div><Card className="leaderboard-table"><div className="leader-table-head"><span>Rank</span><span>Student</span><span>Teaching hours</span><span>Helpful answers</span><span>Sessions</span><span>Points</span></div>{sortedLeaderboard.map((person) => <div className="leader-table-row" key={person.rank}><strong className="table-rank">{person.rank}</strong><div className="table-student"><Avatar initials={person.initials} tone={person.rank === 1 ? 'cream' : 'pink'} size="sm" /><strong>{person.name}</strong>{person.rank === 2 && <Badge tone="pink">You</Badge>}</div><span>{person.hours} hrs</span><span>{person.answers}</span><span>{person.sessions}</span><strong>{person.points}</strong></div>)}<div className="your-rank"><span>Your current rank</span><strong>#12</strong><span>Keep going · 8 more points to #11</span><ProgressBar value={42} tone="pink" /></div></Card></>;
}

function NotificationsPage() {
  return <><PageTitle eyebrow="Stay in the loop" title="Notifications" description="The little nudges that keep a good learning week moving." action={<Button variant="ghost">Mark all as read</Button>} /><div className="notification-list">{notifications.map((notification) => <Card className={`notification-row ${notification.unread ? 'unread' : ''}`} key={notification.id}><div className="notification-icon"><NotificationIcon name={notification.icon} /></div><div><strong>{notification.title}</strong><p>{notification.body}</p></div><span>{notification.time}</span>{notification.unread && <i />}</Card>)}</div></>;
}
function NotificationIcon({ name }: { name: string }) { const icons: Record<string, React.ReactNode> = { CalendarCheck: <CalendarCheck size={17} />, Sparkles: <Sparkles size={17} />, MessageCircle: <MessageCircle size={17} />, Coins: <Coins size={17} /> }; return icons[name] || <Bell size={17} />; }

function SettingsPage() {
  const { session } = useAuth();
  const initialTabParam = new URLSearchParams(window.location.search).get('tab');
  const [activeTab, setActiveTab] = useState<'account' | 'privacy' | 'notifications' | 'connected' | 'blocked'>(
    initialTabParam === 'connected' ? 'connected' : 'account'
  );
  const [saved, setSaved] = useState(false);
  const [gcal, setGcal] = useState<GoogleCalendarState>(() => loadGoogleCalendarState());
  const oauthConfigured = isGoogleOAuthConfigured();

  const updateGcal = (next: GoogleCalendarState) => {
    saveGoogleCalendarState(next);
    setGcal(next);
  };

  const handleConnectGoogle = () => {
    if (!oauthConfigured) {
      updateGcal({
        status: 'not_configured',
        grantedScopes: [],
        lastError:
          'Google OAuth Client ID (VITE_GOOGLE_CLIENT_ID) and a backend token-exchange endpoint are required for real Google Calendar & Meet sync.',
        updatedAt: new Date().toISOString(),
      });
      return;
    }
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string;
    const redirectUri = `${window.location.origin}/settings?tab=connected`;
    const scopeParam = encodeURIComponent(GOOGLE_REQUIRED_SCOPES.map((s) => s.scope).join(' '));
    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(clientId)}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=${scopeParam}&access_type=offline&prompt=consent`;
    window.location.assign(authUrl);
  };

  return (
    <>
      <PageTitle eyebrow="Make it work for you" title="Settings" description="Your campus experience, at your pace." />
      <div className="settings-layout">
        <div className="settings-nav">
          <button className={activeTab === 'account' ? 'active' : ''} onClick={() => setActiveTab('account')}><UserRound size={16} /> Account</button>
          <button className={activeTab === 'privacy' ? 'active' : ''} onClick={() => setActiveTab('privacy')}><ShieldCheck size={16} /> Privacy & safety</button>
          <button className={activeTab === 'notifications' ? 'active' : ''} onClick={() => setActiveTab('notifications')}><Bell size={16} /> Notifications</button>
          <button className={activeTab === 'connected' ? 'active' : ''} onClick={() => setActiveTab('connected')}><Calendar size={16} /> Connected tools</button>
          <button className={activeTab === 'blocked' ? 'active' : ''} onClick={() => setActiveTab('blocked')}><Lock size={16} /> Blocked users</button>
        </div>
        <div className="settings-content">
          {activeTab === 'connected' ? (
            <>
              <Card className="settings-card">
                <div className="settings-card-head">
                  <div>
                    <span className="card-eyebrow">Google Calendar & Meet</span>
                    <h3>Calendar sync & Meet links</h3>
                  </div>
                  <Badge
                    tone={
                      gcal.status === 'connected'
                        ? 'cream'
                        : gcal.status === 'expired' || gcal.status === 'permission_denied'
                          ? 'pink'
                          : 'cola'
                    }
                  >
                    {gcal.status === 'connected'
                      ? 'Connected'
                      : gcal.status === 'not_configured'
                        ? 'OAuth not configured'
                        : gcal.status === 'expired'
                          ? 'Token expired'
                          : gcal.status === 'permission_denied'
                            ? 'Permission error'
                            : 'Disconnected'}
                  </Badge>
                </div>

                {gcal.lastError && (
                  <div className="gcal-alert" role="alert">
                    <CircleAlert size={16} />
                    <div>
                      <strong>
                        {gcal.status === 'expired'
                          ? 'Your Google session expired'
                          : gcal.status === 'permission_denied'
                            ? 'Calendar permissions were declined'
                            : 'Google Calendar sync unavailable'}
                      </strong>
                      <p>{gcal.lastError}</p>
                    </div>
                  </div>
                )}

                <div className="gcal-scopes">
                  <span className="card-eyebrow">Permissions requested</span>
                  {GOOGLE_REQUIRED_SCOPES.map((item) => (
                    <div key={item.scope} className="gcal-scope-row">
                      <ShieldCheck size={15} />
                      <div>
                        <strong>{item.label}</strong>
                        <p>{item.description}</p>
                      </div>
                      <Badge tone={gcal.grantedScopes.includes(item.scope) ? 'cream' : 'white'}>
                        {gcal.grantedScopes.includes(item.scope) ? 'Granted' : 'Required'}
                      </Badge>
                    </div>
                  ))}
                </div>

                <div className="gcal-actions-bar">
                  <div className="gcal-status-note">
                    {oauthConfigured
                      ? 'Google OAuth Client ID detected. Connect to authorize calendar access.'
                      : 'Frontend-only preview: add VITE_GOOGLE_CLIENT_ID and a backend OAuth token-exchange endpoint to enable real Google Calendar & Meet creation.'}
                  </div>
                  <div className="gcal-btn-group">
                    {gcal.status === 'connected' ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          updateGcal({
                            status: oauthConfigured ? 'disconnected' : 'not_configured',
                            grantedScopes: [],
                            updatedAt: new Date().toISOString(),
                          })
                        }
                      >
                        Disconnect
                      </Button>
                    ) : (
                      <Button size="sm" onClick={handleConnectGoogle}>
                        <Calendar size={14} /> {oauthConfigured ? 'Connect Google Calendar' : 'Check OAuth setup'}
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            </>
          ) : (
            <>
              <Card className="settings-card">
                <div className="settings-card-head">
                  <div>
                    <span className="card-eyebrow">Account details</span>
                    <h3>How campus sees you</h3>
                  </div>
                  <Badge tone="pink">Saved privately</Badge>
                </div>
                <div className="settings-fields">
                  <label className="field-label">Display name<input className="field" defaultValue={session?.user.user_metadata.full_name || session?.user.user_metadata.name || ''} /></label>
                  <label className="field-label">College email<input className="field" defaultValue={session?.user.email || ''} disabled /></label>
                  <label className="field-label">Course & year<AppSelect className="field"><option>Computer Science · 3rd year</option><option>Computer Science · 4th year</option></AppSelect></label>
                  <label className="field-label">Learning mode<AppSelect className="field"><option>Online or public campus spaces</option><option>Online only</option><option>Campus only</option></AppSelect></label>
                </div>
                <div className="settings-save">
                  <span>{saved && <><Check size={14} /> Changes saved</>}</span>
                  <Button onClick={() => { setSaved(true); playSound('success'); }}>Save changes</Button>
                </div>
              </Card>
              <DomainAllowlistCard email={session?.user.email || ''} />
              <LanguagePreferenceCard />
              <Card className="settings-card danger-card">
                <div>
                  <span className="card-eyebrow">Account actions</span>
                  <h3>Keep your data yours</h3>
                  <p>Download your activity or request deletion of your demo account.</p>
                </div>
                <div>
                  <Button variant="outline">Download data</Button>
                  <Button variant="ghost">Request deletion</Button>
                </div>
              </Card>
            </>
          )}
        </div>
      </div>
    </>
  );
}

function Admin() {
  return <AdminDashboard onExit={() => go('/dashboard')} />;
}

function WorkspaceApp() {
  const path = usePath();
  const [, setDataVersion] = useState(0);
  const [request, setRequest] = useState<Student | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [recaps, setRecaps] = useState<SessionRecap[]>(() => loadRecaps());
  const { favorites, isFavorite, toggleFavorite, restoreFavorite } = useFavorites();

  useEffect(() => {
    return subscribeToDataChanges(() => {
      setDataVersion((version) => version + 1);
    });
  }, []);

  useEffect(() => {
    return subscribeToRecaps(() => {
      setRecaps(loadRecaps());
    });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = (message: string, undo?: { label?: string; action: () => void }) => {
    setToast({
      message,
      undoLabel: undo?.label,
      onUndo: undo?.action,
    });
  };

  const handleToggleFavorite = (student: Student) => {
    const result = toggleFavorite(student.id);
    if (result.added) {
      showToast(`Saved ${student.name} to your favourite tutors.`);
    } else {
      showToast(`Removed ${student.name} from favourites.`, {
        label: 'Undo',
        action: () => {
          restoreFavorite(student.id, result.previousIndex);
          showToast(`Restored ${student.name} to your favourite tutors.`);
        },
      });
    }
  };

  const auth = useAuth();
  const account = auth.session ? workspaceAccount(auth.session.user) : getDemoAccount();
  const accountSessions = listSessionsForAccount(account);
  const pendingCount = accountSessions.filter((session) => session.status === 'Pending').length;
  const pointsBalance = getPointsBalance();
  const contracts = listStudyBuddyContracts();
  const bounties = listBounties();

  const handleClaimBounty = (bountyId: string) => {
    const result = claimBounty(bountyId, account.name);
    if (!result.ok) {
      playSound('error');
      showToast(result.error);
      return;
    }
    showToast(`Claimed "${result.bounty.title}"! Mark it solved to collect +${result.bounty.rewardPoints} pts.`);
  };

  const handleSolveBounty = (bountyId: string) => {
    const result = solveBounty(bountyId);
    if (!result.ok) {
      playSound('error');
      showToast(result.error);
      return;
    }
    playSound('xp');
    showToast(`Bounty solved! +${result.bounty.rewardPoints} pts awarded (balance: ${result.newBalance} pts).`);
  };

  const handleCreateBounty = (input: CreateBountyInput): { ok: true } | { ok: false; error: string } => {
    const result = createBounty(input, account.name);
    if (!result.ok) return result;
    playSound('success');
    showToast(`Bounty posted! -${result.bounty.rewardPoints} pts reserved (balance: ${result.newBalance} pts).`);
    return { ok: true };
  };

  const handleLogBuddySession = (contractId: string) => {
    const result = logStudyBuddySession(contractId, 50);
    if (!result.ok) {
      playSound('error');
      showToast(result.error);
      return;
    }
    playSound(result.unlockedNow ? 'levelUp' : result.bonusAwarded > 0 ? 'xp' : 'achievement');
    if (result.unlockedNow) {
      showToast(`Streak unlocked with ${result.contract.partnerName}! +${result.bonusAwarded} bonus pts added to wallet.`);
    } else if (result.bonusAwarded > 0) {
      showToast(`Session logged with ${result.contract.partnerName} · +${result.bonusAwarded} streak bonus pts credited!`);
    } else {
      const left = Math.max(0, result.contract.targetSessions - result.contract.completedSessions);
      showToast(`Session logged with ${result.contract.partnerName} (${result.contract.completedSessions}/${result.contract.targetSessions} · ${left} left for +10% bonus).`);
    }
  };

  const handleStartContract = (student: Student) => {
    const result = startStudyBuddyContract(student);
    if (!result.ok) {
      playSound('error');
      showToast(result.error);
      return;
    }
    if (result.alreadyExists) {
      showToast(
        result.contract.streakActive
          ? `${student.name} already has an active +10% streak (${result.contract.completedSessions} swaps).`
          : `Contract with ${student.name} is already active (${result.contract.completedSessions}/${result.contract.targetSessions}).`
      );
    } else {
      playSound('success');
      showToast(`Started Study Buddy Contract with ${student.name}! Log 3 swaps to unlock +10% bonus.`);
    }
  };

  const handleSimulateEarn = () => {
    const next = adjustPointsBalance(25);
    playSound('xp');
    showToast(`+25 pts credited! Balance is now ${next} pts.`);
  };

  const [requestState, setRequestState] = useState<{ student: Student; prefill?: BookingPrefill } | null>(null);
  const openRequest = (student: Student, prefill?: BookingPrefill) => setRequestState({ student, prefill });
  const handleRebook = (session: SessionRecord) => {
    const tutorStudent = students.find((s) => s.id === session.tutorId || s.name === session.tutor);
    if (!tutorStudent) {
      showToast('Could not locate that tutor profile to rebook.');
      return;
    }
    openRequest(tutorStudent, {
      skill: session.skill,
      duration: session.durationMinutes,
      topic: session.topic,
      goal: session.learningGoal,
      isRebook: true,
    });
  };

  const isPublic = ['/', '/explore', '/how-it-works', '/login', '/signup'].includes(path);
  if (path === '/') return <Landing />;
  if (path === '/explore' && !auth.verified && !auth.demo) {
    return (
      <PublicLayout><Explore
        account={account}
        isFavorite={isFavorite}
        onToggleFavorite={handleToggleFavorite}
        toast={toast}
        onDismissToast={() => setToast(null)}
      /></PublicLayout>
    );
  }
  if (path === '/how-it-works') return <HowItWorks />;


  if (path === '/admin') return <Admin />;
  const content =
    path === '/explore' ? (
      <Explore account={account} isFavorite={isFavorite} onToggleFavorite={handleToggleFavorite}
        toast={null} onDismissToast={() => setToast(null)} />
    ) : path === '/dashboard' ? (
      <Dashboard
        account={account}
        sessions={accountSessions}
        pointsBalance={pointsBalance}
        contracts={contracts}
        bounties={bounties}
        favoriteIds={favorites}
        isFavorite={isFavorite}
        onToggleFavorite={handleToggleFavorite}
        onLogBuddySession={handleLogBuddySession}
        onStartContract={handleStartContract}
        onRequest={openRequest}
      />
    )
    : path === '/matches' ? (
      <Matches
        account={account}
        sessions={accountSessions}
        contracts={contracts}
        isFavorite={isFavorite}
        onToggleFavorite={handleToggleFavorite}
        onStartContract={handleStartContract}
        onRequest={openRequest}
      />
    )
    : path === '/favorites' ? (
      <FavoritesPage
        favoriteIds={favorites}
        contracts={contracts}
        onToggleFavorite={handleToggleFavorite}
        onRequest={openRequest}
      />
    )
    : path === '/sessions' ? <SessionsPage account={account} sessions={accountSessions} recaps={recaps} onRebook={handleRebook} />
    : path.startsWith('/sessions/') && path.endsWith('/quiz') ? (
      <QuizPage
        sessionId={path.split('/')[2]}
        account={account}
        onNotify={(msg) => showToast(msg)}
      />
    )
    : path.startsWith('/sessions/') && path.endsWith('/room') ? (
      <MeetingRoom
        sessionId={path.split('/')[2]}
        account={account}
        onNotify={(msg) => showToast(msg)}
      />
    )
    : path.startsWith('/sessions/') ? <SessionDetails sessionId={path.split('/')[2]} account={account} onRebook={handleRebook} />
    : path === '/recaps' ? <RecapsPage recaps={recaps} />
    : path.startsWith('/recaps/') ? (
      <RecapDetailPage
        recapId={path.split('/')[2]}
        onNotify={(msg) => showToast(msg)}
      />
    )
    : path === '/doubts' ? (
      <Doubts
        bounties={bounties}
        pointsBalance={pointsBalance}
        onClaimBounty={handleClaimBounty}
        onSolveBounty={handleSolveBounty}
        onCreateBounty={handleCreateBounty}
      />
    )
    : path === '/pods' ? <Pods />
    : path.startsWith('/pods/') ? <PodDetails />
    : path === '/communities' ? <Communities />
    : path.startsWith('/communities/') ? <CommunityDetails />
    : path === '/wallet' ? (
      <Wallet
        pointsBalance={pointsBalance}
        contracts={contracts}
        onSimulateEarn={handleSimulateEarn}
        onAddPoints={(amount, label) => {
          const next = adjustPointsBalance(amount);
          playSound(amount > 0 ? 'xp' : 'success');
          showToast(`${label} · Balance is now ${next} pts.`);
        }}
      />
    )
    : path === '/messages' ? <Messages />
    : path === '/leaderboard' ? <Leaderboard />
    : path === '/notifications' ? <NotificationsPage />
    : path === '/settings' ? <SettingsPage />
    : /^\/profile\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(path) ? (
      <PublicWorldProfile id={path.split('/')[2]} onBack={() => go('/profile')} />
    )
    : path.startsWith('/profile/') ? (
      <Profile
        id={path.split('/')[2]}
        account={account}
        pointsBalance={pointsBalance}
        contracts={contracts}
        isFavorite={isFavorite}
        onToggleFavorite={handleToggleFavorite}
        onRequest={openRequest}
      />
    )
    : path === '/profile' ? (
      <Profile
        account={account}
        pointsBalance={pointsBalance}
        contracts={contracts}
        isFavorite={isFavorite}
        onToggleFavorite={handleToggleFavorite}
        onRequest={openRequest}
      />
    )
    : (
      <Dashboard
        account={account}
        sessions={accountSessions}
        pointsBalance={pointsBalance}
        contracts={contracts}
        bounties={bounties}
        favoriteIds={favorites}
        isFavorite={isFavorite}
        onToggleFavorite={handleToggleFavorite}
        onLogBuddySession={handleLogBuddySession}
        onStartContract={handleStartContract}
        onRequest={openRequest}
      />
    );
  return (
    <AppLayout
      path={path}
      account={account}
      pendingCount={pendingCount}
      favoritesCount={favorites.length}
      recapsCount={recaps.length}
      title={worldLabels[path] || navGroups.flatMap((group) => group.items).find((item) => path === item.path || path.startsWith(item.path + '/'))?.label || (isPublic ? undefined : 'Workspace')}
    >
      {content}
      {requestState && (
        <RequestModal
          student={requestState.student}
          account={account}
          prefill={requestState.prefill}
          onClose={() => setRequestState(null)}
        />
      )}
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </AppLayout>
  );
}

function App() {
  const path = usePath();
  const auth = useAuth();
  const { action, mode } = getRouteAccess(path, {
    ready: auth.ready, verified: auth.verified, recovery: auth.recovery, demo: auth.demo,
    role: auth.session?.user.app_metadata.role
  });
  useEffect(() => {
    if (action === 'reset') {
      go('/reset-password');
    } else if (action === 'login') {
      sessionStorage.setItem('xchange-auth-next', path + window.location.search);
      go('/login');
    }
  }, [action, path]);
  if (action === 'loading' || action === 'reset') return <div className="auth-loading" role="status">Checking your session…</div>;
  if (action === 'login') return <div className="auth-loading" role="status">Opening login…</div>;
  if (mode) return <AuthPage key={mode} mode={mode} navigate={go} />;
  if (action === 'denied') {
    return <div className="auth-loading"><p>Administrator access is required.</p><Button onClick={() => go('/dashboard')}>Back to dashboard</Button></div>;
  }
  return <WorkspaceApp />;
}

export default App;
