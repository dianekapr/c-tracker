import id, { patterns } from './id';

// The English text is the key, so a missing translation still reads properly.
export const LANGUAGES = ['id', 'en'];
export const DEFAULT_LANGUAGE = 'id';
export const LANGUAGE_COOKIE = 'lang';

export const asLanguage = (value) => (LANGUAGES.includes(value) ? value : DEFAULT_LANGUAGE);

// The browser reads it from <html lang>; the server render sets it from the cookie.
let language =
  typeof document === 'undefined' ? DEFAULT_LANGUAGE : asLanguage(document.documentElement.lang);

export const getLanguage = () => language;
export const setLanguage = (value) => {
  language = asLanguage(value);
};

export function translate(lang, text, values) {
  const found = lang === 'id' && Object.hasOwn(id, text) ? id[text] : text;
  if (!values) return found;
  return found.replace(/\{(\w+)\}/g, (match, name) => values[name] ?? match);
}

export const t = (text, values) => translate(language, text, values);

// For messages that arrive already written, such as the server's.
export function translateMessage(text) {
  const found = t(text);
  if (language !== 'id' || found !== text) return found;
  const match = patterns.find(([pattern]) => pattern.test(text));
  return match ? text.replace(...match) : text;
}

// A label map that is translated each time it is read.
export const labels = (map) =>
  Object.defineProperties(
    {},
    Object.fromEntries(
      Object.entries(map).map(([key, text]) => [key, { enumerable: true, get: () => t(text) }]),
    ),
  );

export const dateLocale = () => (language === 'id' ? 'id-ID' : 'en-GB');
