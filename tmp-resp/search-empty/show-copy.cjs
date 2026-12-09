const j = require('./faq-hc-pages.json');
const grab = (s, cls) => {
  const m = s.match(new RegExp('dg-search-empty__' + cls + '[^>]*>([^<]*)<'));
  return m ? m[1].trim() : null;
};
const href = (s) => {
  const m = s.match(/dg-search-empty__action[^>]*href="([^"]*)"/);
  return m ? m[1] : null;
};
console.log('FAQ title:', grab(j.faq, 'title'));
console.log('FAQ text :', grab(j.faq, 'text'));
console.log('FAQ cta  :', grab(j.faq, 'action'));
console.log('FAQ href :', href(j.faq));
console.log('HC  title:', grab(j.hc, 'title'));
console.log('HC  text :', grab(j.hc, 'text'));
console.log('HC  cta  :', grab(j.hc, 'action'));
console.log('HC  href :', href(j.hc));
