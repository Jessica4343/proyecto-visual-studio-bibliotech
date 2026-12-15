import { NextResponse } from 'next/server';
import { getRepository } from '@/repositories';
import { getServerSession } from '@/lib/auth/session';
import { assertAuthenticated, assertPermission } from '@/lib/rbac/permissions';
import { categorySchema } from '@/validators/schemas';
import { handleApiError } from '@/lib/http/api';
import { parseSecureJson } from '@/lib/security/guards';

export async function GET() {
  try {
    const user = await getServerSession();
    assertAuthenticated(user);
    const data = await getRepository().listCategories();
    return NextResponse.json({ items: data });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getServerSession();
    assertPermission(user, 'catalog:write');
    const body = await parseSecureJson(request);
    const parsed = categorySchema.parse(body);
    const created = await getRepository().createCategory(
      { name: parsed.name, description: parsed.description || null },
      user
    );
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
