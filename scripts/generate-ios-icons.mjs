import { mkdir, copyFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const master = "resources/icon.png";
const splash = "resources/splash.png";
const iconDir = "ios/App/App/Assets.xcassets/AppIcon.appiconset";
const splashDir = "ios/App/App/Assets.xcassets/Splash.imageset";
const extraDir = "resources/ios-icons";

const sizes = [
  { name: "icon-20.png", size: 20 },
  { name: "icon-20@2x.png", size: 40 },
  { name: "icon-20@3x.png", size: 60 },
  { name: "icon-29.png", size: 29 },
  { name: "icon-29@2x.png", size: 58 },
  { name: "icon-29@3x.png", size: 87 },
  { name: "icon-40.png", size: 40 },
  { name: "icon-40@2x.png", size: 80 },
  { name: "icon-40@3x.png", size: 120 },
  { name: "icon-60@2x.png", size: 120 },
  { name: "icon-60@3x.png", size: 180 },
  { name: "icon-76.png", size: 76 },
  { name: "icon-76@2x.png", size: 152 },
  { name: "icon-83.5@2x.png", size: 167 },
  { name: "AppIcon-512@2x.png", size: 1024 },
];

await mkdir(extraDir, { recursive: true });
await mkdir(iconDir, { recursive: true });

for (const icon of sizes) {
  const dest = path.join(extraDir, icon.name);
  await sharp(master).resize(icon.size, icon.size).png().toFile(dest);
  await copyFile(dest, path.join(iconDir, icon.name));
}

await copyFile(splash, path.join(splashDir, "splash-2732x2732.png"));
await copyFile(splash, path.join(splashDir, "splash-2732x2732-1.png"));
await copyFile(splash, path.join(splashDir, "splash-2732x2732-2.png"));
console.log("ios icons ready");
