import { redirect } from 'next/navigation';
import { getServerSession } from '@/lib/auth/session';
import { isStaffRole } from '@/lib/rbac/permissions';

export default async function HomePage() {
  const user = await getServerSession();
  if (!user) {
    redirect('/login');
  }
  if (isStaffRole(user.role)) {
    redirect('/dashboard');
  }
  redirect('/catalogo');
}
