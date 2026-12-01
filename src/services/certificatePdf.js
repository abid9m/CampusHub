const PDFDocument = require('pdfkit');
const QRCode = require('qrcode');
const { getCertificateDesign } = require('./certificateDesign');

async function createCertificatePdf({ event, userName, verificationCode, verificationUrl, issuedAt }) {
  const design = getCertificateDesign(event.club.id, event.id);
  const qrDataUrl = await QRCode.toDataURL(verificationUrl, { errorCorrectionLevel: 'M', margin: 1, width: 180 });
  const qrImage = Buffer.from(qrDataUrl.split(',')[1], 'base64');

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 0 });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.once('error', reject);
    doc.once('end', () => resolve(Buffer.concat(chunks)));

    const { width, height } = doc.page;
    doc.rect(0, 0, width, height).fillColor(design.background).fill();
    if (design.layout === 'classic') {
      doc.lineWidth(4).strokeColor(design.primary).rect(26, 26, width - 52, height - 52).stroke();
      doc.lineWidth(1).strokeColor(design.accent).rect(38, 38, width - 76, height - 76).stroke();
    } else if (design.layout === 'geometric') {
      doc.moveTo(0, 0).lineTo(width, 0).lineTo(width, 38).lineTo(0, 94).close().fillColor(design.primary).fill();
      doc.moveTo(0, height - 62).lineTo(width, height - 26).lineTo(width, height).lineTo(0, height).close().fillColor(design.accent).fill();
      doc.rect(0, 0, 15, height).fillColor(design.accent).fill();
    } else {
      doc.rect(0, 0, 18, height).fillColor(design.primary).fill();
      doc.rect(18, 0, 5, height).fillColor(design.accent).fill();
      doc.moveTo(70, 38).lineTo(width - 70, 38).lineWidth(2).strokeColor(design.primary).stroke();
      doc.moveTo(70, height - 38).lineTo(width - 70, height - 38).lineWidth(2).strokeColor(design.accent).stroke();
    }

    const clubName = event.club.name;
    const initials = clubName.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join('');
    doc.circle(width / 2, 92, 28).fillColor(design.primary).fill();
    doc.font('Helvetica-Bold').fontSize(15).fillColor('#ffffff').text(initials, width / 2 - 25, 82, { width: 50, align: 'center' });
    doc.font('Helvetica-Bold').fontSize(12).fillColor(design.primary).text(clubName.toUpperCase(), 70, 132, { width: width - 140, align: 'center', characterSpacing: 1 });
    doc.fontSize(30).fillColor('#172033').text('Certificate of Attendance', 70, 161, { width: width - 140, align: 'center' });
    doc.font('Helvetica').fontSize(13).fillColor('#64748b').text('This certificate is proudly presented to', 70, 216, { width: width - 140, align: 'center' });
    doc.font('Helvetica-Bold').fontSize(32).fillColor('#111827').text(userName, 100, 243, { width: width - 200, align: 'center', height: 46, ellipsis: true });
    doc.font('Helvetica').fontSize(13).fillColor('#64748b').text('in recognition of attending', 70, 294, { width: width - 140, align: 'center' });
    doc.font('Helvetica-Bold').fontSize(22).fillColor(design.primary).text(event.title, 90, 319, { width: width - 180, align: 'center', height: 32, ellipsis: true });
    doc.font('Helvetica').fontSize(11).fillColor('#64748b').text(new Date(event.startDate).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }), 70, 355, { width: width - 140, align: 'center' });

    const signatureY = 433;
    const leftX = 120;
    const rightX = width - 350;
    doc.moveTo(leftX, signatureY).lineTo(leftX + 200, signatureY).lineWidth(1).strokeColor('#94a3b8').stroke();
    doc.moveTo(rightX, signatureY).lineTo(rightX + 200, signatureY).lineWidth(1).strokeColor('#94a3b8').stroke();
    doc.font('Helvetica-Bold').fontSize(10).fillColor('#334155').text(event.club.lead?.name || 'Club Executive', leftX, signatureY + 7, { width: 200, align: 'center' });
    doc.font('Helvetica').fontSize(9).fillColor('#64748b').text('Club Executive', leftX, signatureY + 21, { width: 200, align: 'center' });
    doc.font('Helvetica-Bold').fontSize(10).fillColor('#334155').text(event.club.advisor?.name || 'Faculty Advisor', rightX, signatureY + 7, { width: 200, align: 'center' });
    doc.font('Helvetica').fontSize(9).fillColor('#64748b').text('Faculty Advisor', rightX, signatureY + 21, { width: 200, align: 'center' });

    doc.image(qrImage, width - 112, height - 112, { fit: [72, 72] });
    doc.font('Helvetica').fontSize(8).fillColor('#475569').text(`Verification code: ${verificationCode}`, 72, height - 58, { width: width - 220, ellipsis: true });
    doc.fontSize(7).fillColor('#64748b').text(`Issued ${new Date(issuedAt).toLocaleDateString('en-US')}. Scan the QR code to verify this certificate.`, 72, height - 45, { width: width - 220, ellipsis: true });
    doc.end();
  });
}

module.exports = { createCertificatePdf };
