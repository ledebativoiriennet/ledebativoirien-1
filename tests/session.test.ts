// Écrit en base : à lancer sur une base jetable, jamais sur celle du site.
import test from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";

const onTestDb = process.env.DATABASE_URL?.includes("ldi-test") ?? false;

test("un rôle retiré ou un mot de passe changé prend effet tout de suite", { skip: !onTestDb && "DATABASE_URL doit contenir « ldi-test »" }, async () => {
  const { authOptions } = await import("../src/lib/auth");
  const { prisma } = await import("../src/lib/prisma");
  const { id } = await prisma.user.create({
    data: { email: `t${Date.now()}@example.test`, name: "T", role: "ADMIN", password: await bcrypt.hash("initial-pass", 4) },
  });
  const email = (await prisma.user.findUniqueOrThrow({ where: { id } })).email!;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const provider = (authOptions.providers[0] as any).options;
  const login = (password: string) => provider.authorize({ email, password }, { headers: { "x-real-ip": "1.2.3.4" } });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const jwt = (token: any, user?: any) => authOptions.callbacks!.jwt!({ token, user } as any);

  const token = await jwt({}, await login("initial-pass"));
  assert.equal((await jwt({ ...token })).role, "ADMIN");

  await prisma.user.update({ where: { id }, data: { role: "USER" } });
  assert.equal((await jwt({ ...token })).role, "USER");

  await prisma.user.update({ where: { id }, data: { password: await bcrypt.hash("nouveau-pass", 4) } });
  await assert.rejects(async () => jwt({ ...token }), /révoquée/);

  for (let i = 0; i < 10; i++) await assert.rejects(login("mauvais"), /incorrects/);
  await assert.rejects(login("nouveau-pass"), /Trop de tentatives/);

  await prisma.user.delete({ where: { id } });
  await prisma.$disconnect();
});
