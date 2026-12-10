require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');

const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'comunidade_universal_secret_2026';
const prisma = new PrismaClient();
const app = express();
app.use(cors());
app.use(express.json());

function nowPtBr() {
  return new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
}

async function seedInitialData() {
  if ((await prisma.service.count()) === 0) {
    await prisma.service.createMany({
      data: [
        { id: 'srv-dom', dayLabel: 'Domingo', timeLabel: '07h00, 09h30 e 18h00', title: 'Domingo do Senhor - Encontro com Deus', theme: 'Busca do Espirito Santo e Renovacao', description: 'Reuniao principal da semana para fortalecer a comunhao com Deus e a familia.', participants: 342 },
        { id: 'srv-seg', dayLabel: 'Segunda-feira', timeLabel: '08h00, 15h00 e 19h30', title: 'Congresso para o Sucesso', theme: 'Prosperidade e Portas Abertas', description: 'Direcao espiritual e visao para empreendedores, trabalhadores e vida profissional.', participants: 218 },
        { id: 'srv-qua', dayLabel: 'Quarta-feira', timeLabel: '10h00, 15h00 e 19h30', title: 'Noite da Salvacao', theme: 'Palavra e Fortalecimento da Fe', description: 'Estudo biblico para alimentar a fe no meio da semana.', participants: 189 },
        { id: 'srv-qui', dayLabel: 'Quinta-feira', timeLabel: '10h00 e 20h00', title: 'Terapia do Amor', theme: 'Casamentos e Vida Amorosa', description: 'Reuniao para casais e solteiros construirem uma vida amorosa abencoada.', participants: 276 },
        { id: 'srv-sex', dayLabel: 'Sexta-feira', timeLabel: '08h00, 12h00, 15h00 e 19h30', title: 'Sessao do Descarrego', theme: 'Libertacao Espiritual', description: 'Corrente de oracao pela paz no lar e libertacao espiritual.', participants: 310 },
        { id: 'srv-sab', dayLabel: 'Sabado', timeLabel: '07h00', title: 'Jejum das Causas Impossiveis', theme: 'Fe pelo Impossivel', description: 'Clamor matinal para apresentar causas dificeis no Altar.', participants: 195 }
      ]
    });
  }
  if ((await prisma.prayer.count()) === 0) {
    await prisma.prayer.createMany({
      data: [
        { userId: null, author: 'Ana Carolina M.', category: 'Familia e Casamento', message: 'Peco oracao pela restauracao do meu lar e paz na familia nesta semana.', prayingCount: 24, createdAt: nowPtBr() },
        { userId: null, author: 'Roberto Santos', category: 'Portas Abertas', message: 'Participei do Congresso para o Sucesso e aguardo resposta de emprego. Orem comigo!', prayingCount: 41, createdAt: nowPtBr() },
        { userId: null, author: 'Luciana Ferreira', category: 'Saude e Cura', message: 'Clamo pela saude da minha mae e forca para toda a casa.', prayingCount: 58, createdAt: nowPtBr() }
      ]
    });
  }
  const demo = await prisma.user.findUnique({ where: { email: 'membro@universal.org' } });
  if (!demo) {
    const created = await prisma.user.create({
      data: { name: 'Membro da Fe', email: 'membro@universal.org', passwordHash: bcrypt.hashSync('123456', 10), balance: 0, hideBalance: false, createdAt: nowPtBr() }
    });
    await prisma.serviceAttendance.upsert({
      where: { userId_serviceId: { userId: created.id, serviceId: 'srv-dom' } },
      update: { confirmed: true, updatedAt: nowPtBr() },
      create: { userId: created.id, serviceId: 'srv-dom', confirmed: true, updatedAt: nowPtBr() }
    });
  }
}

async function authMiddleware(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Token de autenticacao nao fornecido.' });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = await prisma.user.findUnique({ where: { id: Number(payload.userId) } });
    if (!user) return res.status(401).json({ error: 'Usuario nao encontrado.' });
    req.user = user;
    next();
  } catch (_) {
    return res.status(401).json({ error: 'Token invalido ou expirado.' });
  }
}

