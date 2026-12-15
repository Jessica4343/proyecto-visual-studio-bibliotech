import { NextResponse } from 'next/server';
import { getRepository } from '@/repositories';
import { getServerSession } from '@/lib/auth/session';
import { assertAuthenticated, assertPermission } from '@/lib/rbac/permissions';
import { updateSettingsSchema } from '@/validators/schemas';
import { handleApiError } from '@/lib/http/api';
import { parseSecureJson } from '@/lib/security/guards';

export async function GET() {
  try {
    const user = await getServerSession();
    assertAuthenticated(user);
    const settings = await getRepository().getSettings();
    return NextResponse.json(settings);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: Request) {
  try {
    const user = await getServerSession();
    assertPermission(user, 'settings:manage');
    const body = await parseSecureJson(request);
    const parsed = updateSettingsSchema.parse(body);
    const updated = await getRepository().updateSettings(parsed, user);
    return NextResponse.json(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
