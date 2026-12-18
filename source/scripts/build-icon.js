const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const rawPngToIco = require('png-to-ico');
const pngToIco = rawPngToIco.default || rawPngToIco;

async function main() {
  const svgPath = path.join(__dirname, '../public/Torix_Desktop_icon.svg');
  const buildDir = path.join(__dirname, '../build');
  if (!fs.existsSync(buildDir)) {
    fs.mkdirSync(buildDir, { recursive: true });
  }

  const sizes = [16, 24, 32, 48, 64, 128, 256];
  const pngBuffers = [];

  for (const s of sizes) {
    const buf = await sharp(svgPath, { density: 300 })
      .resize(s, s)
      .png()
      .toBuffer();
    pngBuffers.push(buf);
  }

  // Also save a 512x512 and 1024x1024 png for electron-builder / public icons
  const icon512 = await sharp(svgPath, { density: 300 })
    .resize(512, 512)
    .png()
    .toBuffer();
  fs.writeFileSync(path.join(buildDir, 'icon.png'), icon512);

  const icon1024 = await sharp(svgPath, { density: 300 })
    .resize(1024, 1024)
    .png()
    .toBuffer();
  fs.writeFileSync(path.join(buildDir, 'icon-1024.png'), icon1024);

  // Convert multi-size pngs to icon.ico
  const icoBuffer = await pngToIco(pngBuffers);
  const icoPath = path.join(buildDir, 'icon.ico');
  fs.writeFileSync(icoPath, icoBuffer);

  console.log(`Successfully generated:`);
  console.log(`- ${icoPath} (${icoBuffer.length} bytes)`);
  console.log(`- ${path.join(buildDir, 'icon.png')} (${icon512.length} bytes)`);
}

main().catch((err) => {
  console.error('Failed to generate icons:', err);
  process.exit(1);
});