async function buildFullSnapshot(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  const blackCard = await prisma.blackCard.findUnique({ where: { userId } });
  const servicesRows = await prisma.service.findMany();
  const attendances = await prisma.serviceAttendance.findMany({ where: { userId } });
  const attMap = new Map(attendances.map(a => [a.serviceId, a.confirmed]));
  const prayersRows = await prisma.prayer.findMany({ orderBy: { id: 'desc' } });
  const userLikes = await prisma.prayerLike.findMany({ where: { userId } });
  const likedSet = new Set(userLikes.map(l => l.prayerId));
  const transactionsRows = await prisma.transaction.findMany({ where: { userId }, orderBy: { id: 'desc' } });
  const clientsRows = await prisma.client.findMany({ orderBy: { id: 'desc' } });
  return {
    user: { id: user.id, name: user.name, email: user.email, balance: Number(user.balance), hideBalance: Boolean(user.hideBalance) },
    blackCard: blackCard ? { holderName: blackCard.holderName, last4: blackCard.last4, nfcLimit: Number(blackCard.nfcLimit), blocked: Boolean(blackCard.blocked) } : null,
    services: servicesRows.map(s => ({ id: s.id, day: s.dayLabel, time: s.timeLabel, title: s.title, theme: s.theme, description: s.description, participants: s.participants, confirmed: attMap.get(s.id) || false })),
    prayers: prayersRows.map(p => ({ id: p.id, author: p.author, category: p.category, message: p.message, prayingCount: p.prayingCount, userPrayed: likedSet.has(p.id), createdAt: p.createdAt })),
    transactions: transactionsRows.map(t => ({ id: t.id, type: t.txType, method: t.method, title: t.title, subtitle: t.subtitle, amount: Number(t.amount), date: t.createdAt })),
    clients: clientsRows.map(c => ({ id: c.id, name: c.name, email: c.email, phone: c.phone, cpf: c.cpf || '', city: c.city || '', notes: c.notes || '', createdAt: c.createdAt }))
  };
}

app.get('/api/health', (req, res) => res.json({ status: 'ok', orm: 'prisma', timestamp: nowPtBr() }));

// ============================================================================
// CADASTRO DE CLIENTE NOVO (PRISMA)
// ============================================================================
app.get('/api/clients', async (req, res) => {
  try {
    const clients = await prisma.client.findMany({ orderBy: { id: 'desc' } });
    return res.json({ clients });
  } catch (err) {
    return res.status(500).json({ error: 'Erro ao buscar clientes.' });
  }
});

app.post('/api/clients', async (req, res) => {
  try {
    const { name, email, phone, cpf, city, notes } = req.body || {};
    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPhone = String(phone || '').trim();

    if (!cleanName || !cleanEmail || !cleanPhone) {
      return res.status(400).json({ error: 'Preencha nome, e-mail e telefone do cliente.' });
    }

    let creatorUserId = null;
    const header = req.headers.authorization || '';
    if (header.startsWith('Bearer ')) {
      try {
        const payload = jwt.verify(header.slice(7), JWT_SECRET);
        creatorUserId = Number(payload.userId) || null;
      } catch (_) {}
    }

    const created = await prisma.client.create({
      data: {
        userId: creatorUserId,
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        cpf: String(cpf || '').trim() || null,
        city: String(city || '').trim() || null,
        notes: String(notes || '').trim() || null,
        createdAt: nowPtBr()
      }
    });

    const snapshot = creatorUserId ? await buildFullSnapshot(creatorUserId) : null;
    return res.status(201).json({ client: created, data: snapshot });
  } catch (err) {
    return res.status(500).json({ error: 'Erro ao cadastrar cliente no Prisma.' });
  }
});

app.post('/api/auth/register', async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password || String(password).length < 4) return res.status(400).json({ error: 'Preencha nome, e-mail e senha (min. 4 caracteres).' });
  const normalizedEmail = String(email).trim().toLowerCase();
  if (await prisma.user.findUnique({ where: { email: normalizedEmail } })) return res.status(409).json({ error: 'Este e-mail ja esta cadastrado.' });
  const created = await prisma.user.create({ data: { name: String(name).trim(), email: normalizedEmail, passwordHash: bcrypt.hashSync(String(password), 10), balance: 0, hideBalance: false, createdAt: nowPtBr() } });
  await prisma.serviceAttendance.upsert({ where: { userId_serviceId: { userId: created.id, serviceId: 'srv-dom' } }, update: { confirmed: true, updatedAt: nowPtBr() }, create: { userId: created.id, serviceId: 'srv-dom', confirmed: true, updatedAt: nowPtBr() } });
  return res.status(201).json({ token: jwt.sign({ userId: created.id }, JWT_SECRET, { expiresIn: '30d' }), data: await buildFullSnapshot(created.id) });
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {};
  const user = await prisma.user.findUnique({ where: { email: String(email || '').trim().toLowerCase() } });
  if (!user || !bcrypt.compareSync(String(password || ''), user.passwordHash)) return res.status(401).json({ error: 'E-mail ou senha invalidos.' });
  return res.json({ token: jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '30d' }), data: await buildFullSnapshot(user.id) });
});

