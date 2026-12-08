import React from 'react';
import { redirect } from 'next/navigation';
import { getServerSession } from '@/lib/auth/session';
import { isStaffRole } from '@/lib/rbac/permissions';
import { getStorageMode } from '@/lib/env';
import { AdminShell } from '@/components/layout/AdminShell';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getServerSession();
  if (!user) {
    redirect('/login');
  }
  if (!isStaffRole(user.role)) {
    redirect('/catalogo');
  }

  return (
    <AdminShell user={user} storageMode={getStorageMode()}>
      {children}
    </AdminShell>
  );
}
