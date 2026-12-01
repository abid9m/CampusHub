function buildClubAffiliations({ leadClubs = [], advisedClubs = [], memberships = [] }) {
  const affiliations = new Map();
  const addPosition = (club, position) => {
    const affiliation = affiliations.get(club.id) || {
      clubId: club.id,
      clubName: club.name,
      executiveName: club.lead?.name || 'Not assigned',
      advisorName: club.advisor?.name || 'Not assigned',
      positions: [],
    };
    if (!affiliation.positions.includes(position)) affiliation.positions.push(position);
    affiliations.set(club.id, affiliation);
  };

  leadClubs.forEach((club) => addPosition(club, 'Club Lead'));
  advisedClubs.forEach((club) => addPosition(club, 'Faculty Advisor'));
  memberships.forEach(({ title, club }) => addPosition(club, title?.trim() || 'Member'));

  return [...affiliations.values()].sort((first, second) => first.clubName.localeCompare(second.clubName));
}

module.exports = { buildClubAffiliations };
