import { NextResponse } from 'next/server';
import { getRepository } from '@/repositories';
import { getServerSession } from '@/lib/auth/session';
import { assertAuthenticated, assertPermission } from '@/lib/rbac/permissions';
import { bookSchema } from '@/validators/schemas';
import { handleApiError } from '@/lib/http/api';
import { parseSecureJson } from '@/lib/security/guards';

export async function GET(request: Request) {
  try {
    const user = await getServerSession();
    assertAuthenticated(user);
    const { searchParams } = new URL(request.url);
    const sortByParam = searchParams.get('sortBy');
    const sortBy =
      sortByParam === 'publicationYear' || sortByParam === 'createdAt' ? sortByParam : 'title';
    const sortDir = searchParams.get('sortDir') === 'desc' ? 'desc' : 'asc';

    const result = await getRepository().listBooks({
      search: searchParams.get('search') ?? undefined,
      categoryId: searchParams.get('categoryId') ?? undefined,
      authorId: searchParams.get('authorId') ?? undefined,
      availableOnly: searchParams.get('availableOnly') === 'true',
      sortBy,
      sortDir,
      page: Number(searchParams.get('page') ?? 1),
      pageSize: Number(searchParams.get('pageSize') ?? 12),
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getServerSession();
    assertPermission(user, 'catalog:write');
    const body = await parseSecureJson(request);
    const parsed = bookSchema.parse(body);
    const created = await getRepository().createBook(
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
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
