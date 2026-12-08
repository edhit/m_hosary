export const calls = [];
export const api = new Proxy({}, {
  get: (_target, method) => async payload => {
    calls.push({method, payload});
    if (method === 'sendAudio' && payload.audio === 'old-id') throw {code: 400};
  },
});
const prefs = new Map();
const fixtures = new Map([[1, {abuAdel:'перевод А',kuliev:'перевод К',tafsir:'слово '.repeat(1300),photo:'photo-id',audio:'old-id'}]]);
export const db = {
  select: () => ({
    from: table => ({
      where: id => ({get: async () => (table.name === 'ayahs' ? fixtures : prefs).get(id)}),
    }),
  }),
  insert: () => ({
    values: changes => ({
      onConflictDoUpdate: () => ({
        run: async () => prefs.set(changes.user, {...prefs.get(changes.user),...changes}),
      }),
    }),
  }),
};
