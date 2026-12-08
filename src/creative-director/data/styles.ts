// Catalog of the 14 design styles. `nameSq` is shown to clients (plain words);
// `visual` is what phase D uses to build the design specification.

export type StyleId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;

export interface DesignStyle {
  id: StyleId;
  nameSq: string;
  technicalName: string;
  visual: string;
  caution: string | null;
  /** Available to every industry regardless of its profile (seasonal overlay). */
  universal?: boolean;
}

export const DESIGN_STYLES: readonly DesignStyle[] = [
  { id: 1, nameSq: 'I thjeshtë dhe i pastër', technicalName: 'Minimal', visual: 'Shumë hapësirë bosh, 1 ngjyrë kryesore, sans-serif, pak tekst', caution: null },
  { id: 2, nameSq: 'Ofertë që bie në sy', technicalName: 'Promo i fortë', visual: 'Çmim/zbritje e madhe, ngjyra të forta, CTA e dukshme', caution: 'Vetëm oferta të aprovuara' },
  { id: 3, nameSq: 'Elegant dhe i shtrenjtë', technicalName: 'Luksoz', visual: 'Sfond i errët, ar, serif elegante, hapësirë e madhe', caution: null },
  { id: 4, nameSq: 'Njerëz të vërtetë', technicalName: 'Lifestyle', visual: 'Njerëz në përdorim, dritë natyrale', caution: 'Leje për personat në foto' },
  { id: 5, nameSq: 'Ushqim që të hap oreksin', technicalName: 'Ushqim nga afër', visual: 'Plan i afërt, ngjyra të ngrohta, sfond i errët', caution: 'Ushqimi duhet të jetë i biznesit' },
  { id: 6, nameSq: 'Me vizatime', technicalName: 'Ilustrim i sheshtë', visual: 'Figura flat, ngjyra të pastra, pa foto', caution: null },
  { id: 7, nameSq: 'Serioz dhe i besueshëm', technicalName: 'Korporativ', visual: 'Blu, grid i qartë, shifra, ton serioz', caution: 'Shifrat vetëm nga konteksti' },
  { id: 8, nameSq: 'I gëzuar dhe plot ngjyra', technicalName: 'Lozonjar', visual: 'Ngjyra të forta, forma të rrumbullakta', caution: null },
  { id: 9, nameSq: 'Natyral', technicalName: 'Natyral / organik', visual: 'Tone toke, tekstura, gjelbërim', caution: '"Organik/eko" vetëm me prova' },
  { id: 10, nameSq: 'I fortë dhe teknik', technicalName: 'Industrial / teknik', visual: 'Gri e errët + portokalli/e verdhë, condensed sans', caution: null },
  { id: 11, nameSq: 'Si dikur', technicalName: 'Retro / vintage', visual: 'Ngjyra të zbehura, slab serif, teksturë letër', caution: null },
  { id: 12, nameSq: 'Si postim me telefon', technicalName: 'UGC', visual: 'Vertikal, titra mbi pamje, pamje e papërpunuar', caution: 'Mos e paraqit si vështrim real klienti' },
  { id: 13, nameSq: 'Para dhe pas', technicalName: 'Para / pas', visual: 'Dy pamje krah për krah me etiketa', caution: 'Meta e kufizon për shëndet, trup, lëkurë' },
  { id: 14, nameSq: 'Për festa', technicalName: 'Festiv / sezonal', visual: 'Motive sezonale mbi stilin bazë të markës', caution: 'I disponueshëm për çdo industri', universal: true },
] as const;

export function getStyle(id: number): DesignStyle | undefined {
  return DESIGN_STYLES.find((s) => s.id === id);
}
