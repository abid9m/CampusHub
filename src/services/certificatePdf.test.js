const assert = require('node:assert/strict');
const test = require('node:test');
const { createCertificatePdf } = require('./certificatePdf');

test('creates a PDF with the selected club and event certificate design', async () => {
  const pdf = await createCertificatePdf({
    event: {
      id: 1,
      title: 'Campus Welcome Meetup',
      startDate: '2026-12-09T16:00:00.000Z',
      club: {
        id: 1,
        name: 'CampusHub Demo Club',
        lead: { name: 'Club Executive' },
        advisor: { name: 'Faculty Advisor' },
      },
    },
    userName: 'Sample Student',
    verificationCode: 'test-verification-code',
    verificationUrl: 'https://campus-hub-steel-two.vercel.app/verify-certificate?code=test-verification-code',
    issuedAt: '2026-12-02T00:00:00.000Z',
  });

  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
});
