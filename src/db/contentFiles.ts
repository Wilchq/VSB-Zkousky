/**
 * Soubory ze složky content/ v repozitáři. Načítají se líně (každý jako samostatný chunk),
 * takže nejsou v hlavním balíčku, ale jsou v offline cache.
 */
export const contentFileLoaders: Record<string, () => Promise<string>> = import.meta.glob<string>('/content/*.json', {
  query: '?raw',
  import: 'default',
});
