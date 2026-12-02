import type {DendroField, DendroMethod, DendroType, HandlerMatch, MessageSummary} from './dendro-types.js';
import {byName, serviceFromType, shortName} from './text.js';

const COMMAND_BASE = 'Pitstop.Infrastructure.Messaging.Command';
const EVENT_BASE = 'Pitstop.Infrastructure.Messaging.Event';
const AGGREGATE_BASE = 'Pitstop.WorkshopManagementAPI.Domain.Core.AggregateRoot<';
const PRIVATE = 1 << 2;

export interface AnalysisResult {
  types: DendroType[];
  typeByFullName: Map<string, DendroType>;
  commands: Map<string, DendroType[]>;
  events: Map<string, DendroType[]>;
  aggregates: DendroType[];
  commandSummaries: MessageSummary[];
  eventSummaries: MessageSummary[];
}

export function analyzeTypes(types: DendroType[]): AnalysisResult {
  populateInheritedBaseTypes(types);
  populateInheritedMembers(types);

  const typeByFullName = new Map(types.map((type) => [type.FullName, type]));
  const commands = groupByName(types.filter((type) => implementsType(type, COMMAND_BASE)));
  const events = groupByName(types.filter((type) => implementsType(type, EVENT_BASE)));
  const aggregates = types
    .filter((type) => (type.BaseTypes ?? []).some((baseType) => baseType.startsWith(AGGREGATE_BASE)))
    .sort(byName);

  return {
    types,
    typeByFullName,
    commands,
    events,
    aggregates,
    commandSummaries: [...commands.values()].map((group) => messageSummary(group, types)),
    eventSummaries: [...events.values()].map((group) => messageSummary(group, types))
  };
}

export function fieldsOf(type: DendroType): DendroField[] {
  return [...(type.Fields ?? []), ...(type.Properties ?? [])];
}

export function isPrivate(member: {Modifiers?: number}): boolean {
  return ((member.Modifiers ?? 0) & PRIVATE) === PRIVATE;
}

/**
 * Converts all type definitions for a message name into the view model used by the renderer.
 */
function messageSummary(group: DendroType[], allTypes: DendroType[]): MessageSummary {
  const name = shortName(group[0]?.FullName);
  const fields = uniqueFields(group.flatMap(fieldsOf)).sort(byName);
  const services = [...new Set(group.map(serviceFromType))].sort();
  const handlers = findHandlers(group, allTypes);
  const handledTypes = new Set(handlers.map((handler) => handler.messageType.FullName));
  const unhandledDefinitions = group.filter((type) => !handledTypes.has(type.FullName));
  const fieldConflicts = conflictingFieldNames(group.flatMap(fieldsOf));
  const missingFieldDocs = fields.filter((field) => !field.DocumentationComments?.Summary).length;

  return {
    name,
    definitions: group,
    fields,
    services,
    handlers,
    unhandledDefinitions,
    fieldConflicts,
    missingFieldDocs,
    searchText: [
      name,
      ...services,
      ...fields.flatMap((field) => [field.Name, field.Type]),
      ...handlers.map((handler) => handler.type.FullName)
    ].join(' ').toLowerCase()
  };
}

/**
 * Finds methods with parameters matching one of the concrete command/event types.
 * This creates a useful first-pass "who handles this message" signal without domain-specific code.
 */
function findHandlers(messageTypes: DendroType[], allTypes: DendroType[]): HandlerMatch[] {
  const names = new Set(messageTypes.map((type) => type.FullName));
  const sourceServices = new Map(messageTypes.map((type) => [type.FullName, serviceFromType(type)]));
  const handlers: HandlerMatch[] = [];

  for (const type of allTypes) {
    for (const method of type.Methods ?? []) {
      for (const parameter of method.Parameters ?? []) {
        if (names.has(parameter.Type)) {
          const messageType = messageTypes.find((candidate) => candidate.FullName === parameter.Type);

          if (messageType) {
            handlers.push({
              messageType,
              type,
              method,
              sourceService: sourceServices.get(parameter.Type) ?? 'Unknown source'
            });
          }
        }
      }
    }
  }

  return handlers;
}

