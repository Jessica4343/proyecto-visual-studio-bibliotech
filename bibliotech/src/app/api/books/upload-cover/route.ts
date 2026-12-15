import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { getServerSession } from '@/lib/auth/session';
import { assertPermission } from '@/lib/rbac/permissions';
import { isSupabaseConfigured } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { handleApiError } from '@/lib/http/api';

const ALLOWED_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};
const MAX_BYTES = 3 * 1024 * 1024;

export async function POST(request: Request) {
  try {
    const user = await getServerSession();
    assertPermission(user, 'catalog:write');

    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Debe adjuntar una imagen de portada.' }, { status: 400 });
    }

    const ext = ALLOWED_TYPES[file.type];
    if (!ext) {
      return NextResponse.json({ error: 'Formato inválido. Use JPG, PNG o WEBP.' }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: 'La imagen supera el tamaño máximo permitido (3 MB).' }, { status: 400 });
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const fileName = `cover-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.storage.from('book-covers').upload(fileName, bytes, {
        contentType: file.type,
        upsert: false,
      });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      const { data: pub } = supabase.storage.from('book-covers').getPublicUrl(fileName);
      return NextResponse.json({ url: pub.publicUrl }, { status: 201 });
    }

    if (process.env.VERCEL === '1') {
      const dataUri = `data:${file.type};base64,${bytes.toString('base64')}`;
      return NextResponse.json({ url: dataUri }, { status: 201 });
    }

    const dir = path.join(process.cwd(), 'public', 'uploads', 'covers');
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(path.join(dir, fileName), bytes);
    return NextResponse.json({ url: `/uploads/covers/${fileName}` }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
