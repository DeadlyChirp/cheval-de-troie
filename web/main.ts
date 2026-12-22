import type { Lang } from '../src/types.ts';
import { revealScreen } from './reveal.ts';

const KEY = 'cheval-de-troie.lang';

function startLanguage(): Lang {
  const asked = new URLSearchParams(location.search).get('lang') ?? localStorage.getItem(KEY);
  return asked === 'en' ? 'en' : 'fr';
}

function render(lang: Lang): void {
  document.documentElement.lang = lang;
  const app = document.getElementById('app');
  app?.replaceChildren(revealScreen(lang, () => {
    const next = lang === 'fr' ? 'en' : 'fr';
    localStorage.setItem(KEY, next);
    render(next);
  }));
}

render(startLanguage());
