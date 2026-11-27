import { readFileSync, writeFileSync } from 'node:fs';

const files = [
  'D:/888/blue-world/src/data/adSlots.ts',
  'D:/888/blue-world/src/data/cityEvents.ts',
];

const FIXES = [
  [/Fisch\.launch de marcas/g, 'lançamentos de marcas'],
  [/OsHQ\.characteristics de negócios talk begins aqui\. Público empresarial\./g, 'Os的高校 de negócios talk begins aqui. Público empresarial.'],
  [/OsHQ\.characteristics de negócios talk begins aqui\./g, 'Aqui é onde os negócios começam. Público empresarial.'],
  [/CozinhaMnha\.francesa contemporânea/g, 'Cozinha francesa contemporânea'],
  [/Café paraûte Wereldjkunde traders/g, 'Café para quem negocia'],
  [/investors de Blue City/g, 'investidores de Blue City'],
  [/a reputation sobe em círculo errado… e certo/g, 'a reputação sobe no círculo certo'],
  [/gains entrecraft influence/g, 'ganha influência'],
  [/Ganhainfluence/g, 'Ganha influência'],
  [/optim?mal para quem quer comprar a preço e revender/g, 'ideal para quem quer comprar a preço e revender'],
  [/óptim[ao] para quem quer comprar a preço e revender/g, 'ideal para quem quer comprar a preço e revender'],
  [/\bgainbetweencraft influence/g, 'ganha influência'],
  [/\breputação sobe em círculo errado/g, 'a reputação sobe no círculo certo'],
  [/Judith Passantes/g, 'passantes'],
  [/Todos os viajantes que chegam a Blue City vêem este anúncio\./g, 'Todos os viajantes que chegam a Blue City veem este anúncio.'],
  [/\bPolíticas\b/g, 'Políticas'],
];

for (const f of files) {
  let t = readFileSync(f, 'utf8');
  const before = t;
  for (const [re, rep] of FIXES) t = t.replace(re, rep);
  if (t !== before) {
    writeFileSync(f, t, 'utf8');
    console.log('corrigido:', f);
  }
}
console.log('done');
