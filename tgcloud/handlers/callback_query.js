import { api } from 'sdk';
import { ayahId, button, getPreferences, keyboard, reply, savePreferences, showAyah } from '../lib/quran.js';
import { surahs } from '../lib/surahs.js';

export default async function (query) {
  const message = query.message;
  await api.answerCallbackQuery({ callback_query_id: query.id });
  if (!message?.chat || !query.data) return;
  const chat = message.chat.id;
  const messageId = message.message_id;
  const user = query.from.id;
  const list = /^s:(\d{1,2})$/.exec(query.data);
  if (list) {
    const page = Number(list[1]);
    const start = page * 10;
    if (start >= surahs.length) return;
    const rows = surahs.slice(start, start + 10).map((surah, i) =>
      [button(`${start + i + 1}. ${surah.name}`, `c:${start + i + 1}`)]);
    const navigation = [];
    if (page > 0) navigation.push(button('←', `s:${page - 1}`));
    if (start + 10 < surahs.length) navigation.push(button('→', `s:${page + 1}`));
    return api.editMessageText({
      chat_id: chat, message_id: messageId, text: `Выберите суру · ${page + 1}/${Math.ceil(surahs.length / 10)}`,
      reply_markup: keyboard(...rows, navigation),
    });
  }
  const selected = /^c:(\d{1,3})$/.exec(query.data);
  if (selected) {
    const surah = Number(selected[1]);
    if (ayahId(surah, 1) === null) return;
    await savePreferences(user, { surah });
    return reply(chat, `${surah}. ${surahs[surah - 1].name}. Отправьте номер аята.`);
  }

  const action = /^([vtalp]):(\d{1,3}):(\d{1,3}):(\d{1,5})$/.exec(query.data);
  if (!action) return;
  const [, view, surahText, ayahText, pageText] = action;
  const surah = Number(surahText);
  const ayah = Number(ayahText);
  if (ayahId(surah, ayah) === null) return;
  if (view === 'l') {
    const pref = await getPreferences(user);
    await savePreferences(user, { translator: pref?.translator === 'kuliev' ? 'abuAdel' : 'kuliev' });
  }
  return showAyah({ chat, user, surah, ayah, view: view === 'l' ? 'v' : view, page: Number(pageText), messageId });
}
