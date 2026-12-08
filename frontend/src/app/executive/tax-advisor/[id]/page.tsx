'use client';
import { use } from 'react';
import TaxAdvisoryRequestDetail from '@/components/TaxAdvisoryRequestDetail';

export default function TaxAdvisorRequestPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);

  return (
    <TaxAdvisoryRequestDetail
      id={Number(id)}
      backHref="/executive/tax-advisor"
      backLabel="Back to assigned requests"
    />
  );
}
