'use client';

import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Save, Settings } from 'lucide-react';
import { updateSettingsSchema } from '@/validators/schemas';
import { onDecimalOnlyInput, onDigitsOnlyInput, onLettersHyphenInput } from '@/lib/inputFilters';
import { LoadingState, ErrorBanner } from '@/components/ui/FeedbackStates';
import { useToast } from '@/components/ui/ToastProvider';
import { z } from 'zod';

type SettingsFormValues = z.input<typeof updateSettingsSchema>;

export default function SettingsAdminPage() {
  const { notify } = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SettingsFormValues>({
    resolver: zodResolver(updateSettingsSchema),
  });

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch('/api/settings');
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Error cargando configuración');
        reset(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [reset]);

  async function onSubmit(values: SettingsFormValues) {
    const res = await fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || 'No se pudo actualizar la configuración', 'error');
      return;
    }
    reset(data);
    notify('Parámetros globales guardados correctamente', 'success');
  }

  if (loading) return <LoadingState message="Cargando configuración..." />;
  if (error) return <ErrorBanner message={error} />;

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-biblio-navy p-2.5 text-biblio-sky">
          <Settings className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-biblio-ink">Configuración del Sistema</h1>
          <p className="text-sm text-biblio-muted">
            Parámetros de circulación, límites de préstamo, tarifa de multas y vigencia de reservas.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="card grid grid-cols-1 gap-5 p-6 sm:grid-cols-2" noValidate>
        <div className="sm:col-span-2">
          <label htmlFor="cfg-name" className="mb-1 block text-xs font-semibold text-biblio-ink">Nombre oficial de la biblioteca</label>
          <input id="cfg-name" type="text" onInput={onLettersHyphenInput} {...register('libraryName')} className="input-field" />
          {errors.libraryName && <p className="mt-1 text-xs text-red-600">{errors.libraryName.message}</p>}
        </div>

        <div>
          <label htmlFor="cfg-days" className="mb-1 block text-xs font-semibold text-biblio-ink">Días estándar de préstamo</label>
          <input id="cfg-days" type="text" inputMode="numeric" maxLength={2} onInput={onDigitsOnlyInput} {...register('loanDurationDays')} className="input-field" />
          {errors.loanDurationDays && <p className="mt-1 text-xs text-red-600">{errors.loanDurationDays.message}</p>}
        </div>

        <div>
          <label htmlFor="cfg-max-loans" className="mb-1 block text-xs font-semibold text-biblio-ink">Límite de préstamos simultáneos por lector</label>
          <input id="cfg-max-loans" type="text" inputMode="numeric" maxLength={2} onInput={onDigitsOnlyInput} {...register('maxActiveLoansPerReader')} className="input-field" />
          {errors.maxActiveLoansPerReader && <p className="mt-1 text-xs text-red-600">{errors.maxActiveLoansPerReader.message}</p>}
        </div>

        <div>
          <label htmlFor="cfg-max-ren" className="mb-1 block text-xs font-semibold text-biblio-ink">Máximo de renovaciones por préstamo</label>
          <input id="cfg-max-ren" type="text" inputMode="numeric" maxLength={2} onInput={onDigitsOnlyInput} {...register('maxRenewalsPerLoan')} className="input-field" />
          {errors.maxRenewalsPerLoan && <p className="mt-1 text-xs text-red-600">{errors.maxRenewalsPerLoan.message}</p>}
        </div>

        <div>
          <label htmlFor="cfg-ext" className="mb-1 block text-xs font-semibold text-biblio-ink">Días adicionales por renovación</label>
          <input id="cfg-ext" type="text" inputMode="numeric" maxLength={2} onInput={onDigitsOnlyInput} {...register('renewalExtensionDays')} className="input-field" />
          {errors.renewalExtensionDays && <p className="mt-1 text-xs text-red-600">{errors.renewalExtensionDays.message}</p>}
        </div>

        <div>
          <label htmlFor="cfg-rate" className="mb-1 block text-xs font-semibold text-biblio-ink">Tarifa diaria de multa (USD)</label>
          <input id="cfg-rate" type="text" inputMode="decimal" onInput={onDecimalOnlyInput} {...register('dailyFineRate')} className="input-field" />
          {errors.dailyFineRate && <p className="mt-1 text-xs text-red-600">{errors.dailyFineRate.message}</p>}
        </div>

        <div>
          <label htmlFor="cfg-hold" className="mb-1 block text-xs font-semibold text-biblio-ink">Días de vigencia para retirar reserva</label>
          <input id="cfg-hold" type="text" inputMode="numeric" maxLength={2} onInput={onDigitsOnlyInput} {...register('reservationHoldDays')} className="input-field" />
          {errors.reservationHoldDays && <p className="mt-1 text-xs text-red-600">{errors.reservationHoldDays.message}</p>}
        </div>

        <div className="flex justify-end border-t border-biblio-border pt-4 sm:col-span-2">
          <button type="submit" disabled={isSubmitting} className="btn-primary">
            <Save className="h-4 w-4" />
            {isSubmitting ? 'Guardando...' : 'Guardar parámetros'}
          </button>
        </div>
      </form>
    </div>
  );
}
