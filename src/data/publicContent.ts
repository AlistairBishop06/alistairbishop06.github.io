import overrides from './portfolio-overrides.json';

export function contentValue<T>(section: string, fallback: T): T {
  const values: Record<string, unknown> = overrides;
  return Object.hasOwn(values, section) ? values[section] as T : fallback;
}
