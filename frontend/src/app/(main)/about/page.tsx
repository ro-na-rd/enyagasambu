'use client';
import AppImage from '@/components/AppImage';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Target, Eye, Diamond, CheckCircle, X, Coins, Star } from '@/lib/icons';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import { roleMap } from '@/lib/translations';
import { useSiteContent } from '@/lib/useSiteContent';
import { initialsOf } from '@/lib/initials';
import api from '@/lib/api';

const navy = '#0f1e42';
const org  = '#E85D04';

interface Member {
  name: string;
  role: string;
  initials: string;
  color: string;
  photo?: string;
  photoPosition?: string;
  photoZoom?: number;
}

const LEADERSHIP: Member[] = [
  { name: 'Sinonza Polemon',    role: 'Chief Executive Officer',   initials: 'SP', color: navy,       photo: '/assets/members/co-founder-ceo.jpeg' },
  { name: 'Musinguzi Ronard',   role: 'Chief Technology Officer',  initials: 'MR', color: '#1a6b3a',  photo: '/assets/members/co-founder-cto.png' },
  { name: 'Manishimwe Blaise',  role: 'Chief Operations Officer',  initials: 'MB', color: '#7c3a8a',  photo: '/assets/members/co-founder-coo.jpg' },
  { name: 'Kobusinge Florence', role: 'Chief Marketing Officer',   initials: 'KF', color: '#c04a00',  photo: '/profiles/florence.jpg' },
  { name: 'Tuyishime Eric',     role: 'Chief Financial Officer',   initials: 'TE', color: '#0a6494',  photo: '/profiles/eric.jpg' },
];

const BOARD: Member[] = [
  { name: 'Board Member 1', role: 'Chairman of the Board',     initials: 'B1', color: '#374151', photo: '/assets/members/Chairman of the board.jpeg' },
  { name: 'Board Member 2', role: 'Non-Executive Director',    initials: 'B2', color: '#374151', photo: '/assets/members/Non-Executive Director.jpeg' },
  { name: 'Board Member 3', role: 'Independent Director',      initials: 'B3', color: '#374151', photo: '/assets/members/Independent Director1.jpeg' },
  { name: 'Board Member 4', role: 'Board Secretary',           initials: 'B4', color: '#374151', photo: '/assets/members/Board Secretary.jpeg' },
];

interface RegisteredPerson {
  name: string;
  role: string;
  initials: string;
  color: string;
  status: string;
}

const BROKERS: RegisteredPerson[] = [
  { name: 'Mukamana Aline',    role: 'Certified Broker',     initials: 'MA', color: '#1a6b3a', status: 'Verified' },
  { name: 'Habimana Jean',     role: 'Property Broker',      initials: 'HJ', color: '#0a6494', status: 'Verified' },
  { name: 'Uwase Divine',      role: 'Vehicle Broker',       initials: 'UD', color: '#7c3a8a', status: 'Pending' },
  { name: 'Nsengimana Eric',   role: 'General Broker',       initials: 'NE', color: '#c04a00', status: 'Verified' },
  { name: 'Ingabire Sandrine', role: 'Trade Broker',         initials: 'IS', color: '#0f1e42', status: 'Pending' },
];

const AMBASSADORS: RegisteredPerson[] = [
  { name: 'Niyonzima Patrick', role: 'Regional Ambassador', initials: 'NP', color: '#1a6b3a', status: 'Verified' },
  { name: 'Umutesi Grace',     role: 'Community Ambassador', initials: 'UG', color: '#7c3a8a', status: 'Verified' },
  { name: 'Kwizera Samuel',    role: 'Regional Ambassador', initials: 'KS', color: '#0a6494', status: 'Verified' },
  { name: 'Mukandayisenga Jo', role: 'Community Ambassador', initials: 'MJ', color: '#c04a00', status: 'Pending' },
  { name: 'Bizimana Claude',   role: 'Regional Ambassador', initials: 'BC', color: '#0f1e42', status: 'Pending' },
];