app.get('/api/bootstrap', authMiddleware, async (req, res) => res.json(await buildFullSnapshot(req.user.id)));

app.post('/api/wallet/toggle-visibility', authMiddleware, async (req, res) => {
  await prisma.user.update({ where: { id: req.user.id }, data: { hideBalance: !req.user.hideBalance } });
  return res.json(await buildFullSnapshot(req.user.id));
});

app.post('/api/wallet/pix-deposit', authMiddleware, async (req, res) => {
  const amount = Number(req.body?.amount);
  if (!amount || Number.isNaN(amount) || amount <= 0) return res.status(400).json({ error: 'Informe um valor maior que R$ 0,00.' });
  await prisma.$transaction([
    prisma.user.update({ where: { id: req.user.id }, data: { balance: { increment: amount } } }),
    prisma.transaction.create({ data: { userId: req.user.id, txType: 'deposit', method: 'pix', title: 'Deposito via Pix (Prisma)', subtitle: 'Recarga instantanea na carteira digital', amount, createdAt: nowPtBr() } })
  ]);
  return res.json(await buildFullSnapshot(req.user.id));
});

app.post('/api/wallet/contribute', authMiddleware, async (req, res) => {
  const amount = Number(req.body?.amount);
  const contribType = String(req.body?.contribType || 'Oferta').trim();
  const destination = String(req.body?.destination || 'Altar da Igreja').trim();
  const method = String(req.body?.method || 'wallet_offer').trim();
  const useWallet = req.body?.useWallet !== false;
  if (!amount || Number.isNaN(amount) || amount <= 0) return res.status(400).json({ error: 'Informe um valor maior que R$ 0,00.' });
  if (useWallet && amount > Number(req.user.balance)) return res.status(400).json({ error: 'Saldo insuficiente na carteira.' });
  const ops = [];
  if (useWallet) ops.push(prisma.user.update({ where: { id: req.user.id }, data: { balance: { decrement: amount } } }));
  ops.push(prisma.transaction.create({ data: { userId: req.user.id, txType: 'contribution', method, title: `${contribType} - Igreja Universal`, subtitle: destination, amount, createdAt: nowPtBr() } }));
  await prisma.$transaction(ops);
  return res.json(await buildFullSnapshot(req.user.id));
});

app.post('/api/black-card/link', authMiddleware, async (req, res) => {
  const holderName = String(req.body?.holderName || '').trim().toUpperCase();
  const rawNumber = String(req.body?.cardNumber || '').replace(/\D/g, '');
  const nfcLimit = Number(req.body?.nfcLimit ?? 500);
  if (!holderName || rawNumber.length < 4 || Number.isNaN(nfcLimit) || nfcLimit < 10) return res.status(400).json({ error: 'Dados do Cartao Black invalidos.' });
  const last4 = rawNumber.slice(-4);
  await prisma.blackCard.upsert({ where: { userId: req.user.id }, update: { holderName, last4, nfcLimit, blocked: false, updatedAt: nowPtBr() }, create: { userId: req.user.id, holderName, last4, nfcLimit, blocked: false, updatedAt: nowPtBr() } });
  return res.json(await buildFullSnapshot(req.user.id));
});

app.post('/api/black-card/toggle-block', authMiddleware, async (req, res) => {
  const card = await prisma.blackCard.findUnique({ where: { userId: req.user.id } });
  if (!card) return res.status(404).json({ error: 'Nenhum Cartao Black vinculado.' });
  await prisma.blackCard.update({ where: { userId: req.user.id }, data: { blocked: !card.blocked, updatedAt: nowPtBr() } });
  return res.json(await buildFullSnapshot(req.user.id));
});

app.delete('/api/black-card', authMiddleware, async (req, res) => {
  await prisma.blackCard.deleteMany({ where: { userId: req.user.id } });
  return res.json(await buildFullSnapshot(req.user.id));
});

