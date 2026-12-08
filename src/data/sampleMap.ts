import type { ImportFile } from '../lib/import/format';
import { SAMPLE_SUBJECT_NAME } from './sample';

/**
 * Malá myšlenková mapa k „Ukázka – Biologie“ (formát verze 5, jen objekt „mapa“): pár uzlů navíc ke kostře
 * a vazby napříč okruhy. Načítá se přes plán sloučení po zápisu ukázkového předmětu (loadSampleData).
 */
export const SAMPLE_MAP: ImportFile = {
  verze: 5,
  predmet: SAMPLE_SUBJECT_NAME,
  okruhy: [],
  mapa: {
    uzly: [
      { id: 'chloroplast', nazev: 'Chloroplast', popis: 'Organela rostlin a řas, ve které probíhá fotosyntéza.', skupina: 'okruh:bunka' },
      { id: 'mitoza', nazev: 'Mitóza', popis: 'Dělení na dvě geneticky shodné dceřiné buňky.', skupina: 'okruh:bunka' },
      { id: 'meioza', nazev: 'Meióza', popis: 'Dělení na čtyři haploidní buňky – gamety.', skupina: 'okruh:bunka' },
      { id: 'dna', nazev: 'DNA', popis: 'Nese genetickou informaci; v eukaryotické buňce ji uchovává jádro.', skupina: 'okruh:genetika' },
      { id: 'alela', nazev: 'Alela', popis: 'Varianta genu. Hardyho–Weinbergův zákon počítá s frekvencemi alel v populaci.', skupina: 'okruh:genetika', odkaz: 'lekce:uk-genetika-l1' },
      { id: 'svetelna-faze', nazev: 'Světelná fáze', popis: 'V tylakoidech: fotolýza vody, vzniká ATP a NADPH, uvolňuje se kyslík.', skupina: 'okruh:fotosynteza', odkaz: 'lekce:uk-foto-l1#faze' },
      { id: 'calvinuv-cyklus', nazev: 'Calvinův cyklus', popis: 'Temnostní fáze ve stromatu: fixace CO₂ a vznik glukózy.', skupina: 'okruh:fotosynteza', odkaz: 'lekce:uk-foto-l1#faze' },
    ],
    vazby: [
      { z: 'okruh:bunka', do: 'chloroplast', typ: 'obsahuje', popis: 'zahrnuje' },
      { z: 'okruh:bunka', do: 'mitoza', typ: 'obsahuje', popis: 'zahrnuje' },
      { z: 'okruh:bunka', do: 'meioza', typ: 'obsahuje', popis: 'zahrnuje' },
      { z: 'mitoza', do: 'meioza', typ: 'protiklad', popis: 'dvě shodné buňky × čtyři gamety' },
      { z: 'okruh:genetika', do: 'dna', typ: 'obsahuje', popis: 'zahrnuje' },
      { z: 'dna', do: 'alela', typ: 'obsahuje', popis: 'nese geny a jejich varianty' },
      { z: 'dna', do: 'mitoza', typ: 'souvisi', popis: 'předává se beze změny při' },
      { z: 'okruh:fotosynteza', do: 'svetelna-faze', typ: 'obsahuje', popis: 'zahrnuje' },
      { z: 'okruh:fotosynteza', do: 'calvinuv-cyklus', typ: 'obsahuje', popis: 'zahrnuje' },
      { z: 'svetelna-faze', do: 'calvinuv-cyklus', typ: 'vede-k', popis: 'dodává ATP a NADPH pro' },
      { z: 'svetelna-faze', do: 'pojem:atp', typ: 'vede-k', popis: 'vytváří' },
      { z: 'chloroplast', do: 'okruh:fotosynteza', typ: 'souvisi', popis: 'je místem, kde probíhá' },
      { z: 'pojem:atp', do: 'calvinuv-cyklus', typ: 'souvisi', popis: 'pohání' },
    ],
  },
};
