const { PDFDocument, rgb, StandardFonts } = require('pdf-lib');
const fs = require('fs');
const path = require('path');

async function generateCertificate(data, templatePath, positions, isPreview = false) {
  const ext = path.extname(templatePath).toLowerCase();
  const outputDir = path.join(__dirname, '..', 'certificates');
  
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  
  const fileName = `${data.name || 'certificate'}_Certificate.pdf`;
  const outputPath = path.join(outputDir, fileName);
  
  if (ext === '.pdf') {
    const existingPdf = fs.readFileSync(templatePath);
    const pdfDoc = await PDFDocument.load(existingPdf);
    const pages = pdfDoc.getPages();
    const page = pages[0];
    const { width, height } = page.getSize();
    
    const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const fontSize = 24;
    
    const defaultPositions = {
      name: { x: width / 2, y: height * 0.6 },
      college: { x: width / 2, y: height * 0.5 },
      year: { x: width / 2, y: height * 0.4 }
    };
    
    const pos = positions || defaultPositions;
    
    if (data.name) {
      const nameWidth = font.widthOfTextAtSize(data.name, fontSize);
      page.drawText(data.name, {
        x: pos.name?.x - nameWidth / 2 || width / 2 - nameWidth / 2,
        y: pos.name?.y || height * 0.6,
        size: fontSize,
        font: font,
        color: rgb(0, 0, 0)
      });
    }
    
    if (data.college) {
      const collegeWidth = font.widthOfTextAtSize(data.college, fontSize - 2);
      page.drawText(data.college, {
        x: pos.college?.x - collegeWidth / 2 || width / 2 - collegeWidth / 2,
        y: pos.college?.y || height * 0.5,
        size: fontSize - 2,
        font: font,
        color: rgb(0, 0, 0)
      });
    }
    
    if (data.year) {
      const yearWidth = font.widthOfTextAtSize(data.year, fontSize - 4);
      page.drawText(data.year, {
        x: pos.year?.x - yearWidth / 2 || width / 2 - yearWidth / 2,
        y: pos.year?.y || height * 0.4,
        size: fontSize - 4,
        font: font,
        color: rgb(0, 0, 0)
      });
    }
    
    const pdfBytes = await pdfDoc.save();
    fs.writeFileSync(outputPath, pdfBytes);
    
  } else {
    const imageBytes = fs.readFileSync(templatePath);
    let image;
    
    if (ext === '.png') {
      image = await PDFDocument.embedPng(imageBytes);
    } else {
      image = await PDFDocument.embedJpg(imageBytes);
    }
    
    const pdfDoc = await PDFDocument.create();
    const page = pdfDoc.addPage([image.width, image.height]);
    
    page.drawImage(image, {
      x: 0,
      y: 0,
      width: image.width,
      height: image.height
    });
    
    const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    
    const scale = Math.min(
      image.width / 800,
      image.height / 600
    );
    
    const defaultPositions = {
      name: { x: image.width / 2, y: image.height * 0.6 },
      college: { x: image.width / 2, y: image.height * 0.5 },
      year: { x: image.width / 2, y: image.height * 0.4 }
    };
    
    const pos = positions || defaultPositions;
    
    const fontSizeName = 30 * scale;
    const fontSizeCollege = 24 * scale;
    const fontSizeYear = 20 * scale;
    
    if (data.name) {
      const nameWidth = font.widthOfTextAtSize(data.name, fontSizeName);
      page.drawText(data.name, {
        x: pos.name?.x - nameWidth / 2 || image.width / 2 - nameWidth / 2,
        y: pos.name?.y || image.height * 0.6,
        size: fontSizeName,
        font: font,
        color: rgb(0, 0, 0)
      });
    }
    
    if (data.college) {
      const collegeWidth = font.widthOfTextAtSize(data.college, fontSizeCollege);
      page.drawText(data.college, {
        x: pos.college?.x - collegeWidth / 2 || image.width / 2 - collegeWidth / 2,
        y: pos.college?.y || image.height * 0.5,
        size: fontSizeCollege,
        font: font,
        color: rgb(0, 0, 0)
      });
    }
    
    if (data.year) {
      const yearWidth = font.widthOfTextAtSize(data.year, fontSizeYear);
      page.drawText(data.year, {
        x: pos.year?.x - yearWidth / 2 || image.width / 2 - yearWidth / 2,
        y: pos.year?.y || image.height * 0.4,
        size: fontSizeYear,
        font: font,
        color: rgb(0, 0, 0)
      });
    }
    
    const pdfBytes = await pdfDoc.save();
    fs.writeFileSync(outputPath, pdfBytes);
  }
  
  return outputPath;
}

module.exports = { generateCertificate };