const field = () => ({primaryKey: field, notNull: field, default: field});
export const integer = field;
export const text = field;
export const table = (name, columns) => ({name, ...columns});
export const eq = (_field, key) => key;
