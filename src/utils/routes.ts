import { SystemUser, TabType } from '../types';

export const LOGIN_PATH = '/login';

export const TAB_ROUTES: Record<TabType, string> = {
  inicio: '/inicio',
  terrenos: '/terrenos',
  propiedades: '/propiedades',
  clientes: '/clientes',
  ventas: '/ventas',
  pagos: '/pagos',
  usuarios: '/usuarios',
};

export const TAB_TITLES: Record<TabType, string> = {
  inicio: 'Inicio',
  terrenos: 'Terrenos y Urbanizaciones',
  propiedades: 'Propiedades',
  clientes: 'Mis Clientes',
  ventas: 'Mis Ventas',
  pagos: 'Mis Pagos',
  usuarios: 'Gestión de Usuarios',
};

export function normalizePathname(pathname: string): string {
  const cleaned = (pathname || '/').trim().toLowerCase().replace(/\/+$/, '');
  return cleaned || '/';
}

export function parseTabFromPathname(pathname: string): TabType | null {
  const normalized = normalizePathname(pathname);
  if (normalized === '/' || normalized === LOGIN_PATH) {
    return null;
  }

  const firstSegment = `/${normalized.split('/').filter(Boolean)[0] || ''}`;
  const matchedEntry = (Object.entries(TAB_ROUTES) as Array<[TabType, string]>).find(
    ([, route]) => route === firstSegment
  );
  return matchedEntry ? matchedEntry[0] : null;
}

export function canAccessTab(tab: TabType, user: SystemUser): boolean {
  if (!user.active) return false;
  const p = user.permissions;
  switch (tab) {
    case 'inicio':
      return true;
    case 'terrenos':
      return p.viewTerrenos;
    case 'propiedades':
      return p.viewPropiedades;
    case 'clientes':
      return p.viewClientes;
    case 'ventas':
      return p.viewVentas;
    case 'pagos':
      return p.viewPagos;
    case 'usuarios':
      return p.manageUsers;
    default:
      return false;
  }
}

export function getDefaultTabForUser(_user: SystemUser): TabType {
  return 'inicio';
}
