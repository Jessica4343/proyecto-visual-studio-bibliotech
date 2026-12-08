-- ============================================================================
-- BIBLIOTECH — MIGRACIÓN 0004: SUPABASE STORAGE (PORTADAS DE LIBROS)
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'book-covers',
  'book-covers',
  TRUE,
  3145728, -- 3 MB
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "book_covers_public_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'book-covers');

CREATE POLICY "book_covers_staff_insert"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'book-covers' AND public.is_staff());

CREATE POLICY "book_covers_staff_update"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'book-covers' AND public.is_staff());

CREATE POLICY "book_covers_staff_delete"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'book-covers' AND public.is_staff());
