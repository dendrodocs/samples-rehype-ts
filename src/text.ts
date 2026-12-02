import type {DendroType} from './dendro-types.js';

export function byName<T extends {Name?: string; FullName?: string}>(left: T, right: T): number {
  return (left.Name ?? shortName(left.FullName)).localeCompare(right.Name ?? shortName(right.FullName));
}

export function shortName(fullName = ''): string {
  return fullName.split('.').at(-1) ?? fullName;
}

export function namespaceOf(fullName = ''): string {
  return fullName.split('.').slice(0, -1).join('.');
}

export function sentenceCase(value = ''): string {
  return value
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();
}

export function readableType(typeName = ''): string {
  return typeName
    .replaceAll('System.', '')
    .replaceAll('Collections.Generic.', '')
    .replaceAll('Pitstop.', '');
}

export function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function serviceFromType(type: DendroType): string {
  const knownServiceNames = [
    'CustomerManagementAPI',
    'VehicleManagement',
    'WorkshopManagementAPI',
    'WorkshopManagementEventHandler',
    'InvoiceService',
    'NotificationService',
    'TimeService',
    'AuditlogService',
    'WebApp'
  ];

  const namespace = namespaceOf(type.FullName);
  const match = knownServiceNames.find((serviceName) => namespace.includes(serviceName));
  return sentenceCase(match ?? namespace.split('.').at(-2) ?? namespace);
}