app.post('/api/pos/tap-offer', authMiddleware, async (req, res) => {
  const card = await prisma.blackCard.findUnique({ where: { userId: req.user.id } });
  if (!card) return res.status(400).json({ error: 'Vincule seu Cartao Black antes de usar a maquininha.' });
  if (card.blocked) return res.status(400).json({ error: 'Seu Cartao Black esta bloqueado.' });
  const purpose = String(req.body?.purpose || 'Oferta Alcada no Altar').trim();
  const amount = Number(req.body?.amount);
  const useWallet = req.body?.useWallet !== false;
  if (!amount || Number.isNaN(amount) || amount <= 0) return res.status(400).json({ error: 'Informe um valor valido.' });
  if (amount > Number(card.nfcLimit)) return res.status(400).json({ error: 'Valor excede o limite NFC.' });
  if (useWallet && amount > Number(req.user.balance)) return res.status(400).json({ error: 'Saldo insuficiente na carteira.' });
  const ops = [];
  if (useWallet) ops.push(prisma.user.update({ where: { id: req.user.id }, data: { balance: { decrement: amount } } }));
  ops.push(prisma.transaction.create({ data: { userId: req.user.id, txType: 'contribution', method: 'black_card_pos', title: `${purpose} (Cartao Black)`, subtitle: `Maquininha NFC • Final ${card.last4}`, amount, createdAt: nowPtBr() } }));
  await prisma.$transaction(ops);
  return res.json(await buildFullSnapshot(req.user.id));
});

app.post('/api/services/:id/toggle-attendance', authMiddleware, async (req, res) => {
  const serviceId = req.params.id;
  const srv = await prisma.service.findUnique({ where: { id: serviceId } });
  if (!srv) return res.status(404).json({ error: 'Culto nao encontrado.' });
  const att = await prisma.serviceAttendance.findUnique({ where: { userId_serviceId: { userId: req.user.id, serviceId } } });
  const nextConfirmed = !(att?.confirmed ?? false);
  const nextParticipants = nextConfirmed ? srv.participants + 1 : Math.max(0, srv.participants - 1);
  await prisma.$transaction([
    prisma.service.update({ where: { id: serviceId }, data: { participants: nextParticipants } }),
    prisma.serviceAttendance.upsert({ where: { userId_serviceId: { userId: req.user.id, serviceId } }, update: { confirmed: nextConfirmed, updatedAt: nowPtBr() }, create: { userId: req.user.id, serviceId, confirmed: nextConfirmed, updatedAt: nowPtBr() } })
  ]);
  return res.json(await buildFullSnapshot(req.user.id));
});

app.post('/api/prayers', authMiddleware, async (req, res) => {
  const author = String(req.body?.author || req.user.name || 'Membro da Fe').trim();
  const category = String(req.body?.category || 'Proposito de Fe').trim();
  const message = String(req.body?.message || '').trim();
  if (!message) return res.status(400).json({ error: 'Escreva seu pedido de oracao.' });
  const created = await prisma.prayer.create({ data: { userId: req.user.id, author, category, message, prayingCount: 1, createdAt: nowPtBr() } });
  await prisma.prayerLike.upsert({ where: { userId_prayerId: { userId: req.user.id, prayerId: created.id } }, update: {}, create: { userId: req.user.id, prayerId: created.id } });
  return res.status(201).json(await buildFullSnapshot(req.user.id));
});

app.post('/api/prayers/:id/toggle-pray', authMiddleware, async (req, res) => {
  const prayerId = Number(req.params.id);
  const prayer = await prisma.prayer.findUnique({ where: { id: prayerId } });
  if (!prayer) return res.status(404).json({ error: 'Pedido de oracao nao encontrado.' });
  const existingLike = await prisma.prayerLike.findUnique({ where: { userId_prayerId: { userId: req.user.id, prayerId } } });
  if (existingLike) {
    await prisma.$transaction([
      prisma.prayerLike.delete({ where: { id: existingLike.id } }),
      prisma.prayer.update({ where: { id: prayerId }, data: { prayingCount: Math.max(0, prayer.prayingCount - 1) } })
    ]);
  } else {
    await prisma.$transaction([
      prisma.prayerLike.create({ data: { userId: req.user.id, prayerId } }),
      prisma.prayer.update({ where: { id: prayerId }, data: { prayingCount: { increment: 1 } } })
    ]);
  }
  return res.json(await buildFullSnapshot(req.user.id));
});

app.post('/api/reset', authMiddleware, async (req, res) => {
  await prisma.$transaction([
    prisma.user.update({ where: { id: req.user.id }, data: { balance: 0, hideBalance: false } }),
    prisma.blackCard.deleteMany({ where: { userId: req.user.id } }),
    prisma.transaction.deleteMany({ where: { userId: req.user.id } }),
    prisma.serviceAttendance.deleteMany({ where: { userId: req.user.id } }),
    prisma.serviceAttendance.create({ data: { userId: req.user.id, serviceId: 'srv-dom', confirmed: true, updatedAt: nowPtBr() } })
  ]);
  return res.json(await buildFullSnapshot(req.user.id));
});

(async () => {
  await seedInitialData();
  app.listen(PORT, '0.0.0.0', () => console.log(`Servidor Prisma rodando em http://0.0.0.0:${PORT}`));
})();