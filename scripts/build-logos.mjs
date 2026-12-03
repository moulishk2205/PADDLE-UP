// Turns data/logos/*.svg into small trimmed images for the game. Run after replacing a logo: npm run logos
import fs from "fs"; import path from "path"; import sharp from "sharp";
const root = path.resolve(import.meta.dirname, ".."); const from = path.join(root, "data/logos"), to = path.join(root, "public/logos"); fs.mkdirSync(to, { recursive: true });
for (const f of fs.readdirSync(from).filter(f => f.endsWith(".svg"))) {
  const big = await sharp(path.join(from, f), { density: 432, limitInputPixels: false }).resize(1200, 1200, { fit: "inside" }).png().toBuffer();
  const out = await sharp(big).trim({ threshold: 8 }).resize(400, 400, { fit: "inside" }).webp({ quality: 88, alphaQuality: 95 }).toFile(path.join(to, f.replace(".svg", ".webp")));
  console.log(f, out.width + "x" + out.height, (out.size / 1024).toFixed(0) + "KB");
}
