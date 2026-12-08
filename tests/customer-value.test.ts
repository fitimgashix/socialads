// Customer-ease and retention features: tap-to-answer questions, learned style
// preferences, plain Albanian messages with one next action. Providers are MOCKS.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { briefQuestions, planConcepts, produceCreatives } from '../src/creative-director/pipeline.ts';
import { preferredLook, rankStyles, type StyleChoiceRecord } from '../src/creative-director/preferences.ts';
import { planMessage, produceMessage } from '../src/creative-director/client-messages.ts';
import { validatePhase, type PhaseABrief } from '../src/creative-director/schemas.ts';
import { ScriptedText, FakeImage, FakeRenderer, ctx, OK_A, OK_B, OK_C, OK_D, OK_E } from './mocks.ts';

const deps = (text: ScriptedText) => ({ text, image: new FakeImage(), renderer: new FakeRenderer(), variantsPerAsset: 1, maxRegenerations: 0 });
const NOW = new Date('2026-12-08T12:00:00Z');
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 86_400_000);

// ---- tap-to-answer questions ----------------------------------------------

test('brief questions come with tap options; options are bounded', () => {
  const a = { ...OK_A, questions: ['Deri kur vlen oferta?', 'Sa kushton pica?'], question_options: [['Vetëm sot', 'Deri të dielën']] };
  assert.equal(validatePhase('A', a).ok, true);
  assert.deepEqual(briefQuestions(a as PhaseABrief), [{ text: 'Deri kur vlen oferta?', options: ['Vetëm sot', 'Deri të dielën'] }, { text: 'Sa kushton pica?', options: [] }]);
  assert.equal(validatePhase('A', { ...a, question_options: [['a', 'b', 'c', 'd', 'e']] }).ok, false);
  assert.equal(validatePhase('A', { ...a, question_options: [['x'.repeat(41)]] }).ok, false);
});

test('invented prices inside answer options are sent back to the model', async () => {
  const bad = { ...OK_A, questions: ['Sa kushton pica e madhe?'], question_options: [['8 €', '9,50 €']] };
  const good = { ...OK_A, questions: ['Sa kushton pica e madhe?'], question_options: [[]] };
  const text = new ScriptedText({ A: [bad, good] });
  const plan = await planConcepts('Reklamë për picën e madhe', ctx(), deps(text));
  assert.equal(plan.status, 'needs_input');
  assert.equal(plan.brief.attempts, 2);
  assert.match(text.calls[1].user, /Shifra "8 €" nuk gjendet/);
});

test('approved prices are allowed as answer options', async () => {
  const a = { ...OK_A, questions: ['Cilin çmim të shfaqim?'], question_options: [['6,50 €']] };
  const plan = await planConcepts('x', ctx(), deps(new ScriptedText({ A: [a] })));
  assert.equal(plan.brief.attempts, 1);
});

// ---- learned preferences ----------------------------------------------------

test('no history: industry order (gastronomy 5, 2, 14) and the avoided style never appears', () => {
  const r = rankStyles(1, [], NOW);
  assert.deepEqual(r.slice(0, 3).map((s) => s.style_id), [5, 2, 14]);
  assert.ok(!r.some((s) => s.style_id === 7));
});

test('repeated picks move a style up; a single pick of a non-suggested style does not', () => {
  const once: StyleChoiceRecord[] = [{ style_id: 1, choice: 'picked', created_at: daysAgo(1) }];
  assert.ok(!rankStyles(1, once, NOW).some((s) => s.style_id === 1));
  const twice: StyleChoiceRecord[] = [...once, { style_id: 1, choice: 'picked', created_at: daysAgo(3) }, { style_id: 1, choice: 'picked', created_at: daysAgo(5) }];
  const r = rankStyles(1, twice, NOW);
  assert.equal(r[0].style_id, 1);
  assert.equal(r[0].reason, 'client_history');
});

test('rejections push a suggested style down; old choices fade', () => {
  const rejected: StyleChoiceRecord[] = [{ style_id: 5, choice: 'rejected', created_at: daysAgo(1) }, { style_id: 5, choice: 'rejected', created_at: daysAgo(2) }];
  assert.notEqual(rankStyles(1, rejected, NOW)[0].style_id, 5);
  const oldPicks: StyleChoiceRecord[] = [{ style_id: 14, choice: 'picked', created_at: daysAgo(400) }, { style_id: 14, choice: 'picked', created_at: daysAgo(410) }];
  assert.equal(rankStyles(1, oldPicks, NOW)[0].style_id, 5); // a year-old taste no longer leads
});

test('preferred look needs two picks and respects industry limits', () => {
  const one: StyleChoiceRecord[] = [{ style_id: 5, choice: 'picked', look: 'punchy', created_at: daysAgo(1) }];
  assert.equal(preferredLook(1, one, NOW), 'natural');
  const two = [...one, { style_id: 2, choice: 'picked' as const, look: 'punchy' as const, created_at: daysAgo(2) }];
  assert.equal(preferredLook(1, two, NOW), 'punchy');
  assert.equal(preferredLook(12, two, NOW), 'natural'); // punchy not offered to health
});

test('preferences reach the concept phase context', async () => {
  const history: StyleChoiceRecord[] = [1, 2, 3].map((d) => ({ style_id: 1, choice: 'picked', look: 'hybrid', created_at: new Date(Date.now() - d * 86_400_000) }));
  const text = new ScriptedText({ A: [OK_A], B: [OK_B], C: [OK_C] });
  await planConcepts('x', ctx({ styleHistory: history }), deps(text));
  const user = text.calls.find((c) => c.phase === 'C')!.user;
  assert.match(user, /"styles_in_order": \[\s*1,/);
  assert.match(user, /"look": "hybrid"/);
});

// ---- client messages --------------------------------------------------------

test('messages: questions, concepts, ready, budget, fixable price — always one action, never a code', async () => {
  const q = await planConcepts('x', ctx(), deps(new ScriptedText({ A: [{ ...OK_A, questions: ['Deri kur?'], question_options: [['Sot']] }] })));
  assert.equal(planMessage(q).action, 'answer_questions');
  assert.equal(planMessage(q).title, 'Na duhet një përgjigje');

  const text = new ScriptedText({ A: [OK_A], B: [OK_B], C: [OK_C], D: [OK_D], E: [OK_E] });
  const plan = await planConcepts('x', ctx(), deps(text));
  assert.equal(planMessage(plan).action, 'pick_concept');
  if (plan.status !== 'awaiting_choice') return;
  const res = await produceCreatives(plan, 0, ctx(), deps(text));
  const m = produceMessage(res);
  assert.equal(m.action, 'review_and_approve');
  assert.match(m.title, /^1 version është gati$/);

  const budget = produceMessage({ ...res, variants: [{ ...res.variants[0], status: 'budget_stopped' }] });
  assert.equal(budget.action, 'add_credits');
  const price = produceMessage(res, [{ code: 'price_not_approved', message: 'x' }]);
  assert.equal(price.action, 'edit_offer');
  for (const mm of [m, budget, price]) assert.doesNotMatch(mm.title + mm.body, /price_not_approved|budget_stopped|[A-Z_]{6,}/);
});
