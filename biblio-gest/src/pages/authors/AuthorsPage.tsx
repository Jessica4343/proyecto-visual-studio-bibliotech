import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Edit3, Loader2, Plus, Power, Search, UserCheck } from 'lucide-react';
import { z } from 'zod';
import { useToast } from '../../contexts/ToastContext';
import { getErrorMessage } from '../../lib/utils';
import { authorSchema } from '../../schemas/bibliogestSchemas';
import { catalogService } from '../../services/catalogService';
import type { Author } from '../../types/bibliogest';
import { Card, EmptyState, Modal, PageHeader, StatusBadge } from '../../components/ui/UiPrimitives';

type AuthorForm = z.infer<typeof authorSchema>;

export function AuthorsPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState<Author[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Author | null>(null);
  const [saving, setSaving] = useState(false);

  const form = useForm<AuthorForm>({
    resolver: zodResolver(authorSchema),
    defaultValues: { first_name: '', last_name: '', nationality: '', biography: '', is_active: true },
  });

  const loadData = async () => {
    setLoading(true);
    try {
      setItems(await catalogService.listAuthors());
    } catch (err) {
      showToast('Error al cargar autores', 'error', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filtered = items.filter((a) =>
    `${a.first_name} ${a.last_name} ${a.nationality || ''}`.toLowerCase().includes(search.trim().toLowerCase())
  );

  const openModal = (item?: Author) => {
    setEditing(item || null);
    form.reset({
      first_name: item?.first_name || '',
      last_name: item?.last_name || '',
      nationality: item?.nationality || '',
      biography: item?.biography || '',
      is_active: item?.is_active ?? true,
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: AuthorForm) => {
    setSaving(true);
    try {
      await catalogService.upsertAuthor({
        id: editing?.id,
        first_name: values.first_name,
        last_name: values.last_name,
        nationality: values.nationality || undefined,
        biography: values.biography || undefined,
        is_active: values.is_active,
      });
      showToast(editing ? 'Autor actualizado' : 'Autor registrado', 'success');
      setModalOpen(false);
      await loadData();
    } catch (err) {
      showToast('Error al guardar autor', 'error', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (item: Author) => {
    try {
      await catalogService.toggleAuthorActive(item.id, !item.is_active);
      showToast(item.is_active ? 'Autor desactivado' : 'Autor activado', 'info');
      await loadData();
    } catch (err) {
      showToast('Error al actualizar estado', 'error', getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Autores"
        description="Registro de escritores e investigadores asociados al catálogo."
        actions={
          <button
            type="button"
            onClick={() => openModal()}
            className="inline-flex items-center gap-2 rounded-xl bg-biblio-900 hover:bg-biblio-800 text-white px-4 py-2.5 text-sm font-semibold"
          >
            <Plus className="h-4 w-4" /> Nuevo Autor
          </button>
        }
      />

      <Card className="p-4">
        <div className="relative max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar autor por nombre o nacionalidad..."
            className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2 text-sm"
          />
        </div>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="h-7 w-7 animate-spin text-biblio-600" /></div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={<UserCheck className="h-7 w-7" />} title="Sin autores" description="Registra autores para vincularlos con libros." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Nombre Completo</th>
                  <th className="px-4 py-3">Nacionalidad</th>
                  <th className="px-4 py-3">Biografía</th>
                  <th className="px-4 py-3 text-center">Estado</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-biblio-900">{a.first_name} {a.last_name}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{a.nationality || '-'}</td>
                    <td className="px-4 py-3 text-xs text-slate-600 max-w-md truncate">{a.biography || '-'}</td>
                    <td className="px-4 py-3 text-center">
                      <StatusBadge label={a.is_active ? 'Activo' : 'Inactivo'} variant={a.is_active ? 'success' : 'neutral'} />
                    </td>
                    <td className="px-4 py-3 text-right space-x-1">
                      <button type="button" onClick={() => openModal(a)} className="rounded-lg p-1.5 text-slate-600 hover:bg-sky-50 hover:text-biblio-700" title="Editar">
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => toggleActive(a)} className="rounded-lg p-1.5 text-slate-600 hover:bg-amber-50 hover:text-amber-700" title="Activar/Desactivar">
                        <Power className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Editar Autor' : 'Nuevo Autor'}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nombres *</label>
              <input type="text" {...form.register('first_name')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              {form.formState.errors.first_name && <p className="text-xs text-rose-600 mt-1">{form.formState.errors.first_name.message}</p>}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Apellidos *</label>
              <input type="text" {...form.register('last_name')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              {form.formState.errors.last_name && <p className="text-xs text-rose-600 mt-1">{form.formState.errors.last_name.message}</p>}
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nacionalidad (opcional)</label>
            <input type="text" {...form.register('nationality')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Biografía (opcional)</label>
            <textarea rows={3} {...form.register('biography')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border px-4 py-2 text-xs font-semibold">Cancelar</button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-biblio-900 text-white px-4 py-2 text-xs font-semibold">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} Guardar
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
