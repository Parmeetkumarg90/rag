export function parseCleanJson<T>(rawJsonString: string): T {
  const cleanJson = rawJsonString
    .replace(/```json/g, '')
    .replace(/```/g, '')
    .trim();
  return JSON.parse(cleanJson) as T;
}

