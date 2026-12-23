(function (raiz) {
  'use strict';
  var obj = function (x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {} }, lista = function (x) { return Array.isArray(x) ? x : [] };
  var api = {};
  function pon(p) {
    api.kit = p.kit || { origen: null, nombre: null, catalogo: [] }; api.planos = lista(p.planos); api.ideas = lista(p.ideas); api.precios = obj(p.precios);
    api.placas = lista(p.placas); api.tipos3d = obj(p.tipos3d); api.reglas3d = lista(p.reglas3d); api.saber = obj(p.saber); api.sim = p.sim && p.sim.clave ? p.sim : null; api.codigo = p.codigo || '';
  }
  pon({});
  api.usa = function (p) { if (!p || typeof p !== 'object' || !p.kit || !Array.isArray(p.kit.catalogo) || !Array.isArray(p.planos)) return false; pon(p); return true };
  api.placaDe = function (slug) {
    slug = String(slug || ''); var x = slug && api.placas.filter(function (p) { return p.slug === slug || p.tipo === slug || slug.slice(-p.slug.length - 1) === '-' + p.slug })[0]; if (!x) return null;
    return { slug: x.slug, nombre: x.nombre, prefijo: x.prefijo || '', pines: obj(x.pines), puntas: obj(x.puntas),
      existe: function (n) { return lista(x.existe).some(function (r) { return n >= r[0] && n <= r[1] }) }, regla: function (n) { var r = obj(x.reglas)[n]; return r ? { nivel: r[0], por: r[1] } : null } };
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (raiz) raiz.LiosTallerDatos = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null));
