import type { Lang } from '../src/types.ts';
import { revealScreen } from './reveal.ts';

const KEY = 'cheval-de-troie.lang';

function startLanguage(): Lang {
  const asked = new URLSearchParams(location.search).get('lang') ?? localStorage.getItem(KEY);
  return asked === 'en' ? 'en' : 'fr';
}

function render(lang: Lang): void {
  document.documentElement.lang = lang;
  const below = document.createElement('main');
  document.getElementById('app')?.replaceChildren(revealScreen(lang, () => {
    const next = lang === 'fr' ? 'en' : 'fr';
    localStorage.setItem(KEY, next);
    render(next);
  }), below);
  // The first screen does not wait for the rest of the page.
  void import('./below.ts').then(({ sections }) => below.replaceChildren(...sections(lang)));
}

render(startLanguage());
