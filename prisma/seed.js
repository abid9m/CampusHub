require('dotenv').config();
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function ensureResource(name, type, description) {
  const existing = await prisma.resource.findFirst({ where: { name }, orderBy: { id: 'asc' } });
  if (existing) {
    return prisma.resource.update({
      where: { id: existing.id },
      data: { type, description },
    });
  }
  return prisma.resource.create({ data: { name, type, description } });
}

function upcomingDate(daysFromNow, hour) {
  const date = new Date();
  date.setDate(date.getDate() + daysFromNow);
  date.setHours(hour, 0, 0, 0);
  return date;
}

async function ensureDemoEvent({ clubId, creatorId, title, description, venue, daysFromNow, hour, budgetTitle, budgetItems }) {
  const startDate = upcomingDate(daysFromNow, hour);
  const endDate = new Date(startDate.getTime() + 90 * 60 * 1000);
  const eventData = {
    description,
    venue,
    venueKey: venue.toLowerCase(),
    startDate,
    endDate,
    status: 'APPROVED',
    isDraft: false,
  };
  const existing = await prisma.event.findFirst({
    where: { clubId, title },
    select: { id: true },
  });
  const event = existing
    ? await prisma.event.update({ where: { id: existing.id }, data: eventData })
    : await prisma.event.create({
      data: { ...eventData, title, clubId, creatorId },
    });
  const amount = budgetItems.reduce((sum, item) => sum + item.amount, 0);
  await prisma.budgetProposal.upsert({
    where: { eventId: event.id },
    create: {
      clubId,
      eventId: event.id,
      title: budgetTitle,
      amount,
      description: 'Sample approved budget for demonstrating the event review and finance workflow.',
      status: 'APPROVED',
      items: { create: budgetItems },
    },
    update: {
      clubId,
      title: budgetTitle,
      amount,
      description: 'Sample approved budget for demonstrating the event review and finance workflow.',
      status: 'APPROVED',
    },
  });
  return event;
}

async function main() {
  const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 10) {
    throw new Error('Set ADMIN_EMAIL and an ADMIN_PASSWORD of at least 10 characters before seeding');
  }
  const password = await bcrypt.hash(ADMIN_PASSWORD, 12);
  await prisma.user.upsert({
    where: { email: ADMIN_EMAIL.trim().toLowerCase() },
    update: { role: 'ADMIN', name: ADMIN_NAME || 'CampusHub Administrator' },
    create: {
      email: ADMIN_EMAIL.trim().toLowerCase(),
      password,
      name: ADMIN_NAME || 'CampusHub Administrator',
      role: 'ADMIN',
    },
  });
  await ensureResource('Main Auditorium', 'Venue', 'Campus main event hall');
  await ensureResource('Portable Projector', 'Equipment', 'Shared presentation projector');
  await ensureResource('CampusHub Demo Hall', 'Venue', 'Sample venue for testing event scheduling and resource reservations');
  await ensureResource('Event Sound Kit', 'Equipment', 'Sample audio equipment for event resource booking');

  const admin = await prisma.user.findUnique({
    where: { email: ADMIN_EMAIL.trim().toLowerCase() },
    select: { id: true },
  });
  const demoClub = await prisma.club.upsert({
    where: { name: 'CampusHub Demo Club' },
    update: {},
    create: {
      name: 'CampusHub Demo Club',
      description: 'Sample club for exploring event discovery, registration, applications and check-in.',
      leadId: admin.id,
    },
  });
  const artsClub = await prisma.club.upsert({
    where: { name: 'Campus Arts Society (Sample)' },
    update: {},
    create: {
      name: 'Campus Arts Society (Sample)',
      description: 'Sample creative community for exploring club discovery and membership applications.',
      leadId: admin.id,
    },
  });

  await ensureDemoEvent({
    clubId: demoClub.id,
    creatorId: admin.id,
    title: 'Campus Welcome Meetup',
    description: 'Meet student organizations, discover campus activities and connect with the university community.',
    venue: 'CampusHub Demo Hall',
    daysFromNow: 7,
    hour: 16,
    budgetTitle: 'Welcome Meetup Budget',
    budgetItems: [
      { description: 'Event materials', amount: 120 },
      { description: 'Refreshments', amount: 180 },
    ],
  });
  await ensureDemoEvent({
    clubId: artsClub.id,
    creatorId: admin.id,
    title: 'Campus Arts Open Studio',
    description: 'An introductory open studio featuring student artwork and collaborative creative activities.',
    venue: 'Student Arts Studio (Sample)',
    daysFromNow: 14,
    hour: 13,
    budgetTitle: 'Open Studio Budget',
    budgetItems: [
      { description: 'Art supplies', amount: 160 },
      { description: 'Display materials', amount: 90 },
    ],
  });

  const sampleApplications = [
    { clubId: demoClub.id, email: 'sam.student@example.test', name: 'Sam Student', studentId: 'DEMO-1001', message: 'Interested in helping organize campus events.' },
    { clubId: artsClub.id, email: 'alex.student@example.test', name: 'Alex Student', studentId: 'DEMO-1002', message: 'I would like to participate in creative workshops.' },
  ];
  for (const application of sampleApplications) {
    await prisma.membershipApplication.upsert({
      where: { clubId_email: { clubId: application.clubId, email: application.email } },
      update: {
        name: application.name,
        studentId: application.studentId,
        message: application.message,
      },
      create: application,
    });
  }
  console.log(`Administrator account ready: ${ADMIN_EMAIL.trim().toLowerCase()}`);
}

main()
  .catch((error) => {
    console.error('Database seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
