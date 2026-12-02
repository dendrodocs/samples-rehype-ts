import type {Element, Root} from 'hast';
import {h} from 'hastscript';
import {fieldsOf, isPrivate, type AnalysisResult} from './analyze.js';
import {clientScript} from './client-script.js';
import type {DendroField, DendroType, MessageSummary} from './dendro-types.js';
import {byName, readableType, sentenceCase, serviceFromType, shortName, slug} from './text.js';

/**
 * Builds the complete HAST document before any Rehype plugins run.
 * This is the main composition point for changing page layout or adding sections.
 */
export function buildDocument(analysis: AnalysisResult, stylesheet: string): Root {
  return {
    type: 'root',
    children: [
      {type: 'doctype'},
      h('html', {lang: 'en'}, [
        h('head', [
          h('meta', {charset: 'utf-8'}),
          h('meta', {name: 'viewport', content: 'width=device-width, initial-scale=1'}),
          h('link', {rel: 'icon', href: 'data:,'}),
          h('title', 'Pitstop Generated Documentation'),
          h('style', stylesheet)
        ]),
        h('body', [
          h('header.hero', [
            h('p.eyebrow', 'DendroDocs Rehype TypeScript sample'),
            h('h1', 'Pitstop Generated Documentation'),
            h('p.lead', 'HTML documentation generated from DendroDocs intermediary JSON through a typed HAST tree and Rehype transforms.'),
            h('div.metrics', [
              metric(`${analysis.types.length}`, 'analyzed types'),
              metric(`${analysis.commandSummaries.length}`, 'command groups'),
              metric(`${analysis.eventSummaries.length}`, 'event groups'),
              metric(`${analysis.aggregates.length}`, 'aggregate roots')
            ])
          ]),
          h('div.shell', [
            h('aside.sidebar', [
              h('nav', {'aria-label': 'On this page', 'data-toc': true})
            ]),
            h('main', [
              h('section.panel', [
                h('h2', 'Overview'),
                h('div.toolbar', [
                  h('label.search', [
                    h('span', 'Filter'),
                    h('input', {
                      id: 'filter',
                      type: 'search',
                      'aria-describedby': 'filter-status',
                      placeholder: 'Search commands, events, services, or fields'
                    })
                  ]),
                  h('button.clear-filter', {id: 'clear-filter', type: 'button', hidden: true}, 'Clear filter'),
                  h('p.filter-status', {id: 'filter-status', 'aria-live': 'polite'})
                ]),
                h('div.signal-grid', [
                  signal('Commands with missing handlers', analysis.commandSummaries.filter((item) => item.unhandledDefinitions.length > 0).length),
                  signal('Duplicate message definitions', [...analysis.commands.values(), ...analysis.events.values()].filter((group) => group.length > 1).length),
                  signal('Payload type mismatches', [...analysis.commandSummaries, ...analysis.eventSummaries].filter((item) => item.fieldConflicts.length > 0).length),
                  signal('Undocumented payload fields', [...analysis.commandSummaries, ...analysis.eventSummaries].reduce((sum, item) => sum + item.missingFieldDocs, 0))
                ])
              ]),
              renderMessageSection(analysis, 'Commands', analysis.commandSummaries, 'command'),
              renderMessageSection(analysis, 'Events', analysis.eventSummaries, 'event'),
              renderAggregateSection(analysis)
            ])
          ]),
          h('script', clientScript())
        ])
      ])
    ]
  };
}

/**
 * Renders a top-level Commands or Events section from grouped message summaries.
 */
function renderMessageSection(analysis: AnalysisResult, title: string, summaries: MessageSummary[], kind: 'command' | 'event'): Element {
  return h('section.panel.catalog-section', {'data-section': true}, [
    h('h2', title),
    h('p.section-intro', kind === 'command'
      ? 'Commands represent requests to change the system. The flow shows methods that accept each command.'
      : 'Events record facts that happened. A message can be defined by more than one service.'),
    h('div.card-grid', summaries.map((summary) => renderMessageCard(analysis, summary, kind)))
  ]);
}

/**
 * Renders one command/event card with services, warnings, payload details, and flow metadata.
 */
function renderMessageCard(analysis: AnalysisResult, summary: MessageSummary, kind: 'command' | 'event'): Element {
  const warningNodes: Element[] = [];

  if (kind === 'command' && summary.unhandledDefinitions.length > 0) {
    warningNodes.push(h('p.warning', `No command handler was detected for: ${summary.unhandledDefinitions.map((type) => type.FullName).join(', ')}.`));
  }

  if (summary.fieldConflicts.length > 0) {
    warningNodes.push(h('p.warning', `Inconsistent payload field types: ${summary.fieldConflicts.join(', ')}.`));
  }

  return h('article.message-card', {'data-search': summary.searchText}, [
    h('div.card-head', [
      h('h3', sentenceCase(summary.name)),
      h('span.badge', kind)
    ]),
    h('div.badges', summary.services.map((service) => h('span.service', service))),
    h('p.card-subtitle', definitionLabel(summary.definitions)),
    ...warningNodes,
    h('h4', 'Payload'),
    renderFieldTable(analysis, summary.fields),
    kind === 'command' ? renderHandlerFlow(summary) : h('p.note', `${summary.definitions.length} service definition${summary.definitions.length === 1 ? '' : 's'} found.`)
  ]);
}

