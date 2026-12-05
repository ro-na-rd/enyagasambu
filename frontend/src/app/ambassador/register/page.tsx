'use client';
import AppImage from '@/components/AppImage';
import { useForm } from 'react-hook-form';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import AuthRegisterLayout from '@/components/AuthRegisterLayout';
import RegistrationGuard from '@/components/RegistrationGuard';
import { Eye, EyeOff } from '@/lib/icons';

const NAVY = '#0f1e42';
const ORG = '#E85D04';

interface AmbassadorRegisterForm {
  name: string;
  email: string;
  phone: string;
  password: string;
  confirm: string;
}

export default function AmbassadorRegisterPage() {
  const router = useRouter();
  const { register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm<AmbassadorRegisterForm>();
  const [error, setError] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  useEffect(() => {
    const ref = new URLSearchParams(window.location.search).get('ref');
    if (ref) setReferralCode(ref);
  }, []);

  const togglePasswordVisibility = (setShow: React.Dispatch<React.SetStateAction<boolean>>) => {
    setShow(prev => !prev);
  };

  const onSubmit = async (data: AmbassadorRegisterForm) => {
    setError('');
    try {
      const { data: res } = await api.post('/auth/ambassador/register', {
        name: data.name,
        email: data.email,
        phone: data.phone,
        password: data.password,
        referral_code: referralCode || undefined,
      });
      localStorage.setItem('nmo_token', res.token);
      router.push('/ambassador/certificate');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setError(msg || 'Registration failed. Please try again.');
    }
  };

  return (
    <RegistrationGuard>
      <AuthRegisterLayout badge="Ambassador Program">
      <div className="flex items-center gap-2 mb-6">
        <AppImage src="/assets/logo.png" alt="E-Nyagasambu" className="w-9 h-9 object-contain" />
        <div>
          <p className="font-extrabold text-sm leading-tight" style={{ color: NAVY }}>Ambassador Portal</p>
          <p className="text-[9px] font-bold tracking-widest uppercase" style={{ color: ORG }}>Program</p>
        </div>
      </div>

      <h1 className="text-2xl font-bold mb-1" style={{ color: NAVY }}>Join as Ambassador</h1>
      <p className="text-gray-500 text-sm mb-6">Register to earn rewards by referring users.</p>

      {error && <div className="bg-red-50 text-red-700 text-sm rounded-lg px-4 py-3 mb-4 border border-red-100">{error}</div>}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Full Name</label>
            <input {...register('name', { required: 'Name is required' })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm text-gray-900"
              placeholder="Jean-Paul Habimana" />
            {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Email</label>
            <input type="email" {...register('email', { required: 'Email is required' })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm text-gray-900"
              placeholder="ambassador@example.com" />
            {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Phone</label>
            <input {...register('phone')}
              className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm text-gray-900"
              placeholder="+250 7XX XXX XXX" />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Password</label>
            <div className="relative">
              <input type={showPassword ? 'text' : 'password'} {...register('password', { required: 'Password required', minLength: { value: 6, message: 'At least 6 characters' } })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm text-gray-900 pr-10"
                placeholder="••••••••" />
              <button type="button" onClick={() => togglePasswordVisibility(setShowPassword)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors">
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Confirm Password</label>
            <div className="relative">
              <input type={showConfirmPassword ? 'text' : 'password'} {...register('confirm', { required: 'Please confirm', validate: (v) => v === watch('password') || 'Passwords do not match' })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm text-gray-900 pr-10"
                placeholder="••••••••" />
              <button type="button" onClick={() => togglePasswordVisibility(setShowConfirmPassword)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors">
                {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {errors.confirm && <p className="text-red-500 text-xs mt-1">{errors.confirm.message}</p>}
          </div>
          <button type="submit" disabled={isSubmitting}
            className="w-full text-white font-bold py-2.5 rounded-lg transition disabled:opacity-60"
            style={{ background: `linear-gradient(135deg, ${NAVY}, ${ORG})` }}>
            {isSubmitting ? 'Creating Account...' : 'Register as Ambassador'}
          </button>
        </form>

        <p className="text-center text-sm text-gray-500 mt-5">
          Already have an account?{' '}
          <Link href="/ambassador/login" className="font-semibold hover:underline" style={{ color: ORG }}>Sign In</Link>
        </p>
      </AuthRegisterLayout>
    </RegistrationGuard>
  );
}
