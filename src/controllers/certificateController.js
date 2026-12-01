const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');
const prisma = require('../config/db');
const { asyncHandler, HttpError, parseId } = require('../utils/http');
const { sendCertificateEmail } = require('../services/emailService');
const { createCertificatePdf } = require('../services/certificatePdf');

function verificationUrl(code) {
  const configuredOrigin = process.env.APP_URL || process.env.CORS_ORIGIN?.split(',')[0] || 'http://localhost:5173';
  return `${configuredOrigin.trim().replace(/\/+$/, '')}/verify-certificate?code=${encodeURIComponent(code)}`;
}

function certificatePdfDetails(certificate) {
  return {
    event: certificate.event,
    userName: certificate.user.name,
    verificationCode: certificate.verificationCode,
    verificationUrl: verificationUrl(certificate.verificationCode),
    issuedAt: certificate.issuedAt,
  };
}

const generateCertificate = asyncHandler(async (req, res) => {
  const eventId = parseId(req.params.eventId, 'event id');
  const ticket = await prisma.ticket.findUnique({
    where: { eventId_userId: { eventId, userId: req.user.id } },
    include: {
      event: {
        select: {
          id: true,
          title: true,
          startDate: true,
          club: {
            select: {
              id: true,
              name: true,
              lead: { select: { name: true } },
              advisor: { select: { name: true } },
            },
          },
        },
      },
      user: { select: { name: true, email: true } },
    },
  });
  if (!ticket) throw new HttpError(404, 'Event registration not found');
  if (!ticket.scannedAt) throw new HttpError(403, 'A checked-in ticket is required for a certificate');

  const existing = await prisma.certificate.findUnique({
    where: { eventId_userId: { eventId, userId: req.user.id } },
  });
  if (existing) {
    return res.json({
      certificateId: existing.id,
      eventId,
      verificationCode: existing.verificationCode,
      issuedAt: existing.issuedAt,
      downloadUrl: `/api/certificates/${existing.id}/download`,
    });
  }

  const directory = path.resolve(__dirname, '../../storage/certificates');
  await fs.promises.mkdir(directory, { recursive: true });
  const filePath = path.join(directory, `certificate-${eventId}-${req.user.id}-${Date.now()}.pdf`);
  const verificationCode = randomUUID();
  const certificate = {
    event: ticket.event,
    user: ticket.user,
    verificationCode,
    issuedAt: new Date(),
  };
  const pdf = await createCertificatePdf(certificatePdfDetails(certificate));
  await fs.promises.writeFile(filePath, pdf);

  const savedCertificate = await prisma.certificate.create({
    data: { filePath, eventId, userId: req.user.id, verificationCode },
  });
  try {
    await sendCertificateEmail(ticket.user.email, filePath);
  } catch (error) {
    console.error('Certificate email delivery failed:', error.message);
  }
  res.status(201).json({
    certificateId: savedCertificate.id,
    eventId,
    verificationCode: savedCertificate.verificationCode,
    issuedAt: savedCertificate.issuedAt,
    downloadUrl: `/api/certificates/${savedCertificate.id}/download`,
  });
});

const getMyCertificates = asyncHandler(async (req, res) => {
  const certificates = await prisma.certificate.findMany({
    where: { userId: req.user.id },
    orderBy: { issuedAt: 'desc' },
    include: {
      event: {
        select: {
          id: true,
          title: true,
          startDate: true,
          club: { select: { id: true, name: true } },
        },
      },
    },
  });
  res.json(certificates.map((certificate) => ({
    certificateId: certificate.id,
    eventId: certificate.eventId,
    verificationCode: certificate.verificationCode,
    issuedAt: certificate.issuedAt,
    downloadUrl: `/api/certificates/${certificate.id}/download`,
    event: certificate.event,
  })));
});

const verifyCertificate = asyncHandler(async (req, res) => {
  const certificate = await prisma.certificate.findUnique({
    where: { verificationCode: req.params.code },
    select: {
      verificationCode: true,
      issuedAt: true,
      user: { select: { name: true } },
      event: { select: { title: true, startDate: true } },
    },
  });
  if (!certificate) throw new HttpError(404, 'Certificate could not be verified');
  res.json({ valid: true, ...certificate });
});

const downloadCertificate = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, 'certificate id');
  const certificate = await prisma.certificate.findUnique({
    where: { id },
    include: {
      event: {
        select: {
          id: true,
          title: true,
          startDate: true,
          club: {
            select: {
              id: true,
              name: true,
              lead: { select: { name: true } },
              advisor: { select: { name: true } },
            },
          },
        },
      },
      user: { select: { name: true } },
    },
  });
  if (!certificate) throw new HttpError(404, 'Certificate not found');
  if (certificate.userId !== req.user.id && req.user.role !== 'ADMIN') {
    throw new HttpError(403, 'You cannot download this certificate');
  }
  const pdf = await createCertificatePdf(certificatePdfDetails(certificate));
  res.type('application/pdf')
    .attachment(`CampusHub-certificate-${certificate.event.id}.pdf`)
    .send(pdf);
});

module.exports = { generateCertificate, getMyCertificates, verifyCertificate, downloadCertificate };
