import { isTestEnvironmentEnabled, TEST_PROJECT_ID } from '../src/config/environment';

describe('mobile Firebase environment', () => {
  it('allows the verified test project only in debug', () => {
    expect(isTestEnvironmentEnabled(true, TEST_PROJECT_ID)).toBe(true);
  });

  it.each([undefined, '', 'bomakvaryum-d98d2', 'other-test'])(
    'rejects unknown or live project %s',
    projectId => {
      expect(isTestEnvironmentEnabled(true, projectId)).toBe(false);
    },
  );

  it('rejects release builds even with a test project', () => {
    expect(isTestEnvironmentEnabled(false, TEST_PROJECT_ID)).toBe(false);
  });
});