/**
 * Adds transitive base types in-place so queries can match indirect inheritance.
 */
function populateInheritedBaseTypes(allTypes: DendroType[]): void {
  const map = new Map(allTypes.map((type) => [type.FullName, type]));

  function visit(type: DendroType, seen = new Set<string>()): string[] {
    for (const baseType of [...(type.BaseTypes ?? [])]) {
      if (seen.has(baseType)) continue;
      seen.add(baseType);

      const base = map.get(baseType);
      if (!base) continue;

      for (const inherited of visit(base, seen)) {
        if (!type.BaseTypes?.includes(inherited)) {
          type.BaseTypes?.push(inherited);
        }
      }
    }

    return type.BaseTypes ?? [];
  }

  for (const type of allTypes) {
    type.BaseTypes ??= [];
    visit(type);
  }
}

/**
 * Copies non-private inherited members onto derived types for the sample renderer.
 */
function populateInheritedMembers(allTypes: DendroType[]): void {
  const map = new Map(allTypes.map((type) => [type.FullName, type]));

  for (const type of allTypes) {
    for (const baseType of type.BaseTypes ?? []) {
      const base = map.get(baseType);
      if (!base) continue;

      inheritFields(type, 'Fields', base.Fields);
      inheritFields(type, 'Properties', base.Properties);
      inheritMethods(type, base.Methods);
    }
  }
}

/**
 * Copies inherited fields or properties while avoiding duplicate name/type pairs.
 */
function inheritFields(
  type: DendroType,
  propertyName: 'Fields' | 'Properties',
  inheritedItems: DendroField[] = []
): void {
  const target = type[propertyName] ?? (type[propertyName] = []);
  const existing = new Set(target.map(fieldKey));

  for (const item of inheritedItems.filter((candidate) => !isPrivate(candidate))) {
    const key = fieldKey(item);
    if (!existing.has(key)) {
      target.push(item);
      existing.add(key);
    }
  }
}

/** Copies inherited methods while avoiding duplicate method names. */
function inheritMethods(type: DendroType, inheritedItems: DendroMethod[] = []): void {
  const target = type.Methods ?? (type.Methods = []);
  const existing = new Set(target.map((method) => method.Name));

  for (const method of inheritedItems.filter((candidate) => !isPrivate(candidate))) {
    if (!existing.has(method.Name)) {
      target.push(method);
      existing.add(method.Name);
    }
  }
}

function fieldKey(field: DendroField): string {
  return `${field.Type}:${field.Name}`;
}

/**
 * Groups analyzed types by simple class name, matching the workshop command/event grouping.
 */
function groupByName(items: DendroType[]): Map<string, DendroType[]> {
  const groups = new Map<string, DendroType[]>();

  for (const item of items) {
    const name = shortName(item.FullName);
    const group = groups.get(name) ?? [];
    group.push(item);
    groups.set(name, group);
  }

  return new Map([...groups.entries()].sort(([a], [b]) => a.localeCompare(b)));
}

/**
 * Keeps one field for each name/type pair across duplicated message definitions.
 */
function uniqueFields(fields: DendroField[]): DendroField[] {
  const seen = new Set<string>();
  const result: DendroField[] = [];

  for (const field of fields) {
    const key = `${field.Type}:${field.Name}`;
    if (!seen.has(key)) {
      seen.add(key);
      result.push(field);
    }
  }

  return result;
}

/**
 * Finds payload fields that share a name but have different types across services.
 */
function conflictingFieldNames(fields: DendroField[]): string[] {
  const typeNames = new Map<string, Set<string>>();

  for (const field of fields) {
    const values = typeNames.get(field.Name) ?? new Set<string>();
    values.add(field.Type);
    typeNames.set(field.Name, values);
  }

  return [...typeNames.entries()]
    .filter(([, values]) => values.size > 1)
    .map(([name]) => name)
    .sort();
}

function implementsType(type: DendroType, fullName: string): boolean {
  return (type.BaseTypes ?? []).includes(fullName);
}
