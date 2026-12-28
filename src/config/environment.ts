export const TEST_PROJECT_ID = 'bomakvaryum-test';

export function isTestEnvironmentEnabled(
  isDebug: boolean,
  projectId: string | undefined,
): boolean {
  return isDebug && projectId === TEST_PROJECT_ID;
}
