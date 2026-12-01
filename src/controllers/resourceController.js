const prisma = require('../config/db');
const { asyncHandler, HttpError, parseId } = require('../utils/http');
const { ensureAdvisor } = require('../services/authorization');
const { acquireTransactionLock } = require('../services/transactionLock');

function parseReservationDate(value, label) {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)
  ) {
    throw new HttpError(400, `${label} must be an ISO date-time with a timezone`);
  }
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new HttpError(400, `${label} is invalid`);
  return date;
}

const listResources = asyncHandler(async (req, res) => {
  const resources = await prisma.resource.findMany({
    orderBy: [{ type: 'asc' }, { name: 'asc' }],
    include: { _count: { select: { bookings: true } } },
  });
  res.json(resources);
});

const listResourceBookings = asyncHandler(async (req, res) => {
  const resourceId = parseId(req.params.id, 'resource id');
  const resourceExists = await prisma.resource.findUnique({ where: { id: resourceId }, select: { id: true } });
  if (!resourceExists) throw new HttpError(404, 'Resource not found');
  const bookings = await prisma.resourceBooking.findMany({
    where: { resourceId, end: { gt: new Date() } },
    select: {
      id: true,
      start: true,
      end: true,
      event: { select: { title: true } },
    },
    orderBy: { start: 'asc' },
  });
  res.json(bookings);
});

const listMyResourceBookings = asyncHandler(async (req, res) => {
  const bookings = await prisma.resourceBooking.findMany({
    where: { userId: req.user.id },
    include: {
      resource: { select: { id: true, name: true, type: true } },
      event: { select: { id: true, title: true } },
    },
    orderBy: { start: 'desc' },
  });
  res.json(bookings);
});

const createResource = asyncHandler(async (req, res) => {
  const { name, type, description } = req.body || {};
  if (
    typeof name !== 'string' || !name.trim() || name.trim().length > 120 ||
    typeof type !== 'string' || !type.trim() || type.trim().length > 80 ||
    (description !== undefined && description !== null && typeof description !== 'string')
  ) {
    throw new HttpError(400, 'Provide a resource name and type; description must be text');
  }
  const resource = await prisma.resource.create({
    data: {
      name: name.trim(),
      type: type.trim(),
      description: typeof description === 'string' && description.trim() ? description.trim() : null,
    },
  });
  res.status(201).json(resource);
});

const bookResource = asyncHandler(async (req, res) => {
  const resourceId = parseId(req.params.id, 'resource id');
  const body = req.body || {};
  const start = parseReservationDate(body.start, 'Reservation start');
  const end = parseReservationDate(body.end, 'Reservation end');
  if (start >= end) {
    throw new HttpError(400, 'Invalid time range');
  }
  if (start <= new Date()) throw new HttpError(400, 'Reservation start must be in the future');
  const eventId = body.eventId ? parseId(body.eventId, 'eventId') : null;
  const booking = await prisma.$transaction(async (tx) => {
    if (process.env.DATABASE_URL?.startsWith('postgres')) {
      await acquireTransactionLock(tx, `resource:${resourceId}`);
    }
    const resource = await tx.resource.findUnique({ where: { id: resourceId } });
    if (!resource) throw new HttpError(404, 'Resource not found');
    if (!resource.isAvailable) throw new HttpError(409, 'Resource is currently unavailable');
    const conflict = await tx.resourceBooking.findFirst({
      where: { resourceId, start: { lt: end }, end: { gt: start } },
      select: { id: true },
    });
    if (conflict) throw new HttpError(409, 'Resource is already booked for that time range');
    if (eventId) {
      const event = await tx.event.findUnique({ where: { id: eventId } });
      if (!event) throw new HttpError(404, 'Event not found');
      if (req.user.role === 'ADMIN') return createEventBooking(tx, resourceId, eventId, start, end, req.user.id);
      if (req.user.role === 'FACULTY_ADVISOR') await ensureAdvisor(req.user, event.clubId);
      else if (req.user.role === 'CLUB_EXECUTIVE') {
        const club = await tx.club.findUnique({ where: { id: event.clubId }, select: { leadId: true, members: { where: { userId: req.user.id }, select: { id: true } } } });
        if (!club || (club.leadId !== req.user.id && !club.members.length)) {
          throw new HttpError(403, 'You must manage the event club to attach a resource booking');
        }
      } else {
        throw new HttpError(403, 'Only a club manager or assigned advisor can attach a booking to an event');
      }
    }
    return createEventBooking(tx, resourceId, eventId, start, end, req.user.id);
  });
  res.status(201).json(booking);
});

function createEventBooking(tx, resourceId, eventId, start, end, userId) {
  return tx.resourceBooking.create({
    data: { resourceId, userId, eventId, start, end },
    include: { resource: true, event: { select: { id: true, title: true } } },
  });
}

const cancelBooking = asyncHandler(async (req, res) => {
  const id = parseId(req.params.bookingId, 'booking id');
  const booking = await prisma.resourceBooking.findUnique({ where: { id } });
  if (!booking) throw new HttpError(404, 'Booking not found');
  if (booking.userId !== req.user.id && req.user.role !== 'ADMIN') {
    throw new HttpError(403, 'You cannot cancel this booking');
  }
  await prisma.resourceBooking.delete({ where: { id } });
  res.status(204).end();
});

module.exports = { listResources, listResourceBookings, listMyResourceBookings, createResource, bookResource, cancelBooking };
