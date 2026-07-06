export const QUIRK_LEVELS = ['off', 'low', 'medium'];
export const RESPONSE_STYLES = ['direct', 'explainer', 'study', 'developer', 'professional'];
export const ANSWER_LENGTHS = ['short', 'balanced', 'detailed'];

export function getPersonalityProfile(settings = {}) {
  const enabled = settings.personalityEnabled !== false;
  const quirkLevel = QUIRK_LEVELS.includes(settings.quirkLevel) ? settings.quirkLevel : 'low';
  const responseStyle = RESPONSE_STYLES.includes(settings.responseStyle) ? settings.responseStyle : 'direct';
  const answerLength = ANSWER_LENGTHS.includes(settings.answerLength) ? settings.answerLength : 'balanced';
  return {
    enabled,
    quirkLevel: enabled ? quirkLevel : 'off',
    responseStyle,
    answerLength,
    voice: enabled
      ? 'Sharp, compact, lightly quirky, precise, grounded, calm under errors.'
      : 'Plain, direct, precise, grounded.',
    microcopy: microcopyFor(enabled ? quirkLevel : 'off')
  };
}

function microcopyFor(level) {
  if (level === 'medium') {
    return {
      loading: 'reading this bit...',
      thinking: 'checking the text...',
      insufficient: 'not enough in the selected text to answer safely.',
      error: 'something slipped. retry?',
      copied: 'copied. neat.',
      regenerating: 'second pass...'
    };
  }
  if (level === 'low') {
    return {
      loading: 'reading...',
      thinking: 'checking...',
      insufficient: 'not enough selected context.',
      error: 'try again?',
      copied: 'copied.',
      regenerating: 'retrying...'
    };
  }
  return {
    loading: 'Loading',
    thinking: 'Thinking',
    insufficient: 'Insufficient selected context.',
    error: 'Try again.',
    copied: 'Copied.',
    regenerating: 'Regenerating.'
  };
}