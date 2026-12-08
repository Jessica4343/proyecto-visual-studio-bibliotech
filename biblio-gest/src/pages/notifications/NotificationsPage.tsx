import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck, Info, Loader2, MailWarning } from 'lucide-react';
import { useToast } from '../../contexts/ToastContext';
import { emailIntegrationStatus } from '../../lib/supabase';
import { getErrorMessage } from '../../lib/utils';
import { settingsAndAdminService } from '../../services/settingsAndAdminService';
import type { NotificationItem } from '../../types/bibliogest';
import { formatDateTimeGuayaquil } from '../../utils/formatters';
import { Card, EmptyState, PageHeader, StatusBadge } from '../../components/ui/UiPrimitives';

export function NotificationsPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      setItems(await settingsAndAdminService.listNotifications());
    } catch (err) {
      showToast('Error al cargar notificaciones', 'error', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const markRead = async (id: string) => {
    try {
      await settingsAndAdminService.markNotificationRead(id);
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    } catch (err) {
      showToast('No se pudo actualizar la notificación', 'error', getErrorMessage(err));
    }
  };

  const markAllRead = async () => {
    const unreadIds = items.filter((n) => !n.is_read).map((n) => n.id);
    if (unreadIds.length === 0) return;
    try {
      await settingsAndAdminService.markAllNotificationsRead(unreadIds);
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
      showToast('Todas las notificaciones marcadas como leídas', 'success');
    } catch (err) {
      showToast('Error al marcar notificaciones', 'error', getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Centro de Notificaciones"
        description="Alertas internas de préstamos, vencimientos, reservas disponibles y multas pendientes."
        actions={
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <CheckCheck className="h-4 w-4" /> Marcar todas como leídas
          </button>
        }
      />

      {/* Estado transparente del envío de correo externo */}
      <Card className="p-4 border-sky-200 bg-sky-50/70">
        <div className="flex items-start gap-3 text-xs text-slate-700">
          {emailIntegrationStatus.configured ? (
            <Info className="h-5 w-5 text-biblio-600 shrink-0" />
          ) : (
            <MailWarning className="h-5 w-5 text-amber-600 shrink-0" />
          )}
          <div>
            <p className="font-semibold text-biblio-900">
              {emailIntegrationStatus.configured
                ? `Proveedor de correo configurado: ${emailIntegrationStatus.providerName}`
                : 'Integración de correo electrónico externo pendiente'}
            </p>
            <p className="mt-0.5 text-slate-600">
              {emailIntegrationStatus.configured
                ? 'Las alertas elegibles se despachan mediante el proveedor configurado.'
                : 'No se han configurado credenciales SMTP/Edge Function de envío externo; BiblioGest registra todas las notificaciones de forma real en la base de datos sin simular envíos de correo.'}
            </p>
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="h-7 w-7 animate-spin text-biblio-600" /></div>
        ) : items.length === 0 ? (
          <EmptyState icon={<Bell className="h-7 w-7" />} title="Sin notificaciones" description="Aquí aparecerán las alertas operativas de circulación y reservas." />
        ) : (
          <div className="divide-y divide-slate-100">
            {items.map((n) => (
              <div
                key={n.id}
                className={`p-4 flex items-start justify-between gap-4 ${n.is_read ? 'bg-white' : 'bg-sky-50/40'}`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-biblio-900">{n.title}</p>
                    {!n.is_read && <StatusBadge label="Nueva" variant="info" />}
                    <StatusBadge
                      label={n.email_status === 'enviado' ? 'Email enviado' : 'Solo alerta interna'}
                      variant="neutral"
                    />
                  </div>
                  <p className="text-xs text-slate-600">{n.message}</p>
                  <p className="text-[11px] text-slate-400">{formatDateTimeGuayaquil(n.created_at)}</p>
                </div>
                {!n.is_read && (
                  <button
                    type="button"
                    onClick={() => markRead(n.id)}
                    className="shrink-0 rounded-lg border px-2.5 py-1 text-xs font-semibold text-biblio-700 hover:bg-white"
                  >
                    Marcar leída
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
