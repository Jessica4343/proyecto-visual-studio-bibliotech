import type { PermissionCode, RoleCode, SessionUser } from '@/types/models';
import { DomainRuleError } from '@/domain/rules';

export const ROLE_PERMISSIONS: Record<RoleCode, ReadonlyArray<PermissionCode>> = {
  ADMINISTRADOR: [
    'catalog:read',
    'catalog:write',
    'readers:read',
    'readers:write',
    'loans:manage',
    'reservations:manage',
    'reservations:self',
    'fines:read',
    'fines:collect',
    'reports:view',
    'audit:view',
    'settings:manage',
  ],
  BIBLIOTECARIO: [
    'catalog:read',
    'catalog:write',
    'readers:read',
    'readers:write',
    'loans:manage',
    'reservations:manage',
    'fines:read',
    'fines:collect',
    'reports:view',
  ],
  LECTOR: ['catalog:read', 'reservations:self'],
};

export function hasPermission(role: RoleCode, permission: PermissionCode): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function isStaffRole(role: RoleCode): boolean {
  return role === 'ADMINISTRADOR' || role === 'BIBLIOTECARIO';
}

export function isAdminRole(role: RoleCode): boolean {
  return role === 'ADMINISTRADOR';
}

export function assertAuthenticated(user: SessionUser | null): asserts user is SessionUser {
  if (!user) {
    throw new DomainRuleError('UNAUTHORIZED', 'Debe iniciar sesión para realizar esta operación.', 401);
  }
  if (!user.isActive) {
    throw new DomainRuleError('ACCOUNT_INACTIVE', 'Su cuenta se encuentra desactivada.', 403);
  }
}

export function assertPermission(user: SessionUser | null, permission: PermissionCode): asserts user is SessionUser {
  assertAuthenticated(user);
  if (!hasPermission(user.role, permission)) {
    throw new DomainRuleError(
      'FORBIDDEN',
      'No cuenta con permisos suficientes para ejecutar esta acción.',
      403
    );
  }
}
