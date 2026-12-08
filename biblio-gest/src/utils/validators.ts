/**
 * Validadores oficiales para Ecuador y normas bibliográficas (ISBN-10 / ISBN-13).
 */

export function validateEcuadorianCedula(cedula: string): { isValid: boolean; message?: string } {
  const clean = (cedula || '').trim().replace(/\D/g, '');
  if (!clean) {
    return { isValid: false, message: 'La cédula o identificación es obligatoria.' };
  }
  if (clean.length !== 10) {
    return { isValid: false, message: 'La cédula ecuatoriana debe tener exactamente 10 dígitos.' };
  }

  const province = parseInt(clean.substring(0, 2), 10);
  if ((province < 1 || province > 24) && province !== 30) {
    return { isValid: false, message: 'El código de provincia (primeros 2 dígitos) no es válido para Ecuador.' };
  }

  const thirdDigit = parseInt(clean.charAt(2), 10);
  if (thirdDigit >= 6) {
    return { isValid: false, message: 'El tercer dígito no corresponde a una persona natural.' };
  }

  const coefficients = [2, 1, 2, 1, 2, 1, 2, 1, 2];
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    let product = parseInt(clean.charAt(i), 10) * coefficients[i];
    if (product >= 10) product -= 9;
    sum += product;
  }

  const remainder = sum % 10;
  const verifier = remainder === 0 ? 0 : 10 - remainder;
  const actual = parseInt(clean.charAt(9), 10);

  if (verifier !== actual) {
    return { isValid: false, message: 'El dígito verificador de la cédula es incorrecto.' };
  }

  return { isValid: true };
}

/**
 * Permite cédula ecuatoriana (10 dígitos válidos) o pasaporte alfanumérico (6-20 caracteres) si se indica.
 */
export function validateIdentification(idValue: string): { isValid: boolean; message?: string } {
  const trimmed = (idValue || '').trim();
  if (!trimmed) {
    return { isValid: false, message: 'La identificación es obligatoria.' };
  }
  if (/^\d+$/.test(trimmed)) {
    return validateEcuadorianCedula(trimmed);
  }
  if (/^[A-Za-z0-9-]{6,20}$/.test(trimmed)) {
    return { isValid: true };
  }
  return {
    isValid: false,
    message: 'Ingresa una cédula ecuatoriana válida (10 dígitos) o pasaporte válido (6 a 20 caracteres).',
  };
}

/**
 * Valida formato ISBN-10 o ISBN-13 (con o sin guiones).
 */
export function validateIsbn(isbn: string): { isValid: boolean; normalized: string; message?: string } {
  const normalized = (isbn || '').replace(/[-\s]/g, '').toUpperCase();
  if (!normalized) {
    return { isValid: false, normalized, message: 'El ISBN es obligatorio.' };
  }

  if (normalized.length === 10) {
    if (!/^\d{9}[\dX]$/.test(normalized)) {
      return { isValid: false, normalized, message: 'Formato de ISBN-10 inválido.' };
    }
    let sum = 0;
    for (let i = 0; i < 9; i++) {
      sum += (10 - i) * parseInt(normalized.charAt(i), 10);
    }
    const last = normalized.charAt(9) === 'X' ? 10 : parseInt(normalized.charAt(9), 10);
    sum += last;
    if (sum % 11 !== 0) {
      return { isValid: false, normalized, message: 'El dígito de control del ISBN-10 no es válido.' };
    }
    return { isValid: true, normalized };
  }

  if (normalized.length === 13) {
    if (!/^(978|979)\d{10}$/.test(normalized)) {
      return { isValid: false, normalized, message: 'El ISBN-13 debe comenzar con 978 o 979 y tener 13 dígitos.' };
    }
    let sum = 0;
    for (let i = 0; i < 12; i++) {
      const weight = i % 2 === 0 ? 1 : 3;
      sum += parseInt(normalized.charAt(i), 10) * weight;
    }
    const check = (10 - (sum % 10)) % 10;
    if (check !== parseInt(normalized.charAt(12), 10)) {
      return { isValid: false, normalized, message: 'El dígito verificador del ISBN-13 es incorrecto.' };
    }
    return { isValid: true, normalized };
  }

  return { isValid: false, normalized, message: 'El ISBN debe tener 10 o 13 caracteres (sin contar guiones).' };
}
