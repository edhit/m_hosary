import { integer, table, text } from 'sdk/db';

export const ayahs = table('ayahs', {
  id: integer('id').primaryKey(),
  abuAdel: text('abu_adel'),
  kuliev: text('kuliev'),
  tafsir: text('tafsir'),
  photo: text('photo'),
  audio: text('audio'),
});

export const preferences = table('preferences', {
  user: integer('user_id').primaryKey(),
  surah: integer('surah').notNull().default(1),
  translator: text('translator').notNull().default('abuAdel'),
});
