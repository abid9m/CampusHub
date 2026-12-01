const assert = require('node:assert/strict');
const test = require('node:test');
const { buildClubAffiliations } = require('./clubAffiliations');

test('builds deduplicated club positions for all account associations', () => {
  const affiliations = buildClubAffiliations({
    leadClubs: [{ id: 2, name: 'Robotics Club', lead: { name: 'Rafi' }, advisor: { name: 'Dr. Ana' } }],
    advisedClubs: [{ id: 1, name: 'Arts Club', lead: { name: 'Mina' }, advisor: { name: 'Dr. Lee' } }],
    memberships: [
      { title: 'Treasurer', club: { id: 2, name: 'Robotics Club', lead: { name: 'Rafi' }, advisor: { name: 'Dr. Ana' } } },
      { title: '  ', club: { id: 3, name: 'Chess Club', lead: { name: 'Sam' }, advisor: null } },
    ],
  });

  assert.deepEqual(affiliations, [
    { clubId: 1, clubName: 'Arts Club', executiveName: 'Mina', advisorName: 'Dr. Lee', positions: ['Faculty Advisor'] },
    { clubId: 3, clubName: 'Chess Club', executiveName: 'Sam', advisorName: 'Not assigned', positions: ['Member'] },
    { clubId: 2, clubName: 'Robotics Club', executiveName: 'Rafi', advisorName: 'Dr. Ana', positions: ['Club Lead', 'Treasurer'] },
  ]);
});
