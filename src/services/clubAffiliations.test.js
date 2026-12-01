const assert = require('node:assert/strict');
const test = require('node:test');
const { buildClubAffiliations } = require('./clubAffiliations');

test('builds deduplicated club positions for all account associations', () => {
  const affiliations = buildClubAffiliations({
    leadClubs: [{ id: 2, name: 'Robotics Club' }],
    advisedClubs: [{ id: 1, name: 'Arts Club' }],
    memberships: [
      { title: 'Treasurer', club: { id: 2, name: 'Robotics Club' } },
      { title: '  ', club: { id: 3, name: 'Chess Club' } },
    ],
  });

  assert.deepEqual(affiliations, [
    { clubId: 1, clubName: 'Arts Club', positions: ['Faculty Advisor'] },
    { clubId: 3, clubName: 'Chess Club', positions: ['Member'] },
    { clubId: 2, clubName: 'Robotics Club', positions: ['Club Lead', 'Treasurer'] },
  ]);
});
