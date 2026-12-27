import { cookies } from 'next/headers';
import { LANGUAGE_COOKIE, asLanguage, translate } from '.';

// For server components: the language of this request.
export async function requestLanguage() {
  return asLanguage((await cookies()).get(LANGUAGE_COOKIE)?.value);
}

export async function pageTitle(text) {
  return { title: `${translate(await requestLanguage(), text)} · Collection Archive` };
}
