import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Save, Upload } from 'lucide-react';
import { z } from 'zod';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { getErrorMessage } from '../../lib/utils';
import { librarySettingsSchema } from '../../schemas/bibliogestSchemas';
import { catalogService } from '../../services/catalogService';
import { settingsAndAdminService } from '../../services/settingsAndAdminService';
import type { ReaderTypeConfig } from '../../types/bibliogest';
import { Card, PageHeader } from '../../components/ui/UiPrimitives';

type SettingsForm = z.infer<typeof librarySettingsSchema>;

const WEEK_DAYS = [
  { key: 'lunes', label: 'Lunes' },
  { key: 'martes', label: 'Martes' },
  { key: 'miercoles', label: 'Miércoles' },
  { key: 'jueves', label: 'Jueves' },
  { key: 'viernes', label: 'Viernes' },
  { key: 'sabado', label: 'Sábado' },
  { key: 'domingo', label: 'Domingo' },
];

export function SettingsPage() {
  const { refreshSettings } = useAuth();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [workingDays, setWorkingDays] = useState<string[]>([]);
  const [nonWorkingDaysText, setNonWorkingDaysText] = useState('');
  const [readerTypes, setReaderTypes] = useState<ReaderTypeConfig[]>([]);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const form = useForm<SettingsForm>({
    resolver: zodResolver(librarySettingsSchema),
  });

  useEffect(() => {
    settingsAndAdminService
      .getLibrarySettings()
      .then((s) => {
        form.reset({
          library_name: s.library_name,
          address: s.address,
          phone: s.phone,
          email: s.email,
          opening_hours: s.opening_hours,
          max_loans_per_reader: s.max_loans_per_reader,
          loan_duration_days: s.loan_duration_days,
          daily_fine_usd: Number(s.daily_fine_usd),
          reservation_pickup_days: s.reservation_pickup_days,
          loan_policies: s.loan_policies,
          email_notifications_enabled: s.email_notifications_enabled,
        });
        setLogoUrl(s.logo_url);
        setWorkingDays(s.working_days || []);
        setNonWorkingDaysText((s.non_working_days || []).join(', '));
        setReaderTypes(s.reader_types || []);
      })
      .catch((err) => showToast('Error al cargar configuración', 'error', getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const url = await catalogService.uploadMediaFile(file, 'logos');
      setLogoUrl(url);
      showToast('Logotipo subido a Supabase Storage', 'success');
    } catch (err) {
      showToast('Error al subir logotipo', 'error', getErrorMessage(err));
    } finally {
      setUploadingLogo(false);
    }
  };

  const toggleDay = (dayKey: string) => {
    setWorkingDays((prev) =>
      prev.includes(dayKey) ? prev.filter((d) => d !== dayKey) : [...prev, dayKey]
    );
  };

  const updateReaderTypeCfg = (idx: number, field: 'maxLoans' | 'loanDays', value: number) => {
    setReaderTypes((prev) =>
      prev.map((rt, i) => (i === idx ? { ...rt, [field]: Math.max(1, value || 1) } : rt))
    );
  };

  const onSubmit = async (values: SettingsForm) => {
    setSaving(true);
    try {
      const nonWorkingDays = nonWorkingDaysText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      await settingsAndAdminService.updateLibrarySettings({
        ...values,
        logo_url: logoUrl,
        working_days: workingDays,
        non_working_days: nonWorkingDays,
        reader_types: readerTypes,
      });

      await refreshSettings();
      showToast('Configuración de la biblioteca guardada', 'success');
    } catch (err) {
      showToast('Error al guardar configuración', 'error', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-biblio-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Configuración de la Biblioteca"
        description="Parámetros institucionales, horarios, días laborables, límites por tipo de lector y tarifas de multas en USD."
      />

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card className="p-6 space-y-4">
          <h2 className="text-base font-bold text-biblio-900">Identidad y Contacto</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nombre de la biblioteca *</label>
              <input type="text" {...form.register('library_name')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Logotipo institucional</label>
              <div className="flex items-center gap-3">
                {logoUrl && <img src={logoUrl} alt="Logo" className="h-10 w-10 rounded-lg object-cover border" />}
                <label className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 px-3.5 py-2 text-xs font-semibold cursor-pointer">
                  {uploadingLogo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  Subir logotipo
                  <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
                </label>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Dirección *</label>
              <input type="text" {...form.register('address')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Teléfono *</label>
              <input type="text" {...form.register('phone')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Correo electrónico *</label>
              <input type="email" {...form.register('email')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Horarios de atención *</label>
              <input type="text" {...form.register('opening_hours')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Días no laborables / Feriados (YYYY-MM-DD separados por coma)</label>
              <input
                type="text"
                value={nonWorkingDaysText}
                onChange={(e) => setNonWorkingDaysText(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">Días laborables</label>
            <div className="flex flex-wrap gap-2">
              {WEEK_DAYS.map((day) => {
                const active = workingDays.includes(day.key);
                return (
                  <button
                    key={day.key}
                    type="button"
                    onClick={() => toggleDay(day.key)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold border transition-colors ${
                      active ? 'bg-biblio-900 text-white border-biblio-900' : 'bg-white text-slate-600 border-slate-300'
                    }`}
                  >
                    {day.label}
                  </button>
                );
              })}
            </div>
          </div>
        </Card>

        <Card className="p-6 space-y-4">
          <h2 className="text-base font-bold text-biblio-900">Parámetros de Circulación y Multas</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Máx. préstamos general</label>
              <input type="number" {...form.register('max_loans_per_reader')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Duración préstamo (días)</label>
              <input type="number" {...form.register('loan_duration_days')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tarifa multa diaria (USD)</label>
              <input type="number" step="0.05" {...form.register('daily_fine_usd')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Días retiro de reservas</label>
              <input type="number" {...form.register('reservation_pickup_days')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase text-slate-500 mb-2">Límites configurables por tipo de lector</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {readerTypes.map((rt, idx) => (
                <div key={rt.key} className="rounded-xl border border-slate-200 p-3 bg-slate-50 space-y-2 text-xs">
                  <p className="font-bold text-biblio-900">{rt.label}</p>
                  <div>
                    <label className="block text-slate-600 mb-0.5">Máx. ejemplares</label>
                    <input
                      type="number"
                      min={1}
                      value={rt.maxLoans}
                      onChange={(e) => updateReaderTypeCfg(idx, 'maxLoans', Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-0.5">Días préstamo</label>
                    <input
                      type="number"
                      min={1}
                      value={rt.loanDays}
                      onChange={(e) => updateReaderTypeCfg(idx, 'loanDays', Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1 bg-white"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Políticas de préstamo *</label>
            <textarea rows={3} {...form.register('loan_policies')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
        </Card>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-biblio-900 hover:bg-biblio-800 text-white px-6 py-2.5 text-sm font-semibold disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Guardar Configuración
          </button>
        </div>
      </form>
    </div>
  );
}
