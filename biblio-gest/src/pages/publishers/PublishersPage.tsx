import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, Edit3, Loader2, Plus, Power, Search } from 'lucide-react';
import { z } from 'zod';
import { useToast } from '../../contexts/ToastContext';
import { getErrorMessage } from '../../lib/utils';
import { publisherSchema } from '../../schemas/bibliogestSchemas';
import { catalogService } from '../../services/catalogService';
import type { Publisher } from '../../types/bibliogest';
import { Card, EmptyState, Modal, PageHeader, StatusBadge } from '../../components/ui/UiPrimitives';

type PublisherForm = z.infer<typeof publisherSchema>;

export function PublishersPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState<Publisher[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Publisher | null>(null);
  const [saving, setSaving] = useState(false);

  const form = useForm<PublisherForm>({
    resolver: zodResolver(publisherSchema),
    defaultValues: { name: '', country: 'Ecuador', email: '', phone: '', address: '', is_active: true },
  });

  const loadData = async () => {
    setLoading(true);
    try {
      setItems(await catalogService.listPublishers());
    } catch (err) {
      showToast('Error al cargar editoriales', 'error', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filtered = items.filter((p) =>
    `${p.name} ${p.country}`.toLowerCase().includes(search.trim().toLowerCase())
  );

  const openModal = (item?: Publisher) => {
    setEditing(item || null);
    form.reset({
      name: item?.name || '',
      country: item?.country || 'Ecuador',
      email: item?.email || '',
      phone: item?.phone || '',
      address: item?.address || '',
      is_active: item?.is_active ?? true,
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: PublisherForm) => {
    setSaving(true);
    try {
      await catalogService.upsertPublisher({
        id: editing?.id,
        name: values.name,
        country: values.country,
        email: values.email || undefined,
        phone: values.phone || undefined,
        address: values.address || undefined,
        is_active: values.is_active,
      });
      showToast(editing ? 'Editorial actualizada' : 'Editorial registrada', 'success');
      setModalOpen(false);
      await loadData();
    } catch (err) {
      showToast('Error al guardar editorial', 'error', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (item: Publisher) => {
    try {
      await catalogService.togglePublisherActive(item.id, !item.is_active);
      showToast(item.is_active ? 'Editorial desactivada' : 'Editorial activada', 'info');
      await loadData();
    } catch (err) {
      showToast('Error al actualizar estado', 'error', getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Editoriales"
        description="Casas editoriales asociadas a los títulos de la biblioteca."
        actions={
          <button
            type="button"
            onClick={() => openModal()}
            className="inline-flex items-center gap-2 rounded-xl bg-biblio-900 hover:bg-biblio-800 text-white px-4 py-2.5 text-sm font-semibold"
          >
            <Plus className="h-4 w-4" /> Nueva Editorial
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
            placeholder="Buscar editorial o país..."
            className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2 text-sm"
          />
        </div>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="h-7 w-7 animate-spin text-biblio-600" /></div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={<Building2 className="h-7 w-7" />} title="Sin editoriales" description="Registra las editoriales del catálogo." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Nombre</th>
                  <th className="px-4 py-3">País</th>
                  <th className="px-4 py-3">Contacto</th>
                  <th className="px-4 py-3 text-center">Estado</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-biblio-900">{p.name}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{p.country}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {p.email || '-'} {p.phone ? `• ${p.phone}` : ''}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <StatusBadge label={p.is_active ? 'Activa' : 'Inactiva'} variant={p.is_active ? 'success' : 'neutral'} />
                    </td>
                    <td className="px-4 py-3 text-right space-x-1">
                      <button type="button" onClick={() => openModal(p)} className="rounded-lg p-1.5 text-slate-600 hover:bg-sky-50 hover:text-biblio-700" title="Editar">
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => toggleActive(p)} className="rounded-lg p-1.5 text-slate-600 hover:bg-amber-50 hover:text-amber-700" title="Activar/Desactivar">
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Editar Editorial' : 'Nueva Editorial'}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nombre *</label>
              <input type="text" {...form.register('name')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              {form.formState.errors.name && <p className="text-xs text-rose-600 mt-1">{form.formState.errors.name.message}</p>}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">País *</label>
              <input type="text" {...form.register('country')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              {form.formState.errors.country && <p className="text-xs text-rose-600 mt-1">{form.formState.errors.country.message}</p>}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Correo electrónico</label>
              <input type="email" {...form.register('email')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              {form.formState.errors.email && <p className="text-xs text-rose-600 mt-1">{form.formState.errors.email.message}</p>}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Teléfono</label>
              <input type="text" {...form.register('phone')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Dirección</label>
            <input type="text" {...form.register('address')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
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
