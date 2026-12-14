import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coincideContacto } from '../src/panel/iaprop.js';

const sitio = { dominio: 'angelesalatorre.com', admin_email: null, contacto: { email: 'contacto@angelesalatorre.com', whatsapp: '' } };

test('el dominio del correo del cliente es el del sitio', () => {
  assert.equal(coincideContacto(sitio, { correo: 'otra@angelesalatorre.com' }), true);
  assert.equal(coincideContacto({ ...sitio, dominio: 'www.angelesalatorre.com' }, { correo: 'x@AngelesAlatorre.com' }), true);
});

test('correo o celular iguales a los del sitio', () => {
  assert.equal(coincideContacto({ dominio: null, admin_email: 'ana@gmail.com', contacto: {} }, { correo: 'Ana@gmail.com' }), true);
  assert.equal(coincideContacto({ dominio: null, contacto: { whatsapp: '+52 1 999 159 3608' } }, { telefono: '+529991593608   ' }), true);
});

test('un correo gratuito o datos distintos no vinculan', () => {
  assert.equal(coincideContacto({ dominio: 'gmail.com', contacto: {} }, { correo: 'ana@gmail.com' }), false);
  assert.equal(coincideContacto(sitio, { correo: 'ana@otro.com', telefono: '9990000000' }), false);
  assert.equal(coincideContacto(sitio, {}), false);
});
