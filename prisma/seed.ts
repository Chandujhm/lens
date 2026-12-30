import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { brands, categories, products } from "../src/data/catalog";
import { hashPassword } from "../src/lib/password";

class SeedInputError extends Error {}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new SeedInputError("DATABASE_URL must be configured before seeding the database.");
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function seed() {
  await prisma.$transaction(async (tx) => {
  const categoryIds = new Map<string, string>();
  const brandIds = new Map<string, string>();

  for (const [sortOrder, category] of categories.entries()) {
    const saved = await tx.category.upsert({
      where: { slug: category.slug },
      update: {},
      create: { slug: category.slug, name: category.name, sortOrder },
    });
    categoryIds.set(category.slug, saved.id);
  }

  for (const brand of brands) {
    const saved = await tx.brand.upsert({
      where: { slug: brand.slug },
      update: {},
      create: brand,
    });
    brandIds.set(brand.slug, saved.id);
  }

  for (const product of products) {
    const categoryId = categoryIds.get(product.category.slug);
    const brandId = brandIds.get(product.brand.slug);
    if (!categoryId || !brandId) {
      throw new SeedInputError(`Missing seed relation for ${product.sku}`);
    }

    await tx.product.upsert({
      where: { slug: product.slug },
      update: {},
      create: {
        sku: product.sku,
        slug: product.slug,
        name: product.name,
        description: product.description,
        type: product.category.productType,
        frameType: product.frameType,
        shape: product.shape,
        material: product.material,
        gender: product.gender,
        pricePaise: product.pricePaise,
        compareAtPaise: product.compareAtPaise,
        rating: product.rating,
        reviewCount: product.reviewCount,
        isNew: product.isNew,
        isBestseller: product.isBestseller,
        isTryOnReady: product.isTryOnReady,
        brandId,
        categoryId,
        variants: {
          create: product.colors.map((color, index) => ({
            sku: `${product.sku}-${index + 1}`,
            colorName: color.name,
            colorHex: color.hex,
            size: "Medium",
            inventory: {
              create: { available: product.stock },
            },
          })),
        },
      },
    });
  }

  const coupons = [
    { code: "SIRI10", description: "10% off a first Siri order", discountType: "PERCENT", value: 10 },
    { code: "SIRICIRCLE", description: "Member offer sample", discountType: "FIXED", value: 50000 },
    { code: "PAIRUP", description: "Buy one, get one offer sample", discountType: "BOGO", value: 0 },
  ];

  for (const coupon of coupons) {
    await tx.coupon.upsert({
      where: { code: coupon.code },
      update: {},
      create: coupon,
    });
  }

  const credentials = [
    {
      email: process.env.ADMIN_EMAIL?.trim().toLowerCase(),
      password: process.env.ADMIN_PASSWORD,
      role: "ADMIN" as const,
      name: "Siri Glasses Admin",
    },
    {
      email: process.env.CUSTOMER_EMAIL?.trim().toLowerCase(),
      password: process.env.CUSTOMER_PASSWORD,
      role: "CUSTOMER" as const,
      name: process.env.CUSTOMER_NAME?.trim() || "Siri Customer",
    },
  ];
  const configuredEmails = credentials.flatMap((account) => account.email ? [account.email] : []);
  if (new Set(configuredEmails).size !== configuredEmails.length) {
    throw new SeedInputError("ADMIN_EMAIL and CUSTOMER_EMAIL must be different.");
  }

  for (const account of credentials) {
    if (Boolean(account.email) !== Boolean(account.password)) {
      throw new SeedInputError(`Set both the email and password variables for the ${account.role.toLowerCase()} seed account.`);
    }
    if (!account.email || !account.password) continue;
    if (account.password.length < 12 || account.password.length > 128) {
      throw new SeedInputError(`The ${account.role.toLowerCase()} seed password must be between 12 and 128 characters.`);
    }
  }

  for (const account of credentials) {
    if (!account.email || !account.password) continue;
    const existing = await tx.user.findUnique({
      where: { email: account.email },
      select: { role: true },
    });
    if (existing) {
      if (existing.role !== account.role) {
        throw new SeedInputError(`The configured ${account.role.toLowerCase()} email already belongs to a different account role; no account was changed.`);
      }
      continue;
    }
    await tx.user.create({
      data: {
        email: account.email,
        name: account.name,
        passwordHash: await hashPassword(account.password),
        role: account.role,
      },
    });
  }

  console.info(`Ensured ${products.length} sample products, ${brands.length} brands, and ${categories.length} categories; existing records were preserved.`);
  }, { maxWait: 10_000, timeout: 60_000 });
}

seed()
  .catch((error: unknown) => {
    const details = error && typeof error === "object"
      ? {
          code: "code" in error && typeof error.code === "string" ? error.code : null,
          name: "name" in error && typeof error.name === "string" ? error.name : "UnknownError",
        }
      : { code: null, name: "UnknownError" };
    const message = error instanceof SeedInputError ? error.message : "A database or seed operation failed.";
    console.error("Siri Glasses database seed failed.", { ...details, message });
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
