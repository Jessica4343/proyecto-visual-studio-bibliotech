import { NextResponse } from 'next/server';
import { getRepository } from '@/repositories';
import { getServerSession } from '@/lib/auth/session';
import { assertAuthenticated, isStaffRole } from '@/lib/rbac/permissions';
import { createReservationSchema } from '@/validators/schemas';
import { handleApiError } from '@/lib/http/api';
import { parseSecureJson } from '@/lib/security/guards';
import { DomainRuleError } from '@/domain/rules';

export async function GET(request: Request) {
  try {
    const user = await getServerSession();
    assertAuthenticated(user);
    const { searchParams } = new URL(request.url);
    const readerId = isStaffRole(user.role)
      ? searchParams.get('readerId') ?? undefined
      : user.readerId ?? '__none__';

    const items = await getRepository().listReservations({
      readerId,
      bookId: searchParams.get('bookId') ?? undefined,
      status: searchParams.get('status') ?? undefined,
    });
    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getServerSession();
    assertAuthenticated(user);
    const body = await parseSecureJson(request);
    const parsed = createReservationSchema.parse(body);

    const targetReaderId = isStaffRole(user.role)
      ? parsed.readerId || user.readerId
      : user.readerId;

    if (!targetReaderId) {
      throw new DomainRuleError(
        'READER_REQUIRED',
        'Debe seleccionar un lector válido (o tener perfil de lector vinculado) para crear la reserva.',
        400
      );
    }

    // Seguridad: un lector nunca puede reservar a nombre de otro lector
    if (!isStaffRole(user.role) && parsed.readerId && parsed.readerId !== user.readerId) {
      throw new DomainRuleError('FORBIDDEN', 'Solo puede registrar reservas para su propia cuenta.', 403);
    }

    const created = await getRepository().createReservation(
      { readerId: targetReaderId, bookId: parsed.bookId, notes: parsed.notes || null },
      user
    );
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
