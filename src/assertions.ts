/**
 * Minimal smoke test used by npm run check.
 */
export function assertGeneratedOutput(value: string): void {
  const required = [
    'Pitstop Generated Documentation',
    'Commands',
    'Events',
    'Register Customer',
    'Customer Registered',
    'No command handler was detected',
    'Clear filter',
    'Showing all'
  ];

  for (const text of required) {
    if (!value.includes(text)) {
      throw new Error(`Generated HTML did not include expected text: ${text}`);
    }
  }
}
