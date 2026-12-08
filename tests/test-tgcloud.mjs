import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'sdk' || specifier === 'sdk/db') {
      const file = specifier === 'sdk' ? 'index.mjs' : 'db.mjs';
      return { url: new URL(`./tgcloud-sdk/${file}`, import.meta.url).href, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});

const { calls } = await import('sdk');
const { default: message } = await import('../tgcloud/handlers/message.js');
const { default: callback } = await import('../tgcloud/handlers/callback_query.js');
const { ayahId } = await import('../tgcloud/lib/quran.js');

const chat = {id: 42};
const from = {id: 7};
const last = () => calls.at(-1).payload;
const say = text => message({chat,from,text});
const click = data => callback({id:'q',message:{chat,message_id:3},from,data});
assert.equal(ayahId(114,6),6236);
assert.equal(ayahId(2,287),null);
await say('/start s1_a1');
assert.match(last().text,/перевод А/);
await click('l:1:1:0');
assert.match(last().text,/перевод К/);
await click('t:1:1:1');
assert.match(last().text,/2\/3/);
assert.ok(last().text.length <= 4096);
await click('p:1:1:0');
assert.equal(last().photo,'photo-id');
await click('a:1:1:0');
assert.match(last().audio,/ar\.husary\/1\.mp3$/);
await say('/surah');
assert.equal(last().reply_markup.inline_keyboard[0][0].callback_data, 'c:1');
await click('c:114');
assert.match(last().text, /114\./);
await say('6');
assert.match(last().text,/114:6/);
await click('s:11');
assert.equal(last().reply_markup.inline_keyboard[0][0].callback_data,'c:111');
console.log('Serverless smoke: deep link, preferences, tafsir pagination, photo, audio fallback, surah selection.');
