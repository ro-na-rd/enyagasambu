'use client';
import { use } from 'react';
import TaxAdvisoryRequestDetail from '@/components/TaxAdvisoryRequestDetail';

export default function AdminTaxAdvisoryRequestPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);

  return (
    <TaxAdvisoryRequestDetail
      id={Number(id)}
      backHref="/admin/tax-advisory"
      backLabel="Back to tax advisory requests"
    />
  );
}
