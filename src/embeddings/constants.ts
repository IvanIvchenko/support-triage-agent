/** Output size of the embedding models here. The vector table (migration 005) is created with the same number. */
export const EMBEDDING_DIMENSIONS = 384;
/** After the model fails to load or run, wait this long before trying again. */
export const RETRY_AFTER_FAILURE_MS = 60_000;

export const LOCAL_MODEL = 'Xenova/all-MiniLM-L6-v2';
