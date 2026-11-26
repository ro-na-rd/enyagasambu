'use client';
import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { Check, Coins, CheckCircle, Settings as SettingsIcon, Award, BadgeCheck } from '@/lib/icons';

const BRAND = {
  navy: '#0f1e42',
  navyLight: '#1a2d5a',
  orange: '#E85D04',
  orangeDark: '#c44d00',
};

export default function AdminSettingsPage() {
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [postingFee, setPostingFee] = useState('400');
  const [postingFeeEnabled, setPostingFeeEnabled] = useState(true);
  const [duration3Days, setDuration3Days] = useState('500');
  const [duration7Days, setDuration7Days] = useState('1000');
  const [duration30Days, setDuration30Days] = useState('3500');
  const [duration60Days, setDuration60Days] = useState('6500');
  const [duration90Days, setDuration90Days] = useState('9000');
  const [duration180Days, setDuration180Days] = useState('17000');
  const [duration365Days, setDuration365Days] = useState('32000');
  const [allowRegistration, setAllowRegistration] = useState(true);
  const [allowCurrencyChange, setAllowCurrencyChange] = useState(false);
  const [allowBuyCoins, setAllowBuyCoins] = useState(false);
  const [repostDiscount, setRepostDiscount] = useState('0');
  const [brokerCertPrice, setBrokerCertPrice] = useState('2000');
  const [ambassadorCertPrice, setAmbassadorCertPrice] = useState('2000');

  useEffect(() => {
    api.get('/settings').then(({ data }) => {
      const s = data.settings;
      setPostingFee(s.posting_fee || '400');
      setPostingFeeEnabled(s.posting_free === 'false');
      setDuration3Days(s.listing_duration_3_days || '500');
      setDuration7Days(s.listing_duration_7_days || '1000');
      setDuration30Days(s.listing_duration_30_days || '3500');
      setDuration60Days(s.listing_duration_60_days || '6500');
      setDuration90Days(s.listing_duration_90_days || '9000');
      setDuration180Days(s.listing_duration_180_days || '17000');
      setDuration365Days(s.listing_duration_365_days || '32000');
      setAllowRegistration(s.allow_registration !== 'false');
      setAllowCurrencyChange(s.allow_currency_change === 'true');
      setAllowBuyCoins(s.allow_buy_coins === 'true');
      setRepostDiscount(s.repost_discount_percent || '0');
      // Certificate prices are stored per-certificate in DB, so we show defaults
      // that admins can update; the actual price is read from certificate_types table
    }).catch(() => { }).finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.put('/settings', {
        settings: {
          posting_fee: postingFee,
          posting_free: postingFeeEnabled ? 'false' : 'true',
          listing_duration_3_days: duration3Days,
          listing_duration_7_days: duration7Days,
          listing_duration_30_days: duration30Days,
          listing_duration_60_days: duration60Days,
          listing_duration_90_days: duration90Days,
          listing_duration_180_days: duration180Days,
          listing_duration_365_days: duration365Days,
          allow_registration: allowRegistration ? 'true' : 'false',
          allow_currency_change: allowCurrencyChange ? 'true' : 'false',
          allow_buy_coins: allowBuyCoins ? 'true' : 'false',
          repost_discount_percent: String(Math.min(100, Math.max(0, Number(repostDiscount) || 0))),
        }
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch { setSaved(false); }
  };

  if (loading) return <div className="p-8 text-gray-600 text-sm">Loading settings…</div>;

  return (
    <div className="p-4 lg:p-8 animate-fadeInUp">
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-1">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: `${BRAND.orange}15` }}>
            <SettingsIcon size={18} style={{ color: BRAND.orange }} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Settings</h1>
            <p className="text-sm text-gray-600 mt-0.5">Platform configuration and preferences</p>
          </div>
        </div>
      </div>

      <div className="max-w-2xl space-y-6">
        <form onSubmit={handleSave} className="rounded-2xl p-6" style={{ background: '#ffffff', border: '1px solid rgba(0,0,0,0.05)' }}>
          <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-4">General Settings</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-xs text-gray-600 mb-1">Platform Name</label>
              <input defaultValue="E-Nyagasambu"
                className="border rounded-lg px-3 py-2.5 text-sm w-full focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                style={{ background: '#f6f8fa', borderColor: '#d0d7de', color: '#1a1a1a' }} />
            </div>
            <div>
              <label className="block text-xs text-gray-600 mb-1">Support Email</label>
              <input type="email" defaultValue="support@enyagasambu.rw"
                className="border rounded-lg px-3 py-2.5 text-sm w-full focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                style={{ background: '#f6f8fa', borderColor: '#d0d7de', color: '#1a1a1a' }} />
            </div>
            <div className="flex items-center gap-3">
              <input type="checkbox" id="reg" checked={allowRegistration} onChange={(e) => setAllowRegistration(e.target.checked)}
                className="rounded accent-orange-500"
                style={{ background: '#f6f8fa', borderColor: '#d0d7de' }} />
              <label htmlFor="reg" className="text-sm text-gray-500">Allow new user registration</label>
            </div>
            <div>
              <div className="flex items-center gap-3">
                <input type="checkbox" id="currency-change" checked={allowCurrencyChange} onChange={(e) => setAllowCurrencyChange(e.target.checked)}
                  className="rounded accent-orange-500"
                  style={{ background: '#f6f8fa', borderColor: '#d0d7de' }} />
                <label htmlFor="currency-change" className="text-sm text-gray-500">Allow currency change in the navbar</label>
              </div>
              <p className="text-[11px] text-gray-500 mt-1 ml-6">
                Off by default: prices stay in RWF. Turn on to let visitors pick a currency from the top bar. Admins can always change it.
              </p>
            </div>
            <div>
              <div className="flex items-center gap-3">
                <input type="checkbox" id="buy-coins" checked={allowBuyCoins} onChange={(e) => setAllowBuyCoins(e.target.checked)}
                  className="rounded accent-orange-500"
                  style={{ background: '#f6f8fa', borderColor: '#d0d7de' }} />
                <label htmlFor="buy-coins" className="text-sm text-gray-500">Allow buying coins (MoMo top-up)</label>
              </div>
              <p className="text-[11px] text-gray-500 mt-1 ml-6">
                Off by default: coin purchases (crypto) are not yet enabled. Turn on to let users top up coins via MTN MoMo. Admins and CEO can always buy.
              </p>
            </div>
          </div>
          <div className="mt-6 flex items-center gap-3">
            <button type="submit" className="text-white text-sm font-semibold px-5 py-2.5 rounded-lg transition"
              style={{ background: `linear-gradient(135deg, ${BRAND.orange}, ${BRAND.orangeDark})` }}>Save Changes</button>
            {saved && <span className="text-sm font-medium" style={{ color: '#2ea043' }}><Check size={14} className="inline" /> Saved</span>}
          </div>
        </form>

        <div className="rounded-2xl p-6" style={{ background: '#ffffff', border: '1px solid rgba(0,0,0,0.05)' }}>
          <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-4"><Coins size={16} className="inline mr-1" style={{ color: BRAND.orange }} /> Seller Posting Fee</h2>
          <p className="text-xs text-gray-600 mb-4">Control whether sellers pay coins to post listings. Admin always posts for free.</p>

          <div className="space-y-5">
            <div className="flex items-center justify-between p-4 rounded-xl"
              style={{ background: postingFeeEnabled ? 'rgba(232,93,4,0.1)' : 'rgba(46,160,67,0.1)' }}>
              <div>
                <p className="text-sm font-semibold text-gray-800">
                  {postingFeeEnabled ? <><CheckCircle size={14} className="inline" style={{ color: '#2ea043' }} /> Fee Enabled — Sellers pay to post</> : <><CheckCircle size={14} className="inline" style={{ color: '#2ea043' }} /> Fee Disabled — Sellers post for FREE</>}
                </p>
                <p className="text-xs text-gray-600 mt-0.5">
                  {postingFeeEnabled
                    ? `Sellers must pay ${postingFee} coins per listing`
                    : 'Sellers can post listings without paying coins'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPostingFeeEnabled(!postingFeeEnabled)}
                className={`relative w-14 h-7 rounded-full transition-colors duration-200 ${postingFeeEnabled ? 'bg-orange-600' : 'bg-green-500'}`}
              >
                <span className={`absolute top-0.5 left-0.5 w-6 h-6 bg-white rounded-full shadow transition-transform duration-200 ${postingFeeEnabled ? 'translate-x-7' : 'translate-x-0'}`} />
              </button>
            </div>

            {postingFeeEnabled && (
              <div>
                <label className="block text-xs text-gray-600 mb-1">Listing Fee (coins)</label>
                <input
                  type="number"
                  value={postingFee}
                  onChange={(e) => setPostingFee(e.target.value)}
                  className="border rounded-lg px-3 py-2.5 text-sm w-full max-w-[200px] focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                  style={{ background: '#f6f8fa', borderColor: '#d0d7de', color: '#1a1a1a' }} />
              </div>
            )}

            <div className="flex items-center gap-3 pt-2">
              <button onClick={handleSave} className="text-white text-sm font-semibold px-5 py-2.5 rounded-lg transition"
                style={{ background: `linear-gradient(135deg, ${BRAND.orange}, ${BRAND.orangeDark})` }}>
                Save Posting Settings
              </button>
              {saved && <span className="text-sm font-medium" style={{ color: '#2ea043' }}><Check size={14} className="inline" /> Saved</span>}
            </div>
          </div>
        </div>

        <div className="rounded-2xl p-6" style={{ background: '#ffffff', border: '1px solid rgba(0,0,0,0.05)' }}>
          <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-4">Listing Duration Pricing</h2>
          <p className="text-xs text-gray-600 mb-4">Set the pricing for different listing duration options (in RWF).</p>

          <div className="space-y-4">
            <div>
              <label className="block text-xs text-gray-600 mb-1">3 Days (RWF)</label>
              <input
                type="number"
                value={duration3Days}
                onChange={(e) => setDuration3Days(e.target.value)}
                className="border rounded-lg px-3 py-2.5 text-sm w-full max-w-[200px] focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                style={{ background: '#f6f8fa', borderColor: '#d0d7de', color: '#1a1a1a' }} />
            </div>
            <div>
              <label className="block text-xs text-gray-600 mb-1">7 Days (RWF)</label>
              <input
                type="number"
                value={duration7Days}
                onChange={(e) => setDuration7Days(e.target.value)}
                className="border rounded-lg px-3 py-2.5 text-sm w-full max-w-[200px] focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                style={{ background: '#f6f8fa', borderColor: '#d0d7de', color: '#1a1a1a' }} />
            </div>
            <div>
              <label className="block text-xs text-gray-600 mb-1">30 Days (RWF)</label>
              <input
                type="number"
                value={duration30Days}
                onChange={(e) => setDuration30Days(e.target.value)}
                className="border rounded-lg px-3 py-2.5 text-sm w-full max-w-[200px] focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                style={{ background: '#f6f8fa', borderColor: '#d0d7de', color: '#1a1a1a' }} />
            </div>
            <div>
              <label className="block text-xs text-gray-600 mb-1">2 Months (RWF)</label>
              <input type="number" value={duration60Days} onChange={(e) => setDuration60Days(e.target.value)} className="border rounded-lg px-3 py-2.5 text-sm w-full max-w-[200px] focus:outline-none focus:ring-2 focus:ring-orange-500/30" style={{ background: '#f6f8fa', borderColor: '#d0d7de', color: '#1a1a1a' }} />
            </div>
            <div>
              <label className="block text-xs text-gray-600 mb-1">3 Months (RWF)</label>
              <input type="number" value={duration90Days} onChange={(e) => setDuration90Days(e.target.value)} className="border rounded-lg px-3 py-2.5 text-sm w-full max-w-[200px] focus:outline-none focus:ring-2 focus:ring-orange-500/30" style={{ background: '#f6f8fa', borderColor: '#d0d7de', color: '#1a1a1a' }} />
            </div>
            <div>
              <label className="block text-xs text-gray-600 mb-1">6 Months (RWF)</label>
              <input type="number" value={duration180Days} onChange={(e) => setDuration180Days(e.target.value)} className="border rounded-lg px-3 py-2.5 text-sm w-full max-w-[200px] focus:outline-none focus:ring-2 focus:ring-orange-500/30" style={{ background: '#f6f8fa', borderColor: '#d0d7de', color: '#1a1a1a' }} />
            </div>
            <div>
              <label className="block text-xs text-gray-600 mb-1">1 Year (RWF)</label>
              <input type="number" value={duration365Days} onChange={(e) => setDuration365Days(e.target.value)} className="border rounded-lg px-3 py-2.5 text-sm w-full max-w-[200px] focus:outline-none focus:ring-2 focus:ring-orange-500/30" style={{ background: '#f6f8fa', borderColor: '#d0d7de', color: '#1a1a1a' }} />
            </div>
          </div>

          <div className="flex items-center gap-3 pt-4">
            <button onClick={handleSave} className="text-white text-sm font-semibold px-5 py-2.5 rounded-lg transition"
              style={{ background: `linear-gradient(135deg, ${BRAND.orange}, ${BRAND.orangeDark})` }}>
              Save Duration Pricing
            </button>
            {saved && <span className="text-sm font-medium" style={{ color: '#2ea043' }}><Check size={14} className="inline" /> Saved</span>}
          </div>
        </div>

        <div className="rounded-2xl p-6" style={{ background: '#ffffff', border: '1px solid rgba(0,0,0,0.05)' }}>
          <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-4">Other Pricing</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-xs text-gray-600 mb-1">Connect Fee (coins)</label>
              <input type="number" defaultValue="300"
                className="border rounded-lg px-3 py-2.5 text-sm w-full max-w-[200px] focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                style={{ background: '#f6f8fa', borderColor: '#d0d7de', color: '#1a1a1a' }} />
            </div>
            <div>
              <label className="block text-xs text-gray-600 mb-1">Boost Fee (coins)</label>
              <input type="number" defaultValue="200"
                className="border rounded-lg px-3 py-2.5 text-sm w-full max-w-[200px] focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                style={{ background: '#f6f8fa', borderColor: '#d0d7de', color: '#1a1a1a' }} />
            </div>
            <div>
              <label className="block text-xs text-gray-600 mb-1">Repost Discount (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={repostDiscount}
                onChange={(e) => setRepostDiscount(e.target.value)}
                className="border rounded-lg px-3 py-2.5 text-sm w-full max-w-[200px] focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                style={{ background: '#f6f8fa', borderColor: '#d0d7de', color: '#1a1a1a' }} />
              <p className="text-[11px] text-gray-500 mt-1">
                Off the 400 RWF repost fee, for sold listings that are still live and not yet reported to admins. 0 disables it.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 pt-4">
            <button onClick={handleSave} className="text-white text-sm font-semibold px-5 py-2.5 rounded-lg transition"
              style={{ background: `linear-gradient(135deg, ${BRAND.orange}, ${BRAND.orangeDark})` }}>
              Save Other Pricing
            </button>
            {saved && <span className="text-sm font-medium" style={{ color: '#2ea043' }}><Check size={14} className="inline" /> Saved</span>}
          </div>
        </div>

        <div className="rounded-2xl p-6" style={{ background: '#ffffff', border: '1px solid rgba(0,0,0,0.05)' }}>
          <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-4"><BadgeCheck size={16} className="inline mr-1" style={{ color: BRAND.orange }} /> Certificate &amp; Card Pricing</h2>
          <p className="text-xs text-gray-600 mb-4">Set the default price for broker business cards and ambassador certificates. Pending certificates use the new price.</p>
          <div className="grid sm:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs text-gray-600 mb-1">Broker Business Card (RWF)</label>
              <input
                type="number"
                value={brokerCertPrice}
                onChange={(e) => setBrokerCertPrice(e.target.value)}
                className="border rounded-lg px-3 py-2.5 text-sm w-full max-w-[200px] focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                style={{ background: '#f6f8fa', borderColor: '#d0d7de', color: '#1a1a1a' }} />
              <p className="text-[11px] text-gray-500 mt-1">Default broker card fee</p>
            </div>
            <div>
              <label className="block text-xs text-gray-600 mb-1">Ambassador Certificate (RWF)</label>
              <input
                type="number"
                value={ambassadorCertPrice}
                onChange={(e) => setAmbassadorCertPrice(e.target.value)}
                className="border rounded-lg px-3 py-2.5 text-sm w-full max-w-[200px] focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                style={{ background: '#f6f8fa', borderColor: '#d0d7de', color: '#1a1a1a' }} />
              <p className="text-[11px] text-gray-500 mt-1">Default ambassador certificate fee</p>
            </div>
          </div>
          <div className="flex items-center gap-3 pt-4">
            <button onClick={async () => {
              try {
                await api.post('/admin/certificate-price', { role: 'broker', amount_rwf: brokerCertPrice });
                await api.post('/admin/certificate-price', { role: 'ambassador', amount_rwf: ambassadorCertPrice });
                setSaved(true);
                setTimeout(() => setSaved(false), 2000);
              } catch { setSaved(false); }
            }}
              className="text-white text-sm font-semibold px-5 py-2.5 rounded-lg transition"
              style={{ background: `linear-gradient(135deg, ${BRAND.orange}, ${BRAND.orangeDark})` }}>
              Save Certificate Prices
            </button>
            {saved && <span className="text-sm font-medium" style={{ color: '#2ea043' }}><Check size={14} className="inline" /> Saved</span>}
          </div>
        </div>
      </div>
    </div>
  );
}