/**
 * Renders a payload table and links field types when the target type exists in the analyzed JSON.
 */
function renderFieldTable(analysis: AnalysisResult, fields: DendroField[]): Element {
  if (fields.length === 0) {
    return h('p.note', 'No payload fields detected.');
  }

  return h('table.payload', [
    h('thead', h('tr', [
      h('th', 'Property'),
      h('th', 'Type'),
      h('th', 'Description')
    ])),
    h('tbody', fields.map((field) => h('tr', [
      h('td', field.Name),
      h('td', linkKnownType(analysis, field.Type)),
      h('td', field.DocumentationComments?.Summary || '')
    ])))
  ]);
}

/**
 * Shows handler methods in a compact disclosure. Long method names stay readable
 * without taking over the message card.
 */
function renderHandlerFlow(summary: MessageSummary): Element {
  if (summary.handlers.length === 0) {
    return h('p.note', 'No handler methods were detected.');
  }

  return h('details.handler-flow', [
    h('summary', [
      h('span', `${summary.handlers.length} detected handler${summary.handlers.length === 1 ? '' : 's'}`),
      h('span.handler-hint', 'Show methods')
    ]),
    h('ol.handler-list', summary.handlers.map((handler) => h('li.handler-row', [
      h('div.handler-route', [
        h('span.route-service.source', handler.sourceService),
        h('span.arrow', '→'),
        h('span.route-service.target', serviceFromType(handler.type))
      ]),
      h('code.handler-method', `${shortName(handler.type.FullName)}.${handler.method.Name}`)
    ])))
  ]);
}

/**
 * Renders aggregate root cards using public properties and related analyzed types.
 */
function renderAggregateSection(analysis: AnalysisResult): Element {
  return h('section.panel.catalog-section', {'data-section': true}, [
    h('h2', 'Aggregates'),
    h('p.section-intro', 'Aggregate roots group domain state and the types they expose.'),
    h('div.card-grid', analysis.aggregates.map((aggregate) => h('article.message-card', {'data-search': `${aggregate.FullName} ${fieldsOf(aggregate).map((field) => field.Name).join(' ')}`}, [
      h('div.card-head', [
        h('h3', sentenceCase(shortName(aggregate.FullName))),
        h('span.badge', 'aggregate')
      ]),
      h('p.note', aggregate.FullName),
      h('h4', 'Public Properties'),
      renderFieldTable(analysis, (aggregate.Properties ?? []).filter((property) => !isPrivate(property)).sort(byName)),
      h('h4', 'Related Types'),
      renderRelatedTypes(analysis, aggregate)
    ])))
  ]);
}

/**
 * Lists analyzed types referenced by an aggregate's properties.
 */
function renderRelatedTypes(analysis: AnalysisResult, type: DendroType): Element {
  const related = (type.Properties ?? [])
    .map((property) => referencedType(analysis, property.Type))
    .filter((value): value is string => Boolean(value))
    .filter((value, index, list) => list.indexOf(value) === index)
    .sort();

  if (related.length === 0) {
    return h('p.note', 'No related analyzed types detected.');
  }

  return h('ul.related', related.map((name) => h('li', linkKnownType(analysis, name))));
}

function metric(value: string, label: string): Element {
  return h('div.metric', [
    h('strong', value),
    h('span', label)
  ]);
}

function signal(label: string, value: number): Element {
  return h('div.signal', [
    h('strong', String(value)),
    h('span', label)
  ]);
}

/** Gives readers a compact hint about the original analyzed type definitions. */
function definitionLabel(definitions: DendroType[]): string {
  const names = definitions.map((type) => type.FullName).sort();
  return `${names.length} definition${names.length === 1 ? '' : 's'}: ${names.join(', ')}`;
}

function referencedType(analysis: AnalysisResult, typeName = ''): string | null {
  if (analysis.typeByFullName.has(typeName)) {
    return typeName;
  }

  const generic = typeName.match(/<([^<>]+)>/);
  if (generic?.[1] && analysis.typeByFullName.has(generic[1])) {
    return generic[1];
  }

  return null;
}

/**
 * Renders a field type as a cross-link when that type was present in the analysis input.
 */
function linkKnownType(analysis: AnalysisResult, typeName: string): Element | string {
  const target = referencedType(analysis, typeName);
  if (!target) {
    return readableType(typeName);
  }

  return h('a', {href: `#${slug(sentenceCase(shortName(target)))}`, title: target}, readableType(typeName));
}
