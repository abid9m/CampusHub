const assert = require('node:assert/strict');
const test = require('node:test');
const { getCertificateDesign } = require('./certificateDesign');

test('assigns stable club branding and event-specific certificate layouts', () => {
  const firstEvent = getCertificateDesign(1, 1);
  const anotherEvent = getCertificateDesign(1, 2);
  const anotherClub = getCertificateDesign(2, 1);

  assert.equal(firstEvent.primary, getCertificateDesign(1, 3).primary);
  assert.notEqual(firstEvent.primary, anotherClub.primary);
  assert.notEqual(firstEvent.layout, anotherEvent.layout);
  assert.match(firstEvent.primary, /^#[0-9a-f]{6}$/i);
});
