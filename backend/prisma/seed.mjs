import 'dotenv/config';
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

async function main() {
  for (const menu of initialMenus) {
    await prisma.menu.upsert({
      where: { name: menu.name },
      update: {},
      create: menu,
    });
  }
  const count = await prisma.menu.count();
  console.log(`Seed selesai. Total menu di PostgreSQL: ${count}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
