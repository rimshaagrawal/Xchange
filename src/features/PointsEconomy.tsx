import { useState } from 'react';
import {
  AlertTriangle,
  Award,
  Check,
  Clock3,
  Coins,
  CreditCard,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { Badge, Button, Card, ProgressBar } from '@/components';
import { playSound } from '@/audio/soundManager';

const TIER_RULES = [
  { name: 'Rising tutor', minRating: '4.0+', minRate: 15, maxRate: 30, bonus: '+5 pts / 5★ session' },
  { name: 'Gold tutor', minRating: '4.6+', minRate: 25, maxRate: 45, bonus: '+10 pts / 5★ session' },
  { name: 'Top tutor', minRating: '4.8+', minRate: 35, maxRate: 60, bonus: '+15 pts / 5★ session' },
] as const;

const PURCHASE_PACKS = [
  { id: 'starter', points: 50, price: '$4', label: 'Quick top-up' },
  { id: 'semester', points: 120, price: '$9', label: 'Most popular' },
  { id: 'pro', points: 250, price: '$16', label: 'Exam pack' },
] as const;

const PRICING_STORAGE_KEY = 'xchange-tutor-pricing';
const DAILY_LIMIT = 120;

export function PointsEconomyPanel({
  pointsBalance,
  onAddPoints,
}: {
  pointsBalance: number;
  onAddPoints: (amount: number, label: string) => void;
}) {
  const [tierName, setTierName] = useState<string>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PRICING_STORAGE_KEY) || '{}');
      return saved.tier || 'Gold tutor';
    } catch {
      return 'Gold tutor';
    }
  });
  const activeTier = TIER_RULES.find((t) => t.name === tierName) || TIER_RULES[1];

  const [hourlyRate, setHourlyRate] = useState<number>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PRICING_STORAGE_KEY) || '{}');
      return typeof saved.rate === 'number' ? saved.rate : 35;
    } catch {
      return 35;
    }
  });
  const [rateSaved, setRateSaved] = useState(false);

  const [earnedToday] = useState(55);
  const [purchaseDone, setPurchaseDone] = useState<string | null>(null);
  const [cashoutAmount, setCashoutAmount] = useState(200);
  const [cashoutDestination, setCashoutDestination] = useState('');
  const [cashoutSubmitted, setCashoutSubmitted] = useState(false);

  const savePricing = (nextTier: string, nextRate: number) => {
    setTierName(nextTier);
    setHourlyRate(nextRate);
    setRateSaved(true);
    try {
      localStorage.setItem(PRICING_STORAGE_KEY, JSON.stringify({ tier: nextTier, rate: nextRate }));
      playSound('success');
    } catch {
      // ignore
    }
  };

  const handleTierSwitch = (nextTierName: string) => {
    const tier = TIER_RULES.find((t) => t.name === nextTierName) || TIER_RULES[1];
    const clamped = Math.min(tier.maxRate, Math.max(tier.minRate, hourlyRate));
    savePricing(tier.name, clamped);
  };

  const handlePurchase = (packId: string, pts: number, price: string) => {
    onAddPoints(pts, `Demo purchase (${price})`);
    setPurchaseDone(`Added ${pts} demo points (${price}).`);
    setTimeout(() => setPurchaseDone(null), 3500);
  };

  const handleCashout = (e: React.FormEvent) => {
    e.preventDefault();
    if (cashoutAmount < 200 || cashoutAmount > pointsBalance || !cashoutDestination.trim()) return;
    onAddPoints(-cashoutAmount, `Cash-out request to ${cashoutDestination.trim()}`);
    setCashoutSubmitted(true);
    setCashoutDestination('');
  };

  return (
    <div className="economy-suite">
      <div className="economy-grid-2">
        <Card className="feature-subcard">
          <div className="card-heading">
            <div>
              <span className="card-eyebrow">Tutor pricing</span>
              <h3>Hourly rate & tutor tier</h3>
            </div>
            <Badge tone="cream">{activeTier.name}</Badge>
          </div>
          <p className="muted-copy">Set your hourly rate within your tier band. Higher tiers unlock higher caps and teaching bonuses.</p>
          <div className="tier-selector">
            {TIER_RULES.map((tier) => (
              <button
                key={tier.name}
                type="button"
                className={`tier-pill ${tier.name === activeTier.name ? 'active' : ''}`}
                onClick={() => handleTierSwitch(tier.name)}
              >
                <strong>{tier.name}</strong>
                <span>{tier.minRate}–{tier.maxRate} pts/hr</span>
              </button>
            ))}
          </div>
          <div className="rate-control">
            <div className="rate-control-head">
              <span>Your hourly rate</span>
              <strong>{hourlyRate} pts/hr</strong>
            </div>
            <input
              type="range"
              min={activeTier.minRate}
              max={activeTier.maxRate}
              step={5}
              value={hourlyRate}
              onChange={(e) => savePricing(activeTier.name, Number(e.target.value))}
            />
            <div className="rate-scale">
              <span>{activeTier.minRate} pts</span>
              <span>{activeTier.maxRate} pts max</span>
            </div>
          </div>
          {rateSaved && <small className="saved-inline"><Check size={12} /> Rate saved locally</small>}
        </Card>

        <Card className="feature-subcard">
          <div className="card-heading">
            <div>
              <span className="card-eyebrow">Fairness guardrails</span>
              <h3>Daily cap, expiry & bonuses</h3>
            </div>
            <Award size={18} />
          </div>
          <div className="limit-block">
            <div className="limit-head">
              <span>Daily earning limit</span>
              <strong>{earnedToday} / {DAILY_LIMIT} pts</strong>
            </div>
            <ProgressBar value={Math.round((earnedToday / DAILY_LIMIT) * 100)} tone="cola" />
            <small className="muted-copy">Resets in 6h 25m · Prevents burnout & point farming.</small>
          </div>
          <div className="economy-mini-row">
            <Clock3 size={15} />
            <div>
              <strong>Points decay & expiry</strong>
              <span>40 pts expire in 18 days unless you complete 1 swap this month.</span>
            </div>
          </div>
          <div className="economy-mini-row">
            <Sparkles size={15} />
            <div>
              <strong>Highly rated teaching bonus</strong>
              <span>{activeTier.bonus} automatically awarded for 4.8★+ ratings.</span>
            </div>
          </div>
          <div className="economy-mini-row safe">
            <ShieldCheck size={15} />
            <div>
              <strong>Collusion check: All clear</strong>
              <span>No suspicious circular transfers or rapid micro-sessions detected on your account.</span>
            </div>
          </div>
        </Card>
      </div>

      <div className="economy-grid-2">
        <Card className="feature-subcard">
          <div className="card-heading">
            <div>
              <span className="card-eyebrow">Top up (optional)</span>
              <h3>Purchase demo points</h3>
            </div>
            <ShoppingBag size={18} />
          </div>
          <p className="muted-copy">Simulated campus store packs for testing balances (no real payment charged).</p>
          <div className="purchase-packs">
            {PURCHASE_PACKS.map((pack) => (
              <div className="pack-card" key={pack.id}>
                <span className="pack-label">{pack.label}</span>
                <strong>{pack.points} <small>pts</small></strong>
                <span className="pack-price">{pack.price}</span>
                <Button size="sm" variant="outline" onClick={() => handlePurchase(pack.id, pack.points, pack.price)}>
                  <CreditCard size={13} /> Buy pack
                </Button>
              </div>
            ))}
          </div>
          {purchaseDone && <small className="saved-inline"><Check size={12} /> {purchaseDone}</small>}
        </Card>

        <Card className="feature-subcard">
          <div className="card-heading">
            <div>
              <span className="card-eyebrow">Tutor payout (demo)</span>
              <h3>Cash out earned points</h3>
            </div>
            <Wallet size={18} />
          </div>
          <p className="muted-copy">Minimum payout threshold: <strong>200 pts</strong> ($0.05/pt demo conversion). Current balance: <strong>{pointsBalance} pts</strong>.</p>
          {cashoutSubmitted ? (
            <div className="cashout-success">
              <Check size={16} />
              <div>
                <strong>Payout request submitted</strong>
                <span>Pending manual campus finance review (demo mode).</span>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setCashoutSubmitted(false)}>New request</Button>
            </div>
          ) : (
            <form className="cashout-form" onSubmit={handleCashout}>
              <div className="cashout-fields">
                <label className="field-label">
                  Points to cash out
                  <input
                    type="number"
                    min={200}
                    max={Math.max(200, pointsBalance)}
                    step={10}
                    className="field"
                    value={cashoutAmount}
                    onChange={(e) => setCashoutAmount(Number(e.target.value))}
                  />
                </label>
                <label className="field-label">
                  UPI / Bank handle (demo)
                  <input
                    className="field"
                    placeholder="name@bank"
                    value={cashoutDestination}
                    onChange={(e) => setCashoutDestination(e.target.value)}
                    required
                  />
                </label>
              </div>
              <div className="cashout-footer">
                <span className="est-payout"><Coins size={13} /> Est. ${(cashoutAmount * 0.05).toFixed(2)}</span>
                <Button type="submit" size="sm" disabled={pointsBalance < 200 || cashoutAmount < 200 || cashoutAmount > pointsBalance}>
                  Request cash-out
                </Button>
              </div>
              {pointsBalance < 200 && (
                <small className="otp-error"><AlertTriangle size={12} /> Need at least 200 pts to cash out.</small>
              )}
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}
