// The 25 industry profiles. Each profile enters the context of every phase.
// It is a starting point: after a few campaigns the business's own results win.

import type { StyleId } from './styles.ts';

export type RiskLevel = 'low' | 'medium' | 'high';

export interface IndustryProfile {
  id: number;
  nameSq: string;
  risk: RiskLevel;
  suggestedStyles: [StyleId, StyleId, StyleId];
  avoidStyle: StyleId;
  typicalObjective: string;
  hooks: string;
  proof: string;
  cta: string;
  caution: string;
}

const p = (
  id: number, nameSq: string, risk: RiskLevel, suggestedStyles: [StyleId, StyleId, StyleId], avoidStyle: StyleId,
  typicalObjective: string, hooks: string, proof: string, cta: string, caution: string,
): IndustryProfile => ({ id, nameSq, risk, suggestedStyles, avoidStyle, typicalObjective, hooks, proof, cta, caution });

export const INDUSTRY_PROFILES: readonly IndustryProfile[] = [
  p(1, 'Gastronomi dhe ushqim', 'low', [5, 2, 14], 7, 'Porosi, rezervime', 'Pamja e ushqimit, oferta e ditës', 'Foto reale, vështrime të vërteta', 'Porosit, Rezervo', 'Ushqimi duhet të jetë i biznesit'),
  p(2, 'Automjete dhe servise', 'low', [10, 13, 2], 8, 'Termine', 'Problem (defekt), sezoni i gomave', 'Garanci, video e punës', 'Rezervo terminin', 'Çmime vetëm të aprovuara'),
  p(3, 'Ndërtimtari dhe renovim', 'low', [10, 13, 7], 8, 'Kërkesa për ofertë', 'Para/pas, projekt i përfunduar', 'Projekte reale', 'Kërko ofertë', 'Para/pas vetëm nga punë reale'),
  p(4, 'Instalime teknike', 'low', [10, 7, 2], 3, 'Kontakte urgjente/sezonale', 'Problem sezonal', 'Certifikime, kohë reagimi', 'Thirr tani', 'Pa kursime të paprovuara'),
  p(5, 'Higjienë dhe pastrim', 'low', [13, 1, 2], 3, 'Rezervime', 'Para/pas', 'Rezultate të dukshme', 'Rezervo', 'Foto nga punë reale'),
  p(6, 'Mobilieri dhe interier', 'low', [1, 3, 4], 8, 'Vizita, kërkesa', 'Ambient i përfunduar', 'Projekte, garanci', 'Shiko katalogun', 'Çmime vetëm nga katalogu'),
  p(7, 'Mjeshtëri dhe prodhim', 'low', [10, 7, 12], 8, 'Kërkesa B2B', 'Procesi, saktësia', 'Video e prodhimit', 'Kërko ofertë', 'Pa emra klientësh pa leje'),
  p(8, 'Bukuri dhe kujdes personal', 'medium', [4, 3, 12], 10, 'Rezervime', 'Transformim, trend', 'Punë reale, licenca', 'Rezervo terminin', 'Kufizime për para/pas të trupit dhe lëkurës'),
  p(9, 'Modë dhe tekstil', 'low', [4, 12, 2], 7, 'Shitje', 'Koleksion i ri', 'Produkti i veshur', 'Bli tani', 'Pa mungesë stoku të shpikur'),
  p(10, 'Tregti dhe shitje', 'low', [2, 1, 14], 11, 'Vizita, shitje', 'Oferta, çmimi', 'Kushte të qarta', 'Bli, Na gjej', 'Kushtet e ofertës të plota'),
  p(11, 'Teknologji dhe elektronikë', 'low', [1, 2, 6], 9, 'Shitje', 'Funksioni, krahasimi', 'Specifikime, garanci', 'Porosit', 'Krahasime vetëm me fakte'),
  p(12, 'Shëndet dhe mirëqenie', 'high', [1, 7, 9], 13, 'Termine', 'Shqetësimi, qetësimi', 'Licenca, staf', 'Rezervo vizitën', 'Pa pretendime shërimi, pa para/pas, pa promo agresive'),
  p(13, 'Sport dhe rekreacion', 'medium', [4, 12, 2], 3, 'Anëtarësime', 'Sfidë, komunitet', 'Programi, trajnerët', 'Provo, Regjistrohu', 'Pa premtime për trupin'),
  p(14, 'Turizëm dhe hoteleri', 'low', [4, 3, 14], 10, 'Rezervime', 'Destinacioni, përvoja', 'Foto reale', 'Rezervo', 'Çmime me kushte; sezoni i diasporës'),
  p(15, 'Transport dhe logjistikë', 'low', [7, 10, 1], 8, 'Kontakte B2B', 'Shpejtësi, besueshmëri', 'Flota, mbulimi', 'Kërko ofertë', 'Pa afate të paprovuara'),
  p(16, 'Bujqësi dhe blegtori', 'low', [9, 12, 7], 3, 'Shitje direkte', 'Origjina, freskësia', 'Ferma reale', 'Porosit', '"Organik" vetëm me certifikatë'),
  p(17, 'Patundshmëri', 'medium', [3, 1, 7], 8, 'Kontakte, vizita', 'Lokacioni, pamja', 'Plani, foto reale', 'Cakto vizitën', 'Mund të jetë kategori e veçantë te Meta'),
  p(18, 'Shërbime profesionale', 'medium', [7, 1, 6], 8, 'Kontakte', 'Problemi i klientit', 'Ekspertizë, certifikime', 'Rezervo konsultë', 'Pa rezultate të garantuara'),
  p(19, 'Edukim dhe trajnime', 'low', [6, 4, 2], 3, 'Regjistrime', 'Aftësia që fitohet', 'Programi, certifikata', 'Regjistrohu', 'Pa premtime pune ose page'),
  p(20, 'Evente dhe argëtim', 'low', [8, 14, 12], 7, 'Bileta', 'Atmosfera, data', 'Evente të kaluara', 'Bli biletën', 'Afate vetëm reale'),
  p(21, 'Shërbime shtëpiake', 'low', [13, 1, 2], 3, 'Rezervime', 'Problem i shpejtë', 'Kohë reagimi, garanci', 'Thirr, Rezervo', 'Çmime vetëm të aprovuara'),
  p(22, 'E-commerce', 'low', [2, 12, 14], 11, 'Shitje', 'Produkti në përdorim', 'Vështrime reale, kthim i lehtë', 'Bli tani', 'Pa urgjencë të shpikur'),
  p(23, 'Shërbime për kafshët', 'medium', [8, 4, 12], 10, 'Rezervime, shitje', 'Kafsha, kujdesi', 'Veterinerë të licencuar', 'Rezervo', 'Pa pretendime shëndetësore'),
  p(24, 'Energji dhe mjedis', 'medium', [9, 7, 6], 8, 'Kërkesa', 'Kursimi, pavarësia', 'Projekte, certifikime', 'Kërko vlerësim', 'Kursime vetëm me llogaritje të provuara'),
  p(25, 'Art dhe zejtari', 'low', [11, 9, 12], 2, 'Shitje, porosi', 'Puna me dorë, historia', 'Procesi, artisti', 'Shiko punimet', 'Pa "autentik" pa prova'),
] as const;

export function getIndustry(id: number): IndustryProfile | undefined {
  return INDUSTRY_PROFILES.find((i) => i.id === id);
}
