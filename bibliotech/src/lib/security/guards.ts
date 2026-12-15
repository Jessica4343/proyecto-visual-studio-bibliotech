import { DomainRuleError } from '@/domain/rules';

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Valida que las peticiones mutadoras provengan del mismo origen (protección CSRF).
 */
export function assertSameOrigin(request: Request): void {
  const method = request.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return;

  const origin = request.headers.get('origin');
  if (!origin) return; // Clientes no-navegador / pruebas internas sin cabecera Origin

  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const host = forwardedHost || request.headers.get('host');
  if (!host) return;

  try {
    const originHost = new URL(origin).host;
    if (originHost.toLowerCase() !== host.toLowerCase()) {
      throw new DomainRuleError(
        'CSRF_ORIGIN_MISMATCH',
        'Solicitud bloqueada por protección contra falsificación de origen (CSRF).',
        403
      );
    }
  } catch (err) {
    if (err instanceof DomainRuleError) throw err;
    throw new DomainRuleError('INVALID_ORIGIN', 'Cabecera de origen inválida.', 403);
  }
}

/**
 * Inspecciona de forma recursiva un objeto JSON para bloquear intentos de
 * Prototype Pollution o inyección de scripts maliciosos.
 */
export function assertSafePayload(value: unknown, depth = 0): void {
  if (depth > 10) {
    throw new DomainRuleError('PAYLOAD_TOO_DEEP', 'Estructura de datos no permitida.', 400);
  }
  if (typeof value === 'string') {
    if (/<script\b|javascript:|vbscript:|on(?:error|load|click|mouseover)\s*=/i.test(value)) {
      throw new DomainRuleError(
        'MALICIOUS_INPUT_DETECTED',
        'Se detectó contenido potencialmente peligroso en la entrada.',
        400
      );
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) assertSafePayload(item, depth + 1);
    return;
  }
  if (value && typeof value === 'object') {
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (DANGEROUS_KEYS.has(key)) {
        throw new DomainRuleError('PROTOTYPE_POLLUTION_BLOCKED', 'Propiedad reservada no permitida.', 400);
      }
      assertSafePayload(val, depth + 1);
    }
  }
}

export async function parseSecureJson(request: Request): Promise<unknown> {
  assertSameOrigin(request);
  const raw = await request.text();
  if (raw.length > 100_000) {
    throw new DomainRuleError('PAYLOAD_TOO_LARGE', 'El tamaño de la solicitud supera el límite permitido.', 413);
  }
  if (!raw.trim()) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new DomainRuleError('INVALID_JSON', 'Formato JSON inválido.', 400);
  }
  assertSafePayload(parsed);
  return parsed;
}
