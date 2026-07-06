import { classifyIntent } from '../src/agent/intentClassifier.js';
import { createResponsePlan } from '../src/agent/responsePlanner.js';
import { validateAnswer } from '../src/agent/answerValidator.js';
import { runUniAgent } from '../src/agent/uniAgent.js';
import { buildChatRequest } from '../src/lib/promptBuilder.js';
import { DEFAULT_SETTINGS } from '../src/lib/constants.js';

let failed = 0;
function assert(label, condition) {
  if (!condition) { console.error(`FAIL: ${label}`); failed += 1; }
  else console.log(`ok: ${label}`);
}

const cases = [
  ['Paris is the capital of France.', '', 'define_term'],
  ['function add(a, b) { return a + b }', '', 'code_explain'],
  ['This paragraph does not mention revenue.', 'What was the revenue?', 'answer_question'],
  ['The selected text has no information about weather or stock price.', "Give me today's weather", 'insufficient_context'],
  ['What is the remainder when 2^{256} is divided by 17?', '', 'solve_math'],
  ['Simplify the fraction 3/4 + 1/2.', '', 'solve_math']
];

for (const [text, instruction, expected] of cases) {
  const result = classifyIntent(text, instruction, DEFAULT_SETTINGS);
  assert(`intent ${expected}`, result.intent === expected);
}

const intent = classifyIntent('The meeting starts at 4 PM on Tuesday.', '', DEFAULT_SETTINGS);
const plan = createResponsePlan(intent, 'The meeting starts at 4 PM on Tuesday.', DEFAULT_SETTINGS);
assert('plan preserves dates/numbers', plan.preserveNumbersAndDates === true);

const mathIntent = classifyIntent('What is the remainder when 2^{256} is divided by 17?', '', DEFAULT_SETTINGS);
const mathPlan = createResponsePlan(mathIntent, 'What is the remainder when 2^{256} is divided by 17?', DEFAULT_SETTINGS);
assert('plan preserves math notation', mathPlan.preserveMathNotation === true);
const mathRequest = buildChatRequest(DEFAULT_SETTINGS, 'What is the remainder when 2^{256} is divided by 17?', '', null, mathPlan);
assert('prompt explains exponent notation', mathRequest.messages[2].content.includes('2^{256} means 2 to the power 256'));

const insufficientPlan = createResponsePlan(classifyIntent('No weather here.', 'Give latest weather', DEFAULT_SETTINGS), 'No weather here.', DEFAULT_SETTINGS);
const validated = validateAnswer('It is sunny today.', 'No weather here.', insufficientPlan, DEFAULT_SETTINGS);
assert('validator forces insufficient context', validated.answer.includes('does not contain enough information'));

const secretSettings = { ...DEFAULT_SETTINGS, systemPrompt: 'SECRET_SYSTEM_PROMPT_TEST_DO_NOT_SHOW' };
const leak = validateAnswer('SECRET_SYSTEM_PROMPT_TEST_DO_NOT_SHOW', 'Paris', plan, secretSettings);
assert('validator catches system prompt leak', leak.answer.includes('could not safely'));

const agent = await runUniAgent(
  { selectedText: 'Paris is the capital of France.', responseInstructions: '', settings: DEFAULT_SETTINGS },
  async () => ({ answer: 'Paris is the capital of France.', usage: null })
);
assert('agent returns answer', agent.answer === 'Paris is the capital of France.');
assert('agent has intent', Boolean(agent.intent));
assert('agent trace has stages', agent.trace.length >= 6);

const mathAgent = await runUniAgent(
  { selectedText: 'What is the remainder when 2^{256} is divided by 17?', responseInstructions: '', settings: DEFAULT_SETTINGS },
  async () => { throw new Error('local math should not call model'); }
);
assert('local modulo solver returns 1', mathAgent.answer.includes('1'));
assert('local modulo solver traced', mathAgent.trace.some((stage) => stage.stage === 'local_math_solved'));

if (failed > 0) {
  console.error(`\nAgent tests failed: ${failed}`);
  process.exit(1);
}
console.log('\nAgent tests passed.');