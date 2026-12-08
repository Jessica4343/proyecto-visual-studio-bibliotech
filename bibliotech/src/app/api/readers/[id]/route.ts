import { NextResponse } from 'next/server';
import { getRepository } from '@/repositories';
import { getServerSession } from '@/lib/auth/session';
import { assertAuthenticated, assertPermission, isStaffRole } from '@/lib/rbac/permissions';
import { readerSchema } from '@/validators/schemas';
import { handleApiError } from '@/lib/http/api';
import { DomainRuleError } from '@/domain/rules';
import { z } from 'zod';

const statusPatchSchema = z.object({
  status: z.enum(['ACTIVO', 'SUSPENDIDO']),
  suspensionReason: z.string().trim().max(300).optional().nullable(),
});

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await getServerSession();
    assertAuthenticated(user);
    const { id } = await context.params;

    // Aislamiento de privacidad: un lector solo puede consultar su propio registro
    if (!isStaffRole(user.role) && user.readerId !== id) {
      throw new DomainRuleError('FORBIDDEN', 'No tiene permiso para consultar información de otros lectores.', 403);
    }

    const history = await getRepository().getReaderHistory(id);
    return NextResponse.json(history);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await getServerSession();
    assertPermission(user, 'readers:write');
    const { id } = await context.params;
    const body = await request.json();
    const parsed = readerSchema.partial().parse(body);
    const updated = await getRepository().updateReader(id, parsed, user);
    return NextResponse.json(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await getServerSession();
    assertPermission(user, 'readers:write');
    const { id } = await context.params;
    const body = await request.json();
    const parsed = statusPatchSchema.parse(body);
    const updated = await getRepository().setReaderStatus(
      id,
      parsed.status,
      parsed.suspensionReason ?? null,
      user
    );
    return NextResponse.json(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
