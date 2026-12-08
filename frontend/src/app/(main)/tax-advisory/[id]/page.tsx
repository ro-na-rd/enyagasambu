'use client';
import { use, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

export default function LegacyTaxAdvisoryRequestPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const router = useRouter();
  const { user, loading } = useAuth();
  const { id } = use(params);

  useEffect(() => {
    if (loading) return;
    const destination = user?.role === 'admin' && user.executive_role !== 'Tax Advisory Client Support Specialist'
      ? `/admin/tax-advisory/${id}`
      : `/executive/tax-advisor/${id}`;
    router.replace(destination);
  }, [id, loading, router, user?.role, user?.executive_role]);

  return null;
}
