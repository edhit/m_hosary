import { ayahId, button, getPreferences, keyboard, reply, savePreferences, showAyah } from '../lib/quran.js';
import { surahs } from '../lib/surahs.js';

const help = '/surah <номер> — выбрать суру\n/surah_info <номер> — узнать число аятов\nПосле выбора отправьте номер аята.';

export default async function (message) {
  const { chat, from, text } = message;
  if (!from || !text || text.length > 100) return;
  const chatId = chat.id;
  const user = from.id;
  const command = text.trim().replace(/^\/(\w+)@\w+(?=\s|$)/, '/$1');
  const start = /^\/start(?:\s+(?:s(\d+)_a(\d+)|surah_(\d+)_ayah_(\d+)|(\d+)_(\d+)))?$/.exec(command);
  if (start?.[1] || start?.[3] || start?.[5]) {
    const surah = Number(start[1] ?? start[3] ?? start[5]);
    const ayah = Number(start[2] ?? start[4] ?? start[6]);
    if (ayahId(surah, ayah) !== null) await savePreferences(user, { surah });
    return showAyah({ chat: chatId, user, surah, ayah });
  }
  if (start || command === '/help') {
    return reply(chatId, help, keyboard([button('Выбрать суру', 's:0')]));
  }
  if (command === '/surah' || command === '📖 Выбрать суру') {
    return reply(chatId, 'Выберите суру.', keyboard([button('Список сур', 's:0')]));
  }
  const select = /^\/surah(?:_|\s+)(\d+)$/.exec(command);
  const info = /^\/surah_info(?:\s+(\d+))?$/.exec(command);
  if (select || info) {
    const surah = Number(select?.[1] ?? info?.[1] ?? (await getPreferences(user))?.surah ?? 1);
    const item = surahs[surah - 1];
    if (!item) return reply(chatId, 'Номер суры должен быть от 1 до 114.');
    if (select) await savePreferences(user, { surah });
    return reply(chatId, `${surah}. ${item.name} (${item.arabic}) · аятов: ${item.ayahs}${select ? '\nОтправьте номер аята.' : ''}`);
  }
  if (/^\d+$/.test(command)) {
    const preference = await getPreferences(user);
    return showAyah({ chat: chatId, user, surah: preference?.surah ?? 1, ayah: Number(command) });
  }
}