const SUPPLIERS: RegisteredPerson[] = [
  { name: 'Gasana Enterprises', role: 'Verified Supplier', initials: 'GE', color: '#0a6494', status: 'Verified' },
  { name: 'Nyiransabimana Ltd', role: 'Product Supplier',   initials: 'NL', color: '#1a6b3a', status: 'Verified' },
  { name: 'Munyaneza Traders',  role: 'Service Supplier',   initials: 'MT', color: '#c04a00', status: 'Pending' },
  { name: 'Uwimana Farm Fresh', role: 'Farm Produce',       initials: 'UF', color: '#7c3a8a', status: 'Verified' },
  { name: 'Kagame Hardware',    role: 'Building Materials', initials: 'KH', color: '#0f1e42', status: 'Pending' },
];

function AvatarStack({ people, label, accent, count, countLabel, link, linkLabel }: {
  people: RegisteredPerson[];
  label: string;
  accent: string;
  count: number;
  countLabel: string;
  link: string;
  linkLabel: string;
}) {
  const shown = people.slice(0, 4);
  const extra = count - shown.length;

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 flex flex-col">
      <div className="flex items-center -space-x-3 mb-4">
        {shown.map((p, i) => (
          <span
            key={`${p.initials}-${i}`}
            className="w-12 h-12 rounded-full border-2 border-white flex items-center justify-center text-white font-bold text-xs shadow-sm"
            style={{ background: p.color, zIndex: shown.length - i }}
          >
            {p.initials}
          </span>
        ))}
        {extra > 0 && (
          <span
            className="w-12 h-12 rounded-full border-2 border-white flex items-center justify-center text-xs font-semibold shadow-sm"
            style={{ background: '#e5e7eb', color: '#374151' }}
          >
            +{extra}
          </span>
        )}
      </div>

      <p className="font-bold text-sm mb-0.5" style={{ color: '#111827' }}>{label}</p>
      <p className="text-xs mb-4" style={{ color: accent }}>{count} {countLabel}</p>

      <div className="mt-auto">
        <Link href={link} className="text-xs font-bold transition hover:opacity-80" style={{ color: accent }}>
          {linkLabel} →
        </Link>
      </div>
    </div>
  );
}

const ROLE_ABBREVIATIONS: Record<string, string> = {
  'Chief Executive Officer': 'CEO',
  'Chief Technology Officer': 'CTO',
  'Chief Operations Officer': 'COO',
  'Chief Marketing Officer': 'CMO',
  'Chief Financial Officer': 'CFO',
};

function abbreviateRole(role: string): string {
  return ROLE_ABBREVIATIONS[role] || role;
}

function Avatar({ member, variant }: { member: Member; variant?: 'leadership' | 'board' }) {
  const displayTitle = variant === 'leadership' ? abbreviateRole(member.role) : member.role;

  return (
    <div className="flex flex-col items-center text-center">
      <div
        className="rounded-full flex items-center justify-center text-white font-bold text-2xl mb-3 overflow-hidden"
        style={{
          width: 140, height: 140,
          background: member.photo ? 'transparent' : member.color,
          border: `3px solid ${member.color}`,
          boxShadow: '0 4px 16px rgba(0,0,0,0.12)',
        }}
      >
        {member.photo
          ? <AppImage src={member.photo} alt={member.name} className="w-full h-full object-cover"
              style={{
                objectPosition: member.photoPosition ?? 'center',
                transform: member.photoZoom && member.photoZoom > 0 ? `scale(${member.photoZoom})` : undefined,
                transformOrigin: member.photoPosition ?? 'center',
              }} />
          : member.initials
        }
      </div>
      <p className="text-sm font-semibold uppercase tracking-wider mb-0.5" style={{ color: '#0f1e42' }}>{displayTitle}</p>
      <p className="font-bold text-base mb-2" style={{ color: '#111827' }}>{member.name}</p>
      <div className="w-0.5 h-5 rounded" style={{ background: '#93c5fd' }} />
    </div>
  );
}

