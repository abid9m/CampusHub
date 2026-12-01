const prisma = require('../config/db');
const { asyncHandler, HttpError, parseId } = require('../utils/http');
const { ensureClubManager } = require('../services/authorization');

const getExecutives = asyncHandler(async (req, res) => {
  const clubId = parseId(req.params.clubId, 'club id');
  const club = await prisma.club.findUnique({
    where: { id: clubId },
    select: {
      id: true,
      name: true,
      lead: { select: { id: true, name: true } },
      members: {
        where: { title: { not: 'Member' } },
        orderBy: { joinedAt: 'asc' },
        select: { title: true, user: { select: { id: true, name: true, role: true } } },
      },
    },
  });
  if (!club) throw new HttpError(404, 'Club not found');
  res.json(club);
});

const applyToClub = asyncHandler(async (req, res) => {
  const clubId = parseId(req.params.clubId, 'club id');
  const { studentId, message } = req.body || {};
  const name = req.user.name;
  const email = req.user.email;
  if (
    typeof name !== 'string' || !name.trim() ||
    typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    throw new HttpError(400, 'Your account must have a valid name and email before applying');
  }
  if (studentId !== undefined && studentId !== null && typeof studentId !== 'string') {
    throw new HttpError(400, 'Student ID must be text');
  }
  if (message !== undefined && message !== null && typeof message !== 'string') {
    throw new HttpError(400, 'Application message must be text');
  }
  if (studentId && studentId.trim().length > 80) throw new HttpError(400, 'Student ID is too long');
  if (message && message.trim().length > 2000) throw new HttpError(400, 'Application message is too long');
  const clubExists = await prisma.club.findUnique({ where: { id: clubId }, select: { id: true } });
  if (!clubExists) throw new HttpError(404, 'Club not found');
  let application;
  try {
    application = await prisma.membershipApplication.create({
      data: {
        clubId,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        studentId: typeof studentId === 'string' && studentId.trim() ? studentId.trim() : null,
        message: typeof message === 'string' && message.trim() ? message.trim() : null,
      },
    });
  } catch (error) {
    if (error.code === 'P2002') throw new HttpError(409, 'You have already applied to this club');
    throw error;
  }
  res.status(201).json({ id: application.id, status: application.status });
});

const listApplications = asyncHandler(async (req, res) => {
  const clubId = parseId(req.params.clubId, 'club id');
  await ensureClubManager(req.user, clubId);
  const applications = await prisma.membershipApplication.findMany({
    where: { clubId },
    orderBy: { createdAt: 'desc' },
  });
  res.json(applications);
});

const reviewApplication = asyncHandler(async (req, res) => {
  const id = parseId(req.params.applicationId, 'application id');
  const { status, userId, title } = req.body || {};
  if (!['APPROVED', 'REJECTED'].includes(status)) throw new HttpError(400, 'Status must be APPROVED or REJECTED');
  if (userId !== undefined && status !== 'APPROVED') {
    throw new HttpError(400, 'An applicant account can only be selected when approving an application');
  }
  if (title !== undefined && (typeof title !== 'string' || !title.trim() || title.trim().length > 80)) {
    throw new HttpError(400, 'Membership title must contain 1 to 80 characters');
  }
  const application = await prisma.membershipApplication.findUnique({ where: { id } });
  if (!application) throw new HttpError(404, 'Application not found');
  await ensureClubManager(req.user, application.clubId);
  if (application.status !== 'PENDING') throw new HttpError(409, 'Application has already been reviewed');
  const member = status === 'APPROVED'
    ? userId
      ? await prisma.user.findUnique({ where: { id: parseId(userId, 'userId') } })
      : await prisma.user.findUnique({ where: { email: application.email } })
    : null;
  if (status === 'APPROVED' && (!member || member.email !== application.email)) {
    throw new HttpError(404, 'The applicant must have a CampusHub account using the application email before approval');
  }
  const result = await prisma.$transaction(async (tx) => {
    const transition = await tx.membershipApplication.updateMany({
      where: { id, status: 'PENDING' },
      data: { status, reviewerId: req.user.id },
    });
    if (!transition.count) throw new HttpError(409, 'Application has already been reviewed');
    if (status === 'APPROVED') {
      await tx.clubMembership.upsert({
        where: { clubId_userId: { clubId: application.clubId, userId: member.id } },
        create: { clubId: application.clubId, userId: member.id, title: title?.trim() || 'Member' },
        update: { title: title?.trim() || 'Member' },
      });
    }
    return tx.membershipApplication.findUnique({ where: { id } });
  });
  res.json(result);
});

module.exports = { getExecutives, applyToClub, listApplications, reviewApplication };
