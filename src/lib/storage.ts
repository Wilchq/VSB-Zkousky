/**
 * Požádá prohlížeč o trvalé úložiště, aby data nemazal při nedostatku místa.
 * Volá se při každém startu, dokud úložiště trvalé není (opakovaná žádost nic nerozbije).
 */
export async function requestPersistentStorage(): Promise<void> {
  if (!navigator.storage?.persist) return;
  try {
    if (await navigator.storage.persisted()) return;
    await navigator.storage.persist();
  } catch {
    // prohlížeč žádost odmítl – nevadí
  }
}
