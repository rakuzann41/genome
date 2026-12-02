import {test} from 'node:test';
import assert from 'node:assert/strict';
import {plainExplanation} from '../../apps/web/lib/explanation.ts';
test('cached Markdown is presented as plain text',()=>assert.equal(plainExplanation('## Итог\n**Ген** и __эффект__, `RNA_SEQ`'),'Итог\nГен и эффект, RNA_SEQ'));
test('scientific identifiers are preserved',()=>assert.equal(plainExplanation('RNA_SEQ: 0.001'),'RNA_SEQ: 0.001'));
