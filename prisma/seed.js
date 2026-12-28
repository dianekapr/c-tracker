// DEMO DATA ONLY, for local development. Everything belongs to a separate demo
// account and is named "DEMO", so it never mixes with a real collection.
// The prices are invented and say nothing about any real market.
import { randomBytes } from 'node:crypto';
import { createDb } from '@archive/shared/db';
import { createUser } from '@archive/shared/users';

const EMAIL = 'demo@example.test';

if (process.env.NODE_ENV !== 'development') {
  console.error('Seeding is only allowed with NODE_ENV=development');
  process.exit(1);
}

const db = createDb(process.env.DATABASE_URL);
const daysAgo = (days) => new Date(new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10));
const idr = (amount) => ({ currency: 'IDR', fxRate: 1, fxBasis: 'RATE', amount });

try {
  if (await db.user.findUnique({ where: { email: EMAIL } })) {
    console.log(`Demo account already exists (${EMAIL}); nothing changed.`);
  } else {
    const password = process.env.DEMO_PASSWORD || `Aa1-${randomBytes(12).toString('base64url')}`;
    const user = await createUser(db, { email: EMAIL, password });

    await db.$transaction(async (tx) => {
      const categories = await tx.category.findMany();
      const categoryId = (slug) => categories.find((c) => c.slug === slug).id;
      const group = await tx.group.create({
        data: {
          createdById: user.id,
          name: 'DEMO Group',
          members: { create: ['DEMO Member A', 'DEMO Member B'].map((name) => ({ name, createdById: user.id })) },
          eras: { create: [{ name: 'DEMO Era', createdById: user.id }] },
          units: { create: [{ name: 'DEMO Unit', createdById: user.id }] },
        },
        include: { members: true, eras: true, units: true },
      });

      const items = [
        { name: 'DEMO photocard (member)', category: 'photocard', memberId: group.members[0].id },
        { name: 'DEMO photocard (unit)', category: 'photocard', unit: true, activity: 'UNIT' },
        { name: 'DEMO album', category: 'album' },
      ];
      for (const [index, { category, unit, ...item }] of items.entries()) {
        await tx.collectionItem.create({
          data: {
            ...item,
            unitId: unit ? group.units[0].id : null,
            userId: user.id,
            catalogNo: index + 1,
            categoryId: categoryId(category),
            groupId: group.id,
            eraId: group.eras[0].id,
            condition: 'NEAR_MINT',
            notes: 'DEMO DATA',
          },
        });
      }
      await tx.user.update({ where: { id: user.id }, data: { nextCatalogNo: items.length + 1 } });

      const first = await tx.collectionItem.findFirst({ where: { userId: user.id, catalogNo: 1 } });
      await tx.purchase.create({
        data: {
          itemId: first.id,
          purchasedOn: daysAgo(100),
          seller: 'DEMO seller',
          costs: {
            create: [
              // 10,000 KRW at an invented rate of 11.5, plus IDR shipping.
              { kind: 'ITEM', amount: 10000, currency: 'KRW', fxRate: 11.5, fxBasis: 'RATE', amountIdr: 115000 },
              { kind: 'SHIPPING', ...idr(20000), amountIdr: 20000 },
            ],
          },
        },
      });

      const observation = (type, price, days) => {
        const { amount, ...money } = idr(price);
        return {
          itemId: first.id,
          type,
          status: type === 'SALE' ? 'SOLD' : 'ACTIVE',
          ...money,
          price: amount,
          priceIdr: amount,
          observedOn: daysAgo(days),
          source: 'DEMO DATA',
        };
      };
      await tx.marketObservation.createMany({
        data: [
          observation('SALE', 150000, 40),
          observation('SALE', 170000, 12),
          observation('LISTING', 250000, 5),
        ],
      });
    });

    console.log(`Demo account: ${EMAIL}`);
    if (!process.env.DEMO_PASSWORD) console.log(`Password (shown once): ${password}`);
  }
} finally {
  await db.$disconnect();
}
