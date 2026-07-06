export const AGENT_STATES = {
  OBSERVE: 'observe',
  CLASSIFY: 'classify',
  PLAN: 'plan',
  PROMPT: 'prompt',
  GENERATE: 'generate',
  VALIDATE: 'validate',
  RENDER: 'render',
  ERROR: 'error'
};

export function createAgentTrace() {
  const stages = [];
  return {
    mark(stage) { stages.push({ stage, at: Date.now() }); },
    snapshot() { return stages.map((entry) => ({ ...entry })); }
  };
}