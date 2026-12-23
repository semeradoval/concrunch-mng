/**
 * Potvrzení nad seznamem akcí po uložení nebo zrušení akce.
 * created / draft = nová akce (US2), saved = úprava, kterou návštěvníci neuvidí jako změnu programu (US4),
 * updated / cancelled = změna zveřejněné akce, u které nabídneme aktualitu (US4, US5 → US6).
 */
export interface EventNotice {
  id: string;
  title: string;
  kind: 'created' | 'draft' | 'saved' | 'updated' | 'cancelled';
}

/** Stav navigace, kterým formulář akce předá potvrzení stránce Program. */
export interface EventNoticeState {
  eventNotice?: EventNotice;
}