interface Plan { id: string; name: string; coins: number; listing_duration_days: number; max_active_listings: number; can_feature: boolean; }
interface Sub { plan: string; listing_duration_days: number; max_active_listings: number; can_feature: boolean; expires_at?: string; }

function SellerPlans() {
  const { user, refreshUser } = useAuth();
  const { T } = useLanguage();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [current, setCurrent] = useState<Sub | null>(null);
  const [subscribing, setSubscribing] = useState('');
  const [msg, setMsg] = useState<React.ReactNode>('');
  const [showCommission, setShowCommission] = useState(false);

  useEffect(() => {
    api.get('/subscriptions/plans').then(({ data }) => setPlans(data.plans)).catch(() => {});
    if (user) api.get('/subscriptions/me').then(({ data }) => setCurrent(data.subscription)).catch(() => {});
  }, [user]);

  const handleSubscribe = async (planId: string) => {
    setSubscribing(planId); setMsg('');
    try {
      const { data } = await api.post('/subscriptions/subscribe', { plan: planId });
      setMsg(<><CheckCircle size={16} className="inline" /> {data.message}</>);
      await refreshUser();
      const { data: sub } = await api.get('/subscriptions/me');
      setCurrent(sub.subscription);
    } catch (err: unknown) {
      const m = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setMsg(<><X size={16} className="inline" /> {m || 'Failed'}</>);
    } finally { setSubscribing(''); }
  };

  const planColors: Record<string, string> = {
    free: 'border-gray-200',
    standard: 'border-[#E85D04]',
    premium: 'border-yellow-400',
  };

  const RENT_TIERS = [
    { range: '0 to 100,000', rate: '10%' },
    { range: '100,000 to 300,000', rate: '7%' },
    { range: '300,000 to 600,000', rate: '6%' },
    { range: '600,000 to 1,000,000', rate: '5%' },
    { range: '1,000,000 to 5,000,000', rate: '4%' },
    { range: '5,000,000 and above', rate: '3%' },
  ];

  const SALES_TIERS = [
    { range: '0 to 300,000', rate: '5%' },
    { range: '300,000 to 1,000,000', rate: '4%' },
    { range: '1,000,000 to 3,000,000', rate: '3%' },
    { range: '3,000,000 to 5,000,000', rate: '3%' },
    { range: '5,000,000 to 10,000,000', rate: '2.5%' },
    { range: '10,000,000 and above', rate: '2%' },
  ];

  return (
    <div className="max-w-4xl mx-auto">
      <h2 className="text-2xl font-medium text-center mb-2" style={{ color: '#111827' }}>{T.sellerPlans}</h2>
      <p className="text-sm text-gray-500 text-center mb-8">Upgrade to list more items, keep them active longer, and get featured.</p>
      {user && <p className="text-sm text-[#E85D04] text-center mb-6">Your current balance: <Coins size={14} className="inline" /> {user.coins}</p>}

      {current && (
        <div className="bg-orange-50 border border-orange-200 rounded-xl p-4 mb-6 text-sm">
          <p className="font-semibold" style={{ color: navy }}>Current plan: <span className="capitalize">{current.plan}</span></p>
          {current.expires_at && <p className="text-orange-500 text-xs mt-0.5">Valid until {new Date(current.expires_at).toLocaleDateString()}</p>}
        </div>
      )}

      {msg && <div className="text-sm mb-5 px-4 py-3 bg-gray-50 rounded-lg">{msg}</div>}

      <div className="flex justify-center gap-4 mb-6">
        <button
          onClick={() => { }}
          className="px-6 py-3 text-sm font-semibold rounded-lg transition border-2 border-[#E85D04] text-[#E85D04] hover:bg-[#E85D04] hover:text-white"
        >
          Current Seller Plan Standard
        </button>
        <button
          onClick={() => setShowCommission(!showCommission)}
          className="px-6 py-3 text-sm font-semibold rounded-lg transition border-2 border-[#E85D04] text-[#E85D04] hover:bg-[#E85D04] hover:text-white"
        >
          Commissioning Rate Standard
        </button>
      </div>

      {showCommission && (
        <div className="bg-gray-50 rounded-xl p-6 mb-6 border border-gray-200">
          <h3 className="text-lg font-bold text-gray-900 mb-4">Commissioning Rate Standard</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white p-4 rounded-lg border border-gray-100">
              <h4 className="font-bold text-gray-800 mb-3">RENT</h4>
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-gray-200 mb-2">
                    <th className="pb-2 font-medium text-gray-600">Amount Range</th>
                    <th className="pb-2 font-medium text-gray-600 text-right">Rate</th>
                  </tr>
                </thead>
                <tbody>
                  {RENT_TIERS.map((tier, i) => (
                    <tr key={i} className="border-b border-gray-100 last:border-0">
                      <td className="py-2 text-gray-600">{tier.range}</td>
                      <td className="py-2 text-gray-600 text-right font-semibold">{tier.rate}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="bg-white p-4 rounded-lg border border-gray-100">
              <h4 className="font-bold text-gray-800 mb-3">SALES</h4>
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-gray-200 mb-2">
                    <th className="pb-2 font-medium text-gray-600">Amount Range</th>
                    <th className="pb-2 font-medium text-gray-600 text-right">Rate</th>
                  </tr>
                </thead>
                <tbody>
                  {SALES_TIERS.map((tier, i) => (
                    <tr key={i} className="border-b border-gray-100 last:border-0">
                      <td className="py-2 text-gray-600">{tier.range}</td>
                      <td className="py-2 text-gray-600 text-right font-semibold">{tier.rate}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <p className="mt-3 text-xs text-gray-500 italic">Sales 3M to 5M rate is provisional.</p>
        </div>
      )}

      <div className="grid sm:grid-cols-3 gap-5">
        {plans.map((plan) => (
          <div key={plan.id} className={`bg-white border-2 rounded-2xl p-5 flex flex-col ${planColors[plan.id] || 'border-gray-200'} ${plan.id === 'premium' ? 'shadow-md' : ''}`}>
            {plan.id === 'premium' && (
              <div className="bg-yellow-400 text-gray-900 text-xs font-bold text-center py-1 rounded-lg mb-3">BEST VALUE</div>
            )}
            <h3 className="text-lg font-bold text-gray-900">{plan.name}</h3>
            <p className="text-2xl font-bold text-[#E85D04] mt-1">
              {plan.coins === 0 ? 'Free' : <><Coins size={16} className="inline" /> {plan.coins}</>}
              {plan.coins > 0 && <span className="text-sm font-normal text-gray-500"> / month</span>}
            </p>

            <ul className="mt-4 space-y-2 flex-1 text-sm text-gray-600">
              <li>✓ {plan.listing_duration_days} days per listing</li>
              <li>✓ Up to {plan.max_active_listings === 100 ? 'unlimited' : plan.max_active_listings} active listings</li>
              <li className={plan.can_feature ? 'text-gray-800 font-medium' : 'text-gray-400 line-through'}>
                ✓ Can feature listings (<Star size={12} className="inline" /> boost)
              </li>
            </ul>

            {plan.id === 'free' ? (
              <div className="mt-5 text-center text-xs text-gray-400 py-2">Default plan</div>
            ) : !user ? (
              <Link href="/login" className="mt-5 block text-center w-full font-semibold py-2.5 rounded-lg text-sm bg-[#0f1e42] text-white hover:opacity-90 transition">
                Sign in to subscribe
              </Link>
            ) : current?.plan === plan.id ? (
              <div className="mt-5 text-center text-sm text-[#E85D04] font-semibold py-2">✓ Active</div>
            ) : (
              <button
                onClick={() => handleSubscribe(plan.id)}
                disabled={!!subscribing}
                className={`mt-5 w-full font-semibold py-2.5 rounded-lg text-sm transition disabled:opacity-60 ${plan.id === 'premium' ? 'bg-yellow-400 text-gray-900 hover:bg-yellow-300' : 'bg-[#E85D04] text-white hover:bg-[#e05d00]'}`}
              >
                {subscribing === plan.id ? 'Processing…' : `Subscribe (${plan.coins} coins)`}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AboutPage() {
  const { T, lang } = useLanguage();
  const { get } = useSiteContent();
  const tr = (s: string) => roleMap[s]?.[lang] ?? s;

  const [teamMembers, setTeamMembers] = useState<Member[]>(LEADERSHIP);
  const [boardMembers, setBoardMembers] = useState<Member[]>(BOARD);
  const [registeredMembers, setRegisteredMembers] = useState<RegisteredPerson[]>([]);
  const [partners, setPartners] = useState<{ id: number; name: string; logo_url: string | null; website_url: string | null }[]>([]);

  useEffect(() => {
    Promise.all([
      api.get('/team/public'),
      api.get('/directory'),
      api.get('/partners'),
    ]).then(([{ data: teamData }, { data: directoryData }, { data: partnersData }]) => {
      if (directoryData?.members?.length) {
        setRegisteredMembers(directoryData.members.map((m: { id: number; name: string; role: string; status: string; category: string }) => ({
          name: m.name,
          role: m.role,
          initials: initialsOf(m.name),
          color: m.category === 'broker' ? '#1a6b3a' : m.category === 'ambassador' ? '#7c3a8a' : m.category === 'supplier' ? '#0a6494' : '#374151',
          status: m.status,
        })));
      }

      if (teamData?.members?.length) {
        const toMember = (m: { name: string; role: string; photo_url: string | null; photo_position?: string | null; photo_zoom?: number | null }): Member => ({
          name: m.name,
          role: m.role || '',
          initials: initialsOf(m.name),
          color: navy,
          photo: m.photo_url || undefined,
          photoPosition: m.photo_position || 'center',
          photoZoom: m.photo_zoom && m.photo_zoom > 0 ? m.photo_zoom : 1,
        });
        const team = teamData.members.filter((m: { category: string }) => m.category === 'team').map(toMember);
        const board = teamData.members.filter((m: { category: string }) => m.category === 'board').map(toMember);
        if (team.length) setTeamMembers(team);
        if (board.length) setBoardMembers(board);
      }

      if (partnersData?.partners?.length) {
        setPartners(partnersData.partners.map((p: { id: number; name: string; logo_url: string | null; website_url: string | null }) => ({
          id: p.id,
          name: p.name,
          logo_url: p.logo_url,
          website_url: p.website_url,
        })));
      }
    })
      .catch(() => {});
  }, []);

  const LEAD = teamMembers.map(m => ({ ...m, role: tr(m.role) }));
  const BOD  = boardMembers.map(m => ({ ...m, role: tr(m.role) }));
  const brokers = registeredMembers.filter(m => m.role.toLowerCase().includes('broker'));
  const ambassadors = registeredMembers.filter(m => m.role.toLowerCase().includes('ambassador'));
  const suppliers = registeredMembers.filter(m => m.role.toLowerCase().includes('supplier'));
  const hasDirectory = registeredMembers.length > 0;

  const steps = [
    { step: '01', title: T.aboutStep1Title, desc: T.aboutStep1Desc },
    { step: '02', title: T.aboutStep2Title, desc: T.aboutStep2Desc },
    { step: '03', title: T.aboutStep3Title, desc: T.aboutStep3Desc },
    { step: '04', title: T.aboutStep4Title, desc: T.aboutStep4Desc },
    { step: '05', title: T.aboutStep5Title, desc: T.aboutStep5Desc },
    { step: '06', title: T.aboutStep6Title, desc: T.aboutStep6Desc },
  ];

  return (
    <div className="min-h-screen bg-white">

      {/* ── Hero ── */}
      <section className="text-white py-16 px-4"
        style={{ background: `linear-gradient(135deg, ${navy} 60%, ${org} 100%)` }}>
        <div className="max-w-6xl mx-auto">
          <h1 className="text-4xl font-extrabold mb-4 leading-tight text-center">{get('about.title', T.aboutTitle)}</h1>

          <div className="text-base opacity-90 leading-relaxed mb-8 space-y-4 text-center">
            <p>{get('about.intro_1', T.aboutIntro1)}</p>
            <p>{get('about.intro_2', T.aboutIntro2)}</p>
          </div>

        </div>
      </section>

      {/* ── Mission ── */}
      <section className="max-w-6xl mx-auto px-6 py-12 grid sm:grid-cols-3 gap-10 text-center">
        {[
          { icon: <Target size={32} />, title: get('about.mission_title', T.aboutMission), text: get('about.mission_text', T.aboutMissionText) },
          { icon: <Eye size={32} />, title: get('about.vision_title', T.aboutVision), text: get('about.vision_text', T.aboutVisionText) },
          { icon: <Diamond size={32} />, title: get('about.values_title', T.aboutValues), text: get('about.values_text', T.aboutValuesText) },
        ].map(({ icon, title, text }) => (
          <div key={title} className="bg-gray-50 rounded-2xl p-8 border border-gray-100 shadow-sm flex flex-col items-center">
            <div className="mb-4 w-16 h-16 rounded-full flex items-center justify-center text-white"
              style={{ background: `linear-gradient(135deg, ${navy}, ${org})` }}>
              {icon}
            </div>
            <h3 className="font-bold text-base mb-3" style={{ color: navy }}>{title}</h3>
            <p className="text-sm text-gray-500 leading-relaxed">{text}</p>
          </div>
        ))}
      </section>

      {/* ── Leadership Team ── */}
      <section className="py-12 px-6" style={{ background: '#fafbff' }}>
        <h2 className="text-2xl font-medium text-center mb-2" style={{ color: '#111827' }}>
          {T.aboutLeadershipTitle}
        </h2>
        <p className="text-sm text-gray-500 text-center mb-10">
          {T.aboutLeadershipSub}
        </p>

        {/* Our Team Members */}
        <div className="max-w-6xl mx-auto mb-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-x-8 gap-y-12">
            {LEAD.map(m => <Avatar key={m.name} member={m} variant="leadership" />)}
          </div>
        </div>
      </section>

      {/* ── CORE TEAM ── */}
      <section className="py-12 px-6 bg-white">
        <h2 className="text-2xl font-medium text-center mb-4" style={{ color: '#111827' }}>
          CORE TEAM
        </h2>
        <p className="text-sm text-gray-500 text-center mb-10">
          Core leadership team driving E-Nyagasambu forward
        </p>

        <div className="max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 gap-x-8 gap-y-12">
          {LEAD.map(m => <Avatar key={m.name} member={m} variant="leadership" />)}
        </div>
      </section>

      {/* ── Board Members ── */}
      <section className="py-12 px-6 bg-white">
        <h2 className="text-2xl font-medium text-center mb-2" style={{ color: '#111827' }}>
          {T.aboutBoardTitle}
        </h2>
        <p className="text-sm text-gray-500 text-center mb-10">
          {T.aboutBoardSub}
        </p>

        <div className="max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-x-8 gap-y-12">
          {BOD.map(m => <Avatar key={m.name} member={m} variant="board" />)}
        </div>
      </section>

      {/* ── Registered Brokers & Ambassadors ── */}
      <section className="py-12 px-6" style={{ background: '#fafbff' }}>
        <div className="max-w-6xl mx-auto">
          <h2 className="text-2xl font-medium mb-2 text-center" style={{ color: '#111827' }}>
            {T.aboutRegisteredTitle}
          </h2>
          <p className="text-sm text-gray-500 mb-10 text-center">
            {T.aboutRegisteredSub}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            <AvatarStack people={hasDirectory ? brokers : BROKERS}     label={T.aboutRegBrokers}     accent={org}     count={hasDirectory ? brokers.length : BROKERS.length}     countLabel={T.aboutRegistered} link="/broker/register"    linkLabel={T.aboutBecomeBroker} />
            <AvatarStack people={hasDirectory ? ambassadors : AMBASSADORS} label={T.aboutRegAmbassadors} accent="#3b82f6" count={hasDirectory ? ambassadors.length : AMBASSADORS.length} countLabel={T.aboutRegistered} link="/ambassador/register" linkLabel={T.aboutBecomeAmbassador} />
            <AvatarStack people={hasDirectory ? suppliers : SUPPLIERS}   label={T.aboutRegSuppliers}   accent="#1a6b3a" count={hasDirectory ? suppliers.length : SUPPLIERS.length}   countLabel={T.aboutRegistered} link="/supplier/register"  linkLabel={T.aboutBecomeSupplier} />
          </div>
        </div>
      </section>

      {/* ── How it works summary ── */}
      <section className="py-12 px-6" style={{ background: '#fafbff' }}>
        <div className="max-w-4xl mx-auto">
          <h2 className="text-xl font-semibold mb-8 text-center" style={{ color: navy }}>
            {get('about.how_title', T.aboutHowTitle)}
          </h2>
          <div className="grid sm:grid-cols-2 gap-5">
            {steps.map(({ step, title, desc }) => (
              <div key={step} className="flex gap-4 bg-white rounded-xl p-5 border border-gray-100">
                <div className="text-xl font-black shrink-0 mt-0.5" style={{ color: org }}>{step}</div>
                <div>
                  <p className="font-semibold text-sm mb-1" style={{ color: navy }}>{title}</p>
                  <p className="text-xs text-gray-500 leading-relaxed">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Seller Plans ── */}
      <section id="seller-plans" className="py-12 px-6 bg-white border-t border-gray-100">
        <SellerPlans />
      </section>

      {/* ── Partners ── */}
      <section className="bg-white border-t border-gray-200 px-6 py-4">
        <p className="text-xs text-gray-400 uppercase tracking-widest mb-3 text-center">{get('about.partners_title', T.aboutPartners)}</p>
        <div className="flex flex-wrap justify-center items-center gap-6">
          {partners.map(p => (
            <div key={p.id} className="flex flex-col items-center gap-1 group">
              <div className="rounded-lg overflow-hidden flex items-center justify-center border border-gray-100 transition group-hover:shadow-md"
                style={{ width: 90, height: 48, background: '#fff', padding: 6 }}>
                {p.logo_url
                  ? <AppImage src={p.logo_url} alt={p.name} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                  : <span className="text-[10px] text-gray-400 font-semibold">{initialsOf(p.name)}</span>}
              </div>
              <span className="text-[10px] text-gray-400 font-semibold">{p.name}</span>
            </div>
          ))}
          {partners.length === 0 && (
            <div className="flex flex-col items-center gap-1 group">
              <div className="rounded-lg overflow-hidden flex items-center justify-center border border-gray-100 transition"
                style={{ width: 90, height: 48, background: '#fff', padding: 6 }}>
                <span className="text-[10px] text-gray-300 font-semibold">Partner</span>
              </div>
              <span className="text-[10px] text-gray-300 font-semibold">Partner</span>
            </div>
          )}
          {Array.from({ length: Math.max(0, 5 - partners.length) }).map((_, i) => (
            <div key={`slot-${i}`} className="flex flex-col items-center gap-1 group">
              <div className="rounded-lg overflow-hidden flex items-center justify-center border border-gray-100 transition"
                style={{ width: 90, height: 48, background: '#fff', padding: 6 }}>
                <span className="text-[10px] text-gray-300 font-semibold">Partner</span>
              </div>
              <span className="text-[10px] text-gray-300 font-semibold">Partner</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
