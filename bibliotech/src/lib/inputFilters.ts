import type React from 'react';

export function filterLettersOnly(value: string): string {
  return value.replace(/[^A-Za-zÁÉÍÓÚáéíóúÑñÜü\s]/g, '');
}

export function filterAuthorName(value: string): string {
  return value.replace(/[^A-Za-zÁÉÍÓÚáéíóúÑñÜü.\s'-]/g, '');
}

export function filterLettersHyphen(value: string): string {
  return value.replace(/[^A-Za-zÁÉÍÓÚáéíóúÑñÜü\s—–-]/g, '');
}

export function filterPublisher(value: string): string {
  return value.replace(/[^A-Za-zÁÉÍÓÚáéíóúÑñÜü\s&.'-]/g, '');
}

export function filterDigitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

export function filterIsbn(value: string): string {
  return value.replace(/[^0-9-]/g, '');
}

export function filterDecimalOnly(value: string): string {
  const cleaned = value.replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  if (parts.length <= 1) return cleaned;
  const intPart = parts[0] ?? '';
  const decPart = parts.slice(1).join('').slice(0, 2);
  return `${intPart}.${decPart}`;
}

function applyFilter(
  e: React.FormEvent<HTMLInputElement>,
  filterFn: (v: string) => string
): void {
  const input = e.currentTarget;
  const filtered = filterFn(input.value);
  if (input.value !== filtered) {
    input.value = filtered;
  }
}

export function onLettersOnlyInput(e: React.FormEvent<HTMLInputElement>): void {
  applyFilter(e, filterLettersOnly);
}

export function onAuthorNameInput(e: React.FormEvent<HTMLInputElement>): void {
  applyFilter(e, filterAuthorName);
}

export function onLettersHyphenInput(e: React.FormEvent<HTMLInputElement>): void {
  applyFilter(e, filterLettersHyphen);
}

export function onPublisherInput(e: React.FormEvent<HTMLInputElement>): void {
  applyFilter(e, filterPublisher);
}

export function onDigitsOnlyInput(e: React.FormEvent<HTMLInputElement>): void {
  applyFilter(e, filterDigitsOnly);
}

export function onIsbnInput(e: React.FormEvent<HTMLInputElement>): void {
  applyFilter(e, filterIsbn);
}

export function onDecimalOnlyInput(e: React.FormEvent<HTMLInputElement>): void {
  applyFilter(e, filterDecimalOnly);
}
