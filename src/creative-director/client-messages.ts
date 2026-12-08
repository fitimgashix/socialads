// What the client sees. Every outcome gets a plain Albanian sentence and one
// clear next action, never an internal code. Internal details stay in logs.

import type { PlanResult, ProduceResult, VariantResult } from './pipeline.ts';
import type { Violation } from './rules.ts';

export type NextAction = 'answer_questions' | 'pick_concept' | 'review_and_approve' | 'wait_for_review' | 'edit_offer' | 'add_credits' | 'try_again';

export interface ClientMessage { title: string; body: string; action: NextAction; actionLabel: string }

const ACTION_LABEL: Record<NextAction, string> = {
  answer_questions: 'Përgjigju',
  pick_concept: 'Zgjidh idenë',
  review_and_approve: 'Shiko dhe mirato',
  wait_for_review: 'Në rregull',
  edit_offer: 'Rregullo ofertën',
  add_credits: 'Shiko kreditet',
  try_again: 'Provo përsëri',
};

const msg = (title: string, body: string, action: NextAction): ClientMessage => ({ title, body, action, actionLabel: ACTION_LABEL[action] });

/** Violation codes the client can fix themselves, in their words. Others are handled by the team. */
const FIXABLE: Record<string, string> = {
  price_not_approved: 'Një çmim nuk përputhet me katalogun. Kontrollo çmimin te oferta ose katalogu.',
  proof_not_in_context: 'Na mungojnë disa fakte për biznesin. Plotësoji te profili që reklamat të jenë më bindëse.',
};

export function planMessage(plan: PlanResult): ClientMessage {
  if (plan.status === 'needs_input') {
    const n = plan.brief.output.questions.length;
    return msg(n === 1 ? 'Na duhet një përgjigje' : `Na duhen ${n} përgjigje`, 'Që reklama të jetë e saktë, përgjigju shkurt. Shumicën mund ta zgjedhësh me një prekje.', 'answer_questions');
  }
  const review = plan.concepts.reviewRequired || plan.strategy.reviewRequired;
  return msg('3 ide për reklamën tënde', review
    ? 'Zgjidh atë që të pëlqen. Ekipi ynë do t\'i hedhë një sy para publikimit.'
    : 'Zgjidh atë që të pëlqen më shumë. Pamjen mund ta ndryshosh edhe pas zgjedhjes.', 'pick_concept');
}

export function produceMessage(res: ProduceResult, violations: Violation[] = []): ClientMessage {
  const ready = res.variants.filter((v: VariantResult) => v.status === 'passed' || v.status === 'template_fallback').length;
  if (res.variants.some((v) => v.status === 'budget_stopped')) {
    return msg('Kreditet për këtë punë mbaruan', ready > 0
      ? `U krijuan ${ready} versione para se të arrihej kufiri. Mund t'i shohësh tani ose të shtosh kredite për më shumë.`
      : 'Kufiri i kostos u arrit para se të krijohej ndonjë version. Shiko kreditet ose provo me më pak formate.', 'add_credits');
  }
  const fixable = violations.map((v) => FIXABLE[v.code]).filter(Boolean);
  if (fixable.length) return msg('Duhet një rregullim i vogël', [...new Set(fixable)].join(' '), 'edit_offer');
  if (res.approval === 'human' && ready === 0) return msg('Po e kontrollojmë', 'Versionet kanë nevojë për një kontroll nga ekipi ynë. Do të të njoftojmë sapo të jenë gati.', 'wait_for_review');
  if (ready === 0) return msg('Nuk dolën versione të mira', 'Asnjë version nuk kaloi kontrollin e cilësisë dhe nuk u publikua asgjë. Provo përsëri ose ndrysho pak përshkrimin.', 'try_again');
  return msg(ready === 1 ? '1 version është gati' : `${ready} versione janë gati`, res.approval === 'autopilot'
    ? 'Kaluan të gjitha kontrollet. Shiko dhe mirato atë që të pëlqen.'
    : 'Shiko versionet. Asgjë nuk publikohet pa miratimin tënd.', 'review_and_approve');
}
