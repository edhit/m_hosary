import { api, db } from 'sdk';
import { eq } from 'sdk/db';
import { ayahs, preferences } from '../schema.js';
import { surahs } from './surahs.js';

const offsets = [0];
for (const surah of surahs) offsets.push(offsets.at(-1) + surah.ayahs);

export function ayahId(surah, ayah) {
  const length = surahs[surah - 1]?.ayahs;
  if (!Number.isSafeInteger(surah) || !Number.isSafeInteger(ayah) ||
      !length || ayah < 1 || ayah > length) return null;
  return offsets[surah - 1] + ayah;
}

export function getPreferences(user) {
  return db.select().from(preferences).where(eq(preferences.user, user)).get();
}

export async function savePreferences(user, changes) {
  await db.insert(preferences).values({ user, ...changes })
    .onConflictDoUpdate({ target: preferences.user, set: changes }).run();
}

export const button = (text, callback_data) => ({ text, callback_data });
export const keyboard = (...inline_keyboard) => ({ inline_keyboard });
export function reply(chat, text, markup) {
  return api.sendMessage({ chat_id: chat, text, reply_markup: markup });
}

export function showSurahs(chat, page = 0, messageId) {
  const pageSize = 10;
  const start = page * pageSize;
  if (start >= surahs.length) return;
  const rows = surahs.slice(start, start + pageSize).map((surah, i) =>
    [button(`${start + i + 1}. ${surah.name}`, `c:${start + i + 1}`)]);
  const navigation = [];
  if (page > 0) navigation.push(button('←', `s:${page - 1}`));
  if (start + pageSize < surahs.length) navigation.push(button('→', `s:${page + 1}`));
  const text = `Выберите суру · ${page + 1}/${Math.ceil(surahs.length / pageSize)}`;
  const markup = keyboard(...rows, navigation);
  return showText(chat, messageId, text, markup);
}

function splitText(value, limit) {
  const pages = [];
  let rest = value.trim();
  while (rest.length > limit) {
    const window = rest.slice(0, limit + 1);
    const breakAt = Math.max(window.lastIndexOf('\n', limit), window.lastIndexOf(' ', limit));
    let cut = breakAt > limit / 2 ? breakAt : limit;
    if (/[\uD800-\uDBFF]/.test(rest[cut - 1])) cut--;
    pages.push(rest.slice(0, cut));
    rest = rest.slice(cut).trimStart();
  }
  if (rest) pages.push(rest);
  return pages;
}

async function sendAudio(chat, id, fileId, title) {
  if (fileId) {
    try {
      return await api.sendAudio({ chat_id: chat, audio: fileId, title });
    } catch (error) {
      if (error.code !== 400) throw error;
    }
  }
  return api.sendAudio({
    chat_id: chat,
    audio: `https://cdn.islamic.network/quran/audio/128/ar.husary/${id}.mp3`,
    title,
    performer: 'Mahmoud Al-Hosary',
  });
}

export async function showAyah({ chat, user, surah, ayah, view = 'v', page = 0, messageId }) {
  const id = ayahId(surah, ayah);
  if (id === null) return reply(chat, 'Проверьте номер суры и аята.');
  const row = await db.select().from(ayahs).where(eq(ayahs.id, id)).get();
  const title = `${surahs[surah - 1].name} · ${surah}:${ayah}`;
  if (view === 'a') return sendAudio(chat, id, row?.audio, title);

  if (view === 'p') {
    if (!row?.photo) return reply(chat, 'Фото недоступно.');
    try {
      return await api.sendPhoto({ chat_id: chat, photo: row.photo, caption: title });
    } catch (error) {
      if (error.code !== 400) throw error;
      return reply(chat, 'Фото недоступно для этого бота.');
    }
  }

  const preference = await getPreferences(user);
  const translator = preference?.translator === 'kuliev' ? 'kuliev' : 'abuAdel';
  const content = view === 't' ? row?.tafsir : row?.[translator];
  const pages = splitText(content?.trim() || (view === 't' ? 'Тафсир недоступен.' : 'Перевод недоступен.'), 3500);
  page = Math.min(Math.max(0, page), pages.length - 1);
  const navigation = [];
  if (ayah > 1) navigation.push(button('← Аят', `${view}:${surah}:${ayah - 1}:0`));
  if (ayah < surahs[surah - 1].ayahs) navigation.push(button('Аят →', `${view}:${surah}:${ayah + 1}:0`));
  const pagination = [];
  if (page > 0) pagination.push(button('← Страница', `${view}:${surah}:${ayah}:${page - 1}`));
  if (page + 1 < pages.length) pagination.push(button('Страница →', `${view}:${surah}:${ayah}:${page + 1}`));
  const actions = [button('🔊 Аудио', `a:${surah}:${ayah}:0`)];
  if (view === 't') actions.push(button('Перевод', `v:${surah}:${ayah}:0`));
  else if (row?.tafsir) actions.push(button('Тафсир', `t:${surah}:${ayah}:0`));
  const options = [
    button(translator === 'kuliev' ? 'Перевод Абу Аделя' : 'Перевод Кулиева', `l:${surah}:${ayah}:0`),
  ];
  if (row?.photo) options.push(button('Фото', `p:${surah}:${ayah}:0`));
  const markup = keyboard(...[navigation, pagination, actions, options].filter(items => items.length));
  const heading = pages.length > 1 ? `${title} · ${page + 1}/${pages.length}` : title;
  const text = `${heading}\n\n${pages[page]}`;
  return showText(chat, messageId, text, markup);
}

async function showText(chat, messageId, text, markup) {
  if (!messageId) return reply(chat, text, markup);
  try {
    return await api.editMessageText({
      chat_id: chat, message_id: messageId, text, reply_markup: markup,
    });
  } catch (error) {
    if (error.code === 400 && error.description?.includes('message is not modified')) return;
    throw error;
  }
}
