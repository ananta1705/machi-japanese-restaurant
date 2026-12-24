import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const initialMenus = [
  {
    name: 'Signature Tonkotsu Ramen',
    description:
      'Kaldu kolagen rebusan 18 jam dengan chashu bakar lembut, telur ajitama, dan mi segar buatan fajar.',
    price: 58000,
    category: 'Ramen',
    isAvailable: true,
  },
  {
    name: 'Spicy Tantanmen Tokyo',
    description:
      'Kuah wijen pekat gurih berpadu chili oil aromatik buatan rumah dan daging cincang pedas.',
    price: 62000,
    category: 'Ramen',
    isAvailable: true,
  },
  {
    name: 'Uji Ceremonial Matcha Latte',
    description:
      'Ceremonial grade matcha asal Uji, Kyoto dikocok chasen bambu dengan susu segar.',
    price: 38000,
    category: 'Matcha',
    isAvailable: true,
  },
  {
    name: 'Crispy Pan-Fried Gyoza',
    description:
      'Pangsit isi ayam cincang dan kucai yang dipanggang garing dengan saus cuka hitam.',
    price: 34000,
    category: 'Sampingan',
    isAvailable: true,
  },
];

function resolveAdminSeedConfig() {
  const isProd = process.env.NODE_ENV === 'production';
  const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const envPassword = process.env.ADMIN_PASSWORD?.trim();
  const envName = process.env.ADMIN_NAME?.trim();

  if (isProd && (!envEmail || !envPassword)) {
    throw new Error(
      'ADMIN_EMAIL dan ADMIN_PASSWORD wajib diatur pada environment production sebelum menjalankan seed.',
    );
  }

  return {
    name: envName || 'Admin Machi',
    email: envEmail || 'admin@machi.id',
    password: envPassword || 'AdminMachi123!',
  };
}

async function main() {
  for (const menu of initialMenus) {
    await prisma.menu.upsert({
      where: { name: menu.name },
      update: {},
      create: menu,
    });
  }

  const adminConfig = resolveAdminSeedConfig();
  const adminPasswordHash = await bcrypt.hash(adminConfig.password, 10);
  await prisma.user.upsert({
    where: { email: adminConfig.email },
    update: {},
    create: {
      name: adminConfig.name,
      email: adminConfig.email,
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
    },
  });

  const [menuCount, userCount] = await Promise.all([
    prisma.menu.count(),
    prisma.user.count(),
  ]);
  console.log(
    `Seed selesai. Total menu: ${menuCount}, Total user: ${userCount}`,
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
