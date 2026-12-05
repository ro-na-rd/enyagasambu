'use client';
import { useForm } from 'react-hook-form';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import AuthRegisterLayout from '@/components/AuthRegisterLayout';
import RegistrationGuard from '@/components/RegistrationGuard';
import { Eye, EyeOff } from '@/lib/icons';

interface BrokerRegisterForm {
  name: string;
  email: string;
  phone: string;
  password: string;
  confirm: string;
}

export default function BrokerRegisterPage() {
  const router = useRouter();
  const { register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm<BrokerRegisterForm>();
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const togglePasswordVisibility = (setShow: React.Dispatch<React.SetStateAction<boolean>>) => {
    setShow(prev => !prev);
  };

  const onSubmit = async (data: BrokerRegisterForm) => {
    setError('');
    try {
      const { data: res } = await api.post('/auth/broker/register', {
        name: data.name,
        email: data.email,
        phone: data.phone,
        password: data.password,
      });
      localStorage.setItem('nmo_token', res.token);
      router.push('/broker/register/photo');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setError(msg || 'Registration failed. Please try again.');
    }
  };

  return (
    <RegistrationGuard>
      <AuthRegisterLayout badge="Broker Program">
      {error && <div className="bg-red-50 text-red-700 text-sm rounded-lg px-4 py-3 mb-4 border border-red-100">{error}</div>}

        <h1 className="text-2xl font-bold mb-1" style={{ color: '#0f1e42' }}>Register as Broker</h1>
        <p className="text-gray-500 text-sm mb-6">Create your broker account to start managing properties and clients.</p>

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
              placeholder="broker@example.com" />
            {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Phone</label>
            <input {...register('phone', { required: 'Phone is required' })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm text-gray-900"
              placeholder="+250 7XX XXX XXX" />
            {errors.phone && <p className="text-red-500 text-xs mt-1">{errors.phone.message}</p>}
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
            style={{ background: 'linear-gradient(135deg, #0f1e42, #E85D04)' }}>
            {isSubmitting ? 'Creating Account...' : 'Register as Broker'}
          </button>
        </form>

        <p className="text-center text-sm text-gray-500 mt-5">
          Already have an account?{' '}
          <Link href="/broker/login" className="font-semibold hover:underline" style={{ color: '#E85D04' }}>Sign In</Link>
        </p>
      </AuthRegisterLayout>
    </RegistrationGuard>
  );
}
