import { NextResponse } from 'next/server';
import { getServerSession } from '@/lib/auth/session';
import { getStorageMode } from '@/lib/env';

export async function GET() {
  const user = await getServerSession();
  return NextResponse.json({
    user,
    storageMode: getStorageMode(),
  });
}
