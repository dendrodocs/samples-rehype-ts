/**
 * Documentation comments as currently needed by the sample.
 * Extend this when you want to render remarks, parameters, exceptions, or examples.
 */
export interface DocumentationComments {
  Summary?: string;
}

/**
 * Shared shape for fields and properties in the DendroDocs intermediary JSON.
 */
export interface DendroField {
  Type: string;
  Name: string;
  Modifiers?: number;
  DocumentationComments?: DocumentationComments;
}

/**
 * Method parameter shape used for lightweight handler detection.
 */
export interface DendroParameter {
  Type: string;
  Name: string;
}

/**
 * Method shape used by the sample to find message handlers.
 */
export interface DendroMethod {
  Name: string;
  Parameters?: DendroParameter[];
  ReturnType?: string;
  Modifiers?: number;
}

/**
 * Minimal TypeDescription subset used by this renderer.
 * It deliberately models only the fields this sample needs.
 */
export interface DendroType {
  FullName: string;
  Name?: string;
  BaseTypes?: string[];
  Fields?: DendroField[];
  Properties?: DendroField[];
  Methods?: DendroMethod[];
}

/**
 * A method that accepts a message type and can be shown as a possible handler.
 */
export interface HandlerMatch {
  messageType: DendroType;
  type: DendroType;
  method: DendroMethod;
  sourceService: string;
}

/**
 * View model for one grouped command or event card.
 */
export interface MessageSummary {
  name: string;
  definitions: DendroType[];
  fields: DendroField[];
  services: string[];
  handlers: HandlerMatch[];
  unhandledDefinitions: DendroType[];
  fieldConflicts: string[];
  missingFieldDocs: number;
  searchText: string;
}

/**
 * Heading metadata collected by the custom Rehype table-of-contents plugin.
 */
export interface Heading {
  id: string;
  text: string;
  rank: number;
}

