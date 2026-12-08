import { NextResponse } from 'next/server';
import { getRepository } from '@/repositories';
import { getServerSession } from '@/lib/auth/session';
import { assertPermission } from '@/lib/rbac/permissions';
import { bookSchema } from '@/validators/schemas';
import { handleApiError } from '@/lib/http/api';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const book = await getRepository().getBookById(id);
    if (!book) {
      return NextResponse.json({ error: 'Libro no encontrado.' }, { status: 404 });
    }
    return NextResponse.json(book);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await getServerSession();
    assertPermission(user, 'catalog:write');
    const { id } = await context.params;
    const body = await request.json();
    const parsed = bookSchema.parse(body);
    const updated = await getRepository().updateBook(
      id,
      {
        isbn: parsed.isbn,
        title: parsed.title,
        subtitle: parsed.subtitle || null,
        categoryId: parsed.categoryId,
        authorIds: parsed.authorIds,
        publisher: parsed.publisher,
        publicationYear: parsed.publicationYear,
        language: parsed.language,
        pages: parsed.pages ?? null,
        edition: parsed.edition || null,
        description: parsed.description,
        coverUrl: parsed.coverUrl || null,
      },
      user
    );
    return NextResponse.json(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await getServerSession();
    assertPermission(user, 'catalog:write');
    const { id } = await context.params;
    await getRepository().deleteBook(id, user);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
