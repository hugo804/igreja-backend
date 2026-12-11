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

const DEFAULT_PORTAL_SETTINGS = {
  portalName: 'Comunidade Universal',
  portalSubtitle: 'Portal da Fé & Carteira Digital',
  badgeLabel: 'Portal da Fé',
  heroTitle: 'Sua carteira digital e comunidade em um só lugar.',
  heroDescription: 'Faça login ou crie sua conta para acessar o saldo Pix, o Cartão Black do Dizimista, a maquininha da igreja, cultos e o mural de oração.',
  verseText: 'Cada um contribua segundo propôs no seu coração; não com tristeza, ou por necessidade; porque Deus ama ao que dá com alegria.',
  verseReference: '2 Coríntios 9:7',
  primaryColor: '#0B1E3B',
  accentColor: '#C8102E',
  goldColor: '#D4AF37'
};

function nowPtBr() {
  return new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
}

function isUserAdmin(user) {
  if (!user) return false;
  const email = String(user.email || '').toLowerCase();
  const adminEmails = String(process.env.ADMIN_EMAILS || 'admin@universal.org')
    .split(',')
    .map(s => s.trim().toLowerCase())
    .filter(Boolean);
  return user.role === 'ADMIN' || adminEmails.includes(email);
}

async function getPortalSettings() {
  try {
    if (prisma.portalSetting) {
      const row = await prisma.portalSetting.findUnique({ where: { id: 1 } });
      if (row) {
        return { ...DEFAULT_PORTAL_SETTINGS, ...row };
      }
    }
  } catch (_) {}
  return { ...DEFAULT_PORTAL_SETTINGS };
}

async function savePortalSettings(nextSettings) {
  const merged = { ...DEFAULT_PORTAL_SETTINGS, ...(nextSettings || {}) };
  try {
    if (prisma.portalSetting) {
      const saved = await prisma.portalSetting.upsert({
        where: { id: 1 },
        update: {
          portalName: merged.portalName,
          portalSubtitle: merged.portalSubtitle,
          badgeLabel: merged.badgeLabel,
          heroTitle: merged.heroTitle,
          heroDescription: merged.heroDescription,
          verseText: merged.verseText,
          verseReference: merged.verseReference,
          primaryColor: merged.primaryColor,
          accentColor: merged.accentColor,
          goldColor: merged.goldColor,
          updatedAt: nowPtBr()
        },
        create: {
          id: 1,
          portalName: merged.portalName,
          portalSubtitle: merged.portalSubtitle,
          badgeLabel: merged.badgeLabel,
          heroTitle: merged.heroTitle,
          heroDescription: merged.heroDescription,
          verseText: merged.verseText,
          verseReference: merged.verseReference,
          primaryColor: merged.primaryColor,
          accentColor: merged.accentColor,
          goldColor: merged.goldColor,
          updatedAt: nowPtBr()
        }
      });
      return { ...DEFAULT_PORTAL_SETTINGS, ...saved };
    }
  } catch (_) {}

  // Fallback caso o modelo portalSetting ainda não tenha sido migrado no schema.prisma
  await prisma.service.upsert({
    where: { id: '__portal_settings__' },
    update: {
      title: merged.portalName,
      theme: merged.portalSubtitle,
      description: JSON.stringify(merged),
      dayLabel: 'Config',
      timeLabel: 'Sistema'
    },
    create: {
      id: '__portal_settings__',
      dayLabel: 'Config',
      timeLabel: 'Sistema',
      title: merged.portalName,
      theme: merged.portalSubtitle,
      description: JSON.stringify(merged),
      participants: 0
    }
  });
  return merged;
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
  const admin = await prisma.user.findUnique({ where: { email: 'admin@universal.org' } });
  if (!admin) {
    await prisma.user.create({
      data: { name: 'Administrador do Portal', email: 'admin@universal.org', passwordHash: bcrypt.hashSync('admin123', 10), balance: 0, hideBalance: false, createdAt: nowPtBr() }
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

async function adminMiddleware(req, res, next) {
  if (!isUserAdmin(req.user)) {
    return res.status(403).json({ error: 'Acesso restrito a administradores do sistema.' });
  }
  next();
}

async function buildFullSnapshot(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  const blackCard = await prisma.blackCard.findUnique({ where: { userId } });
  const allServices = await prisma.service.findMany();

  let portalSettings = await getPortalSettings();
  const internalCfg = allServices.find(s => s.id === '__portal_settings__');
  if (internalCfg && internalCfg.description) {
    try {
      portalSettings = { ...portalSettings, ...JSON.parse(internalCfg.description) };
    } catch (_) {}
  }

  const servicesRows = allServices.filter(s => s.id !== '__portal_settings__');
  const attendances = await prisma.serviceAttendance.findMany({ where: { userId } });
  const attMap = new Map(attendances.map(a => [a.serviceId, a.confirmed]));
  const prayersRows = await prisma.prayer.findMany({ orderBy: { id: 'desc' } });
  const userLikes = await prisma.prayerLike.findMany({ where: { userId } });
  const likedSet = new Set(userLikes.map(l => l.prayerId));
  const transactionsRows = await prisma.transaction.findMany({ where: { userId }, orderBy: { id: 'desc' } });
  const clientsRows = await prisma.client.findMany({ orderBy: { id: 'desc' } });

  return {
    user: { id: user.id, name: user.name, email: user.email, role: isUserAdmin(user) ? 'ADMIN' : 'MEMBER', balance: Number(user.balance), hideBalance: Boolean(user.hideBalance) },
    portalSettings,
    blackCard: blackCard ? { holderName: blackCard.holderName, last4: blackCard.last4, nfcLimit: Number(blackCard.nfcLimit), blocked: Boolean(blackCard.blocked) } : null,
    services: servicesRows.map(s => ({ id: s.id, day: s.dayLabel, time: s.timeLabel, title: s.title, theme: s.theme, description: s.description, participants: s.participants, confirmed: attMap.get(s.id) || false })),
    prayers: prayersRows.map(p => ({ id: p.id, author: p.author, category: p.category, message: p.message, prayingCount: p.prayingCount, userPrayed: likedSet.has(p.id), createdAt: p.createdAt })),
    transactions: transactionsRows.map(t => ({ id: t.id, type: t.txType, method: t.method, title: t.title, subtitle: t.subtitle, amount: Number(t.amount), date: t.createdAt })),
    clients: clientsRows.map(c => ({ id: c.id, name: c.name, email: c.email, phone: c.phone, cpf: c.cpf || '', city: c.city || '', notes: c.notes || '', createdAt: c.createdAt }))
  };
}

app.get('/api/health', (req, res) => res.json({ status: 'ok', orm: 'prisma', timestamp: nowPtBr() }));

app.get('/api/portal-settings', async (req, res) => {
  const settings = await getPortalSettings();
  return res.json({ portalSettings: settings });
});

app.put('/api/admin/portal-settings', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const saved = await savePortalSettings(req.body || {});
    return res.json({ portalSettings: saved, data: await buildFullSnapshot(req.user.id) });
  } catch (err) {
    return res.status(500).json({ error: 'Erro ao salvar personalizacao do portal.' });
  }
});

// ============================================================================
// ADMINISTRAÇÃO DE CULTOS (CRUD COMPLETO)
// ============================================================================




app.delete('/api/admin/services/:id', async (req, res) => {
  try {
    const serviceId = req.params.id;
    await prisma.serviceAttendance.deleteMany({ where: { serviceId } });
    await prisma.service.delete({ where: { id: serviceId } });
    return res.json({ deletedId: serviceId, data: await buildFullSnapshot(req.user.id) });
  } catch (err) {
    return res.status(500).json({ error: 'Erro ao excluir culto.' });
  }
});

// ============================================================================
// ADMINISTRAÇÃO DE ORAÇÕES (EDITAR / MODERAR / EXCLUIR)
// ============================================================================
app.put('/api/admin/prayers/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const prayerId = Number(req.params.id);
    const existing = await prisma.prayer.findUnique({ where: { id: prayerId } });
    if (!existing) return res.status(404).json({ error: 'Pedido de oracao nao encontrado.' });

    const { author, category, message, prayingCount } = req.body || {};
    const updated = await prisma.prayer.update({
      where: { id: prayerId },
      data: {
        author: author !== undefined ? String(author).trim() : existing.author,
        category: category !== undefined ? String(category).trim() : existing.category,
        message: message !== undefined ? String(message).trim() : existing.message,
        prayingCount: prayingCount !== undefined && Number.isFinite(Number(prayingCount))
          ? Math.max(0, Number(prayingCount))
          : existing.prayingCount
      }
    });
    return res.json({ prayer: updated, data: await buildFullSnapshot(req.user.id) });
  } catch (err) {
    return res.status(500).json({ error: 'Erro ao editar pedido de oracao.' });
  }
});

async function adminOnlyMiddleware(req, res, next) {
  try {
    const authHeader = String(req.headers.authorization || '').trim();
    const token = authHeader.toLowerCase().startsWith('bearer ')
      ? authHeader.slice(7).trim()
      : authHeader;

    if (!token) {
      return res.status(401).json({ error: 'Token de autenticacao nao informado.' });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    const rawId = decoded?.userId ?? decoded?.id ?? req.user?.id;
    const userId = Number(rawId);

    if (!Number.isFinite(userId) || userId <= 0) {
      return res.status(401).json({ error: 'Usuario invalido no token.' });
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, adm: true }
    });

    const hasAdmin = Boolean(dbUser?.adm) || Boolean(decoded?.adm) || Boolean(req.user?.adm);
    if (!dbUser || !hasAdmin) {
      return res.status(403).json({ error: 'Acesso restrito a administrador do sistema.' });
    }

    req.user = { ...req.user, ...dbUser, adm: true };
    return next();
  } catch (err) {
    console.error('Erro em adminOnlyMiddleware:', err);
    return res.status(401).json({ error: 'Sessao invalida ou expirada.' });
  }
}



app.delete('/api/admin/prayers/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const prayerId = Number(req.params.id);
    await prisma.prayerLike.deleteMany({ where: { prayerId } });
    await prisma.prayer.delete({ where: { id: prayerId } });
    return res.json({ deletedId: prayerId, data: await buildFullSnapshot(req.user.id) });
  } catch (err) {
    return res.status(500).json({ error: 'Erro ao excluir pedido de oracao.' });
  }
});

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
  try {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const adm = Boolean(req.body?.adm === true || req.body?.adm === 'true');

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Nome, e-mail e senha são obrigatórios.' });
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ error: 'E-mail já cadastrado.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const nowStr = new Date().toISOString();

    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        adm,
        balance: 0,
        hideBalance: false,
        createdAt: nowStr
      },
      select: {
        id: true,
        name: true,
        email: true,
        adm: true,
        balance: true,
        hideBalance: true,
        createdAt: true
      }
    });

    const token = jwt.sign(
      { id: user.id, email: user.email, adm: user.adm },
      process.env.JWT_SECRET || 'segredo_jwt',
      { expiresIn: '7d' }
    );

    return res.status(201).json({
      ok: true,
      token,
      user
    });
  } catch (err) {
    console.error('Erro em POST /api/auth/register:', err);
    return res.status(500).json({ error: 'Erro ao cadastrar usuário.' });
  }
});
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {};
  const user = await prisma.user.findUnique({
    where: { email: String(email || '').trim().toLowerCase() }
  });

  if (!user || !bcrypt.compareSync(String(password || ''), user.passwordHash)) {
    return res.status(401).json({ error: 'E-mail ou senha invalidos.' });
  }

  const isAdm = Boolean(user.adm) || isUserAdmin(user);

  return res.json({
    token: jwt.sign({ userId: user.id, adm: isAdm }, JWT_SECRET, { expiresIn: '30d' }),
    adm: isAdm,
    role: isAdm ? 'ADMIN' : 'MEMBER',
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      adm: isAdm
    },
    data: await buildFullSnapshot(user.id)
  });
});
app.get('/api/bootstrap', authMiddleware, async (req, res) => res.json(await buildFullSnapshot(req.user.id)));

app.post('/api/wallet/toggle-visibility', authMiddleware, async (req, res) => {
  await prisma.user.update({ where: { id: req.user.id }, data: { hideBalance: !req.user.hideBalance } });
  return res.json(await buildFullSnapshot(req.user.id));
});

app.post('/api/wallet/pix-deposit', authMiddleware, async (req, res) => {
  const amount = Number(req.body?.amount);
  if (!amount || Number.isNaN(amount) || amount <= 0) {
    return res.status(400).json({ error: 'Informe um valor maior que R$ 0,00.' });
  }
  await prisma.$transaction([
    prisma.user.update({ where: { id: req.user.id }, data: { balance: { increment: amount } } }),
    prisma.transaction.create({
      data: {
        userId: req.user.id,
        txType: 'deposit',
        method: 'pix',
        title: 'PIX',
        subtitle: 'Recarga na carteira digital',
        amount,
        createdAt: nowPtBr()
      }
    })
  ]);
  return res.json(await buildFullSnapshot(req.user.id));
});


app.get('/api/wallet/balance', authMiddleware, async (req, res) => {
  try {
    const freshUser = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!freshUser) {
      return res.status(404).json({ error: 'Usuario nao encontrado.' });
    }
    const snapshot = await buildFullSnapshot(req.user.id);
    return res.json({
      userId: freshUser.id,
      name: freshUser.name,
      balance: Number(freshUser.balance),
      hideBalance: Boolean(freshUser.hideBalance),
      updatedAt: nowPtBr(),
      data: snapshot
    });
  } catch (err) {
    console.error('Erro em GET /api/wallet/balance:', err);
    return res.status(500).json({ error: 'Erro ao consultar saldo.' });
  }
});

app.post('/api/wallet/contribute', authMiddleware, async (req, res) => {
  try {
    const amount = Number(req.body?.amount);
    if (!amount || Number.isNaN(amount) || amount <= 0) {
      return res.status(400).json({ error: 'Informe um valor maior que R$ 0,00.' });
    }

    const rawKind = String(
      req.body?.contributionKind ??
      req.body?.category ??
      req.body?.contribType ??
      req.body?.type ??
      'Oferta'
    ).trim();

    const normalizedKind = rawKind
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

    const isTithe = normalizedKind.includes('dizim') || normalizedKind.startsWith('dz');
    const kindLabel = isTithe ? 'Dízimo' : 'Oferta';

    const purpose = String(
      req.body?.purpose ??
      req.body?.serviceOrPurpose ??
      req.body?.serviceDay ??
      req.body?.workTarget ??
      req.body?.destination ??
      (isTithe ? 'Fidelidade no Altar' : 'Propósito no Altar')
    ).trim();

    const method = String(req.body?.method || 'wallet_offer').trim();
    const useWallet = req.body?.useWallet !== false;

    const txTitle = `${kindLabel} • ${purpose}`;
    const txSubtitle = `${kindLabel} - ${purpose}`;

    await prisma.$transaction(async (tx) => {
      const currentUser = await tx.user.findUnique({ where: { id: req.user.id } });
      if (!currentUser) {
        throw new Error('USER_NOT_FOUND');
      }

      const currentBalance = Number(currentUser.balance);
      if (useWallet && amount > currentBalance) {
        throw new Error('INSUFFICIENT_BALANCE');
      }

      if (useWallet) {
        await tx.user.update({
          where: { id: req.user.id },
          data: { balance: { decrement: amount } }
        });
      }

      await tx.transaction.create({
        data: {
          userId: req.user.id,
          txType: isTithe ? 'tithe' : 'contribution',
          method,
          title: txTitle,
          subtitle: txSubtitle,
          amount,
          createdAt: nowPtBr()
        }
      });
    });

    const snapshot = await buildFullSnapshot(req.user.id);
    return res.json({
      contribution: {
        kind: kindLabel,
        purpose,
        amount,
        balance: snapshot.user.balance
      },
      data: snapshot
    });
  } catch (err) {
    if (err?.message === 'USER_NOT_FOUND') {
      return res.status(404).json({ error: 'Usuario nao encontrado.' });
    }
    if (err?.message === 'INSUFFICIENT_BALANCE') {
      return res.status(400).json({ error: 'Saldo insuficiente na carteira.' });
    }
    console.error('Erro em POST /api/wallet/contribute:', err);
    return res.status(500).json({ error: 'Erro ao registrar dizimo ou oferta.' });
  }
});

app.get('/api/services', async (req, res) => {
  try {
    const allServices = await prisma.service.findMany();
    const services = allServices
      .filter(s => s.id !== '__portal_settings__')
      .map(s => ({
        id: s.id,
        day: s.dayLabel,
        time: s.timeLabel,
        title: s.title,
        theme: s.theme,
        description: s.description,
        participants: s.participants
      }));
    return res.json({ services });
  } catch (err) {
    console.error('Erro em GET /api/services:', err);
    return res.status(500).json({ error: 'Erro ao consultar dias de culto.' });
  }
});

app.get('/api/wallet/services', authMiddleware, async (req, res) => {
  try {
    const allServices = await prisma.service.findMany();
    const services = allServices
      .filter(s => s.id !== '__portal_settings__')
      .map(s => ({
        id: s.id,
        day: s.dayLabel,
        time: s.timeLabel,
        title: s.title,
        theme: s.theme
      }));
    return res.json({ services });
  } catch (err) {
    console.error('Erro em GET /api/wallet/services:', err);
    return res.status(500).json({ error: 'Erro ao consultar cultos da carteira.' });
  }
});


// GET geral: lista os cultos e quantas pessoas confirmaram presença em cada um
// GET /api/services/attendance
// Retorna contagem, status do usuário logado e lista de nomes confirmados por culto

// GET por culto: retorna quantas pessoas confirmaram presença em um culto específico
// 1. Rota que o seu app já chama na tela de cultos: GET /api/services/attendance


app.get('/api/services/attendance', async (req, res) => {
  try {
    let currentUid = null;
    const header = req.headers.authorization || '';
    if (header.startsWith('Bearer ')) {
      try {
        const payload = jwt.verify(header.slice(7), JWT_SECRET);
        currentUid = Number(payload.userId) || null;
      } catch (_) {}
    }

    const services = await prisma.service.findMany({
      where: { id: { not: '__portal_settings__' } }
    });

    const attendances = await prisma.serviceAttendance.findMany({
      where: { confirmed: true }
    });

    const userIds = Array.from(
      new Set(
        attendances
          .map((a) => Number(a.userId))
          .filter((id) => Number.isInteger(id) && id > 0)
      )
    );

    const users = userIds.length
      ? await prisma.user.findMany({
          where: { id: { in: userIds } }
        })
      : [];

    const userNameById = new Map();
    for (const u of users) {
      const displayName = String(u.name ?? u.fullName ?? u.userName ?? u.email ?? '').trim();
      if (displayName) {
        userNameById.set(Number(u.id), displayName);
      }
    }

    const byService = new Map();
    for (const att of attendances) {
      const sid = String(att.serviceId ?? '');
      if (!sid) continue;

      if (!byService.has(sid)) {
        byService.set(sid, {
          userConfirmed: false,
          membersMap: new Map()
        });
      }

      const bucket = byService.get(sid);
      const uid = Number(att.userId);

      if (currentUid && uid === currentUid) {
        bucket.userConfirmed = true;
      }

      const memberName = userNameById.get(uid);
      if (memberName && !bucket.membersMap.has(uid)) {
        bucket.membersMap.set(uid, {
          id: uid,
          name: memberName
        });
      }
    }

    return res.status(200).json({
      ok: true,
      services: services.map((srv) => {
        const bucket = byService.get(srv.id);
        const confirmedMembers = bucket ? Array.from(bucket.membersMap.values()) : [];
        const dayVal = String(srv.dayLabel ?? srv.day ?? '').trim();
        const timeVal = String(srv.timeLabel ?? srv.time ?? '').trim();
        const themeVal = String(srv.theme ?? srv.category ?? '').trim();
        const categoryVal = String(srv.category ?? srv.theme ?? '').trim();
        const descriptionVal = String(srv.description ?? '').trim();
        const participantsVal = Number.isFinite(Number(srv.participants))
          ? Number(srv.participants)
          : confirmedMembers.length;

        return {
          serviceId: srv.id,
          id: srv.id,
          title: String(srv.title ?? '').trim(),
          day: dayVal,
          dayLabel: dayVal,
          time: timeVal,
          timeLabel: timeVal,
          category: categoryVal,
          theme: themeVal,
          description: descriptionVal,
          participants: participantsVal,
          confirmedCount: confirmedMembers.length,
          userConfirmed: bucket ? bucket.userConfirmed : false,
          confirmedMembers
        };
      })
    });
  } catch (err) {
    console.error('Erro em GET /api/services/attendance:', err);
    return res.status(500).json({
      ok: false,
      message: 'Erro ao consultar presenças confirmadas.'
    });
  }
});



app.get('/api/admin/factory-reset', async (req, res) => {
  try {
    await prisma.$transaction(async (tx) => {
      // 1. Apaga registros relacionados primeiro para não bater em chave estrangeira
      await tx.serviceAttendance.deleteMany({});
      await tx.prayerLike.deleteMany({});
      await tx.prayer.deleteMany({});
      await tx.transaction.deleteMany({});
      await tx.blackCard.deleteMany({});
      await tx.client.deleteMany({});

      // 2. Exclui todos os usuários que não são ADM (adm === false)
      await tx.user.deleteMany({
        where: {
          adm: false
        }
      });

      // 3. Opcional: zera o saldo da conta ADM mantendo a conta intacta
      await tx.user.updateMany({
        where: {
          adm: true
        },
        data: {
          balance: 0
        }
      });
    });

    return res.status(200).json({
      ok: true,
      message: 'Sistema zerado mantendo apenas a conta do administrador.'
    });
  } catch (err) {
    console.error('Erro em GET /api/admin/factory-reset:', err);
    return res.status(500).json({
      ok: false,
      message: 'Erro ao zerar os dados do sistema.',
      detail: err?.message || String(err)
    });
  }
});

// POST explícito para salvar se o usuário vai (confirmed: true/false) e devolver contagem + snapshot
app.post('/api/services/:id/attendance', authMiddleware, async (req, res) => {
  try {
    const serviceId = req.params.id;
    const srv = await prisma.service.findUnique({ where: { id: serviceId } });
    if (!srv || serviceId === '__portal_settings__') {
      return res.status(404).json({ error: 'Culto nao encontrado.' });
    }

    const existing = await prisma.serviceAttendance.findUnique({
      where: { userId_serviceId: { userId: req.user.id, serviceId } }
    });

    const nextConfirmed = typeof req.body?.confirmed === 'boolean'
      ? req.body.confirmed
      : !(existing?.confirmed ?? false);

    await prisma.$transaction(async (tx) => {
      await tx.serviceAttendance.upsert({
        where: { userId_serviceId: { userId: req.user.id, serviceId } },
        update: { confirmed: nextConfirmed, updatedAt: nowPtBr() },
        create: { userId: req.user.id, serviceId, confirmed: nextConfirmed, updatedAt: nowPtBr() }
      });

      const totalConfirmed = await tx.serviceAttendance.count({
        where: { serviceId, confirmed: true }
      });

      await tx.service.update({
        where: { id: serviceId },
        data: { participants: totalConfirmed }
      });
    });

    const confirmedCount = await prisma.serviceAttendance.count({
      where: { serviceId, confirmed: true }
    });

    return res.json({
      serviceId,
      confirmed: nextConfirmed,
      confirmedCount,
      data: await buildFullSnapshot(req.user.id)
    });
  } catch (err) {
    console.error('Erro em POST /api/services/:id/attendance:', err);
    return res.status(500).json({ error: 'Erro ao salvar presenca no culto.' });
  }
});

app.get('/api/prayers/delete-all', async (req, res) => {
  try {
    let deletedCount = 0;

    if (prisma.prayerRequest) {
      const deletedPrayers = await prisma.prayerRequest.deleteMany({});
      deletedCount += Number(deletedPrayers?.count || 0);
    }

    if (prisma.prayer) {
      const deletedPrayersAlt = await prisma.prayer.deleteMany({});
      deletedCount += Number(deletedPrayersAlt?.count || 0);
    }

    if (prisma.prayerLike) {
      await prisma.prayerLike.deleteMany({});
    }

    return res.json({
      ok: true,
      deletedCount,
      prayers: [],
      message: `${deletedCount} pedido(s) de oração excluído(s) do banco de dados.`
    });
  } catch (err) {
    console.error('Erro em GET /api/prayers/delete-all:', err);
    return res.status(500).json({
      error: 'Erro ao excluir todos os pedidos de oração do banco de dados.'
    });
  }
});


app.get('/api/wallet', authMiddleware, async (req, res) => {
  try {
    const freshUser = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!freshUser) {
      return res.status(404).json({ error: 'Usuario nao encontrado.' });
    }
    const snapshot = await buildFullSnapshot(req.user.id);
    return res.json({
      balance: Number(freshUser.balance),
      hideBalance: Boolean(freshUser.hideBalance),
      transactions: snapshot.transactions,
      data: snapshot
    });
  } catch (err) {
    return res.status(500).json({ error: 'Erro ao consultar carteira.' });
  }
});




app.post('/api/black-card/link', authMiddleware, async (req, res) => {
  try {
    const holderName = String(req.body?.holderName || '').trim().toUpperCase();
    const rawNumber = String(req.body?.cardNumber || req.body?.number || req.body?.last4 || '').replace(/\D/g, '');
    const last4 = String(
      req.body?.last4 || (rawNumber.length >= 4 ? rawNumber.slice(-4) : rawNumber)
    ).trim();
    const cardNumber = rawNumber || last4;
    const nfcLimit = Number(req.body?.nfcLimit ?? 500);
    const nowStr = new Date().toISOString();

    if (!last4) {
      return res.status(400).json({ error: 'Informe um número de cartão válido.' });
    }

    // Impede que 2 usuários diferentes usem o mesmo cartão
    const existingByCard = await prisma.blackCard.findFirst({
      where: {
        OR: [
          { last4 },
          ...(cardNumber ? [{ cardNumber }] : [])
        ]
      }
    });

    if (existingByCard && Number(existingByCard.userId) !== Number(req.user.id)) {
      return res.status(409).json({
        error: 'Este cartão já está vinculado a outro usuário.'
      });
    }

    const existingForUser = await prisma.blackCard.findUnique({
      where: { userId: Number(req.user.id) }
    });

    if (existingForUser) {
      await prisma.blackCard.update({
        where: { id: existingForUser.id },
        data: {
          holderName: holderName || existingForUser.holderName,
          cardNumber: cardNumber || existingForUser.cardNumber,
          last4,
          nfcLimit: Number.isFinite(nfcLimit) ? nfcLimit : existingForUser.nfcLimit,
          updatedAt: nowStr
        }
      });
    } else {
      await prisma.blackCard.create({
        data: {
          userId: Number(req.user.id),
          holderName: holderName || 'MEMBRO DA FE',
          cardNumber,
          last4,
          blocked: false,
          nfcLimit: Number.isFinite(nfcLimit) ? nfcLimit : 500,
          updatedAt: nowStr
        }
      });
    }

    const snapshot = await buildFullSnapshot(req.user.id);
    return res.json({
      ok: true,
      message: 'Cartão vinculado com sucesso.',
      data: snapshot
    });
  } catch (err) {
    console.error('Erro em POST /api/black-card/link:', err);
    return res.status(500).json({ error: 'Erro ao vincular o cartão na API.' });
  }
});





// 1. Consultar de quem é o cartão e qual o saldo do usuário pelo número na URL
// Exemplo: GET /api/black-card/lookup/000001
app.get('/api/black-card/lookup/:cardNumber', async (req, res) => {
  try {
    const rawCard = String(req.params?.cardNumber || '').replace(/\D/g, '').trim();
    const last4 = rawCard.length >= 4 ? rawCard.slice(-4) : rawCard;

    if (!rawCard) {
      return res.status(400).json({ error: 'Informe o número do cartão na URL.' });
    }

    const card = await prisma.blackCard.findFirst({
      where: {
        OR: [
          { cardNumber: rawCard },
          { last4: rawCard },
          ...(last4 ? [{ last4 }, { cardNumber: last4 }] : [])
        ]
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            balance: true,
            hideBalance: true
          }
        }
      }
    });

    if (!card || !card.user) {
      return res.status(404).json({ error: 'Cartão não encontrado ou sem usuário vinculado.' });
    }

    const balance = Number(card.user.balance ?? 0);

    return res.json({
      ok: true,
      cardNumber: card.cardNumber || card.last4,
      last4: card.last4,
      holderName: card.holderName,
      blocked: Boolean(card.blocked),
      nfcLimit: Number(card.nfcLimit ?? 500),
      owner: {
        id: card.user.id,
        name: card.user.name,
        email: card.user.email
      },
      balance
    });
  } catch (err) {
    console.error('Erro em GET /api/black-card/lookup/:cardNumber:', err);
    return res.status(500).json({ error: 'Erro ao consultar cartão.' });
  }
});

// 2. Descontar valor do saldo do usuário dono do cartão via GET /:cardNumber/:amount
// Exemplo: GET /api/black-card/charge/000001/90
app.get('/api/black-card/charge/:cardNumber/:amount', async (req, res) => {
  try {
    const rawCard = String(req.params?.cardNumber || '').replace(/\D/g, '').trim();
    const last4 = rawCard.length >= 4 ? rawCard.slice(-4) : rawCard;
    const rawAmount = String(req.params?.amount || '').replace(',', '.').trim();
    const amount = Number(rawAmount);

    if (!rawCard) {
      return res.status(400).json({ error: 'Informe o número do cartão na URL.' });
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: 'Informe um valor maior que zero na URL.' });
    }

    const card = await prisma.blackCard.findFirst({
      where: {
        OR: [
          { cardNumber: rawCard },
          { last4: rawCard },
          ...(last4 ? [{ last4 }, { cardNumber: last4 }] : [])
        ]
      },
      include: {
        user: true
      }
    });

    if (!card || !card.user) {
      return res.status(404).json({ error: 'Cartão não encontrado ou sem usuário vinculado.' });
    }

    if (card.blocked) {
      return res.status(400).json({ error: 'Este cartão está bloqueado.' });
    }

    const nfcLimit = Number(card.nfcLimit ?? 500);
    if (amount > nfcLimit) {
      return res.status(400).json({
        error: `O valor excede o limite NFC do cartão (máximo R$ ${nfcLimit.toFixed(2)}).`,
        nfcLimit,
        requestedAmount: amount
      });
    }

    const currentBalance = Number(card.user.balance ?? 0);
    if (currentBalance < amount) {
      return res.status(400).json({
        error: 'Saldo insuficiente para descontar esse valor.',
        ownerName: card.user.name,
        currentBalance,
        requestedAmount: amount
      });
    }

    const nowStr = new Date().toISOString();
    const updatedUser = await prisma.user.update({
      where: { id: card.user.id },
      data: {
        balance: {
          decrement: amount
        }
      }
    });

    if (prisma.transaction) {
      await prisma.transaction.create({
        data: {
          userId: card.user.id,
          txType: 'debit',
          method: 'black_card',
          contributionType: null,
          serviceDay: null,
          workTarget: null,
          title: `Débito Cartão ${card.cardNumber || card.last4}`,
          subtitle: `Desconto de R$ ${amount.toFixed(2)} • Titular: ${card.holderName}`,
          amount,
          createdAt: nowStr
        }
      });
    }

    const newBalance = Number(updatedUser.balance ?? 0);

    return res.json({
      ok: true,
      message: `Descontado R$ ${amount.toFixed(2)} do saldo de ${card.user.name}.`,
      cardNumber: card.cardNumber || card.last4,
      nfcLimit,
      owner: {
        id: card.user.id,
        name: card.user.name,
        email: card.user.email
      },
      previousBalance: currentBalance,
      debitedAmount: amount,
      balance: newBalance
    });
  } catch (err) {
    console.error('Erro em GET /api/black-card/charge/:cardNumber/:amount:', err);
    return res.status(500).json({ error: 'Erro ao descontar saldo do cartão.' });
  }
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

app.delete('/api/prayers/:id', async (req, res) => {
  try {
    const rawId = decodeURIComponent(String(req.params?.id || '').trim());
    const prayerId = Number(rawId);

    if (!Number.isInteger(prayerId) || prayerId <= 0) {
      return res.status(400).json({ error: 'ID de pedido de oração inválido.' });
    }

    const prayer = await prisma.prayer.findUnique({ where: { id: prayerId } });
    if (!prayer) {
      return res.status(404).json({ error: 'Pedido de oração não encontrado.' });
    }

    const numericPrayerId = Number(prayer.id);
    const currentUserId = Number(req.user?.id);

    await prisma.$transaction([
      prisma.prayerLike.deleteMany({ where: { prayerId: numericPrayerId } }),
      prisma.prayer.delete({ where: { id: numericPrayerId } })
    ]);

    const snapshot = typeof buildFullSnapshot === 'function'
      ? await buildFullSnapshot(currentUserId)
      : undefined;

    return res.status(200).json({
      ok: true,
      deletedId: numericPrayerId,
      ...(snapshot ? { data: snapshot } : {})
    });
  } catch (err) {
    console.error('Erro em DELETE /api/prayers/:id:', err);
    return res.status(500).json({
      error: 'Erro ao excluir pedido de oração.',
      detail: err?.message || 'Erro desconhecido'
    });
  }
});

function normalizePurposeName(raw) {
  const txt = String(raw || '').trim();
  if (!txt) return 'Propósito Geral';
  const lower = txt.toLowerCase();
  if (lower.includes('reforma') || lower.includes('templo')) return 'Reforma do Templo';
  if (lower.includes('culto') || lower.includes('semana')) return 'Culto desta Semana';
  if (lower.includes('dízimo') || lower.includes('dizimo')) return 'Dízimos do Altar';
  if (lower.includes('missão') || lower.includes('missoes') || lower.includes('missões')) return 'Missões e Evangelismo';
  if (lower.includes('família') || lower.includes('familia')) return 'Família e Casamento';
  if (lower.includes('saúde') || lower.includes('saude') || lower.includes('cura')) return 'Saúde e Cura';
  return txt;
}

function parsePtBrDate(rawDate) {
  if (!rawDate) return null;
  const direct = new Date(rawDate);
  if (!Number.isNaN(direct.getTime())) return direct;

  // Suporta formatos como "11/12/2026, 10:59:30" ou "11/12/2026"
  const match = String(rawDate).match(/^(\d{2})\/(\d{2})\/(\d{4})(?:,\s*(\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]) - 1;
  const year = Number(match[3]);
  const hour = Number(match[4] || 0);
  const minute = Number(match[5] || 0);
  const second = Number(match[6] || 0);
  return new Date(year, month, day, hour, minute, second);
}

function isWithinPeriod(dateObj, period) {
  if (!period || period === 'all') return true;
  if (!dateObj) return true;

  const now = new Date();
  const diffMs = now.getTime() - dateObj.getTime();
  const diffDays = diffMs / (1000 * 60 * 60 * 24);

  if (period === 'week') return diffDays <= 7;
  if (period === 'month') return diffDays <= 30;
  return true;
}

app.get('/api/admin/purpose-report', authMiddleware, async (req, res) => {
  try {
    const isAdmin = typeof isUserAdmin === 'function'
      ? isUserAdmin(req.user)
      : String(req.user?.role || '').toLowerCase() === 'admin';

    if (!isAdmin) {
      return res.status(403).json({
        ok: false,
        error: 'Acesso restrito a administradores.'
      });
    }

    const filterPurpose = String(req.query?.purpose || '').trim();
    const filterPeriod = String(req.query?.period || 'all').trim().toLowerCase(); // all | week | month

    // Ajuste o nome do model caso suas contribuições fiquem em `transaction`, `contribution` ou `walletTransaction`
    const delegate = prisma.transaction || prisma.contribution || prisma.walletTransaction;
    const rows = delegate
      ? await delegate.findMany({ orderBy: { id: 'desc' } })
      : [];

    const filteredRows = rows.filter((row) => {
      const txType = String(row.type || '').toLowerCase();
      // Considera contribuições/saídas/ofertas/dízimos (exclui depósitos PIX puros se quiser focar em propósitos,
      // ou mantém tudo que tiver propósito/oferta/dízimo)
      const isContribution = txType !== 'deposit';
      if (!isContribution) return false;

      const parsedDate = parsePtBrDate(row.createdAt || row.date || row.timestamp);
      if (!isWithinPeriod(parsedDate, filterPeriod)) return false;

      const rawPurpose =
        row.purpose ||
        row.proposito ||
        row.motivo ||
        row.subtitle ||
        row.category ||
        row.title ||
        'Propósito Geral';

      const normPurpose = normalizePurposeName(rawPurpose);
      if (
        filterPurpose &&
        filterPurpose.toLowerCase() !== 'todos' &&
        filterPurpose.toLowerCase() !== 'all'
      ) {
        return normPurpose.toLowerCase() === filterPurpose.toLowerCase() ||
          String(rawPurpose).toLowerCase().includes(filterPurpose.toLowerCase());
      }
      return true;
    });

    const groupedMap = new Map();

    // Garante que os propósitos principais apareçam no relatório mesmo zerados quando não há filtro específico
    if (!filterPurpose || filterPurpose.toLowerCase() === 'todos' || filterPurpose.toLowerCase() === 'all') {
      for (const defaultName of ['Culto desta Semana', 'Reforma do Templo']) {
        groupedMap.set(defaultName, {
          purpose: defaultName,
          totalAmount: 0,
          count: 0,
          averageAmount: 0,
          items: []
        });
      }
    }

    for (const row of filteredRows) {
      const rawPurpose =
        row.purpose ||
        row.proposito ||
        row.motivo ||
        row.subtitle ||
        row.category ||
        row.title ||
        'Propósito Geral';
      const purposeName = normalizePurposeName(rawPurpose);
      const amount = Number(row.amount || 0);

      if (!groupedMap.has(purposeName)) {
        groupedMap.set(purposeName, {
          purpose: purposeName,
          totalAmount: 0,
          count: 0,
          averageAmount: 0,
          items: []
        });
      }

      const bucket = groupedMap.get(purposeName);
      bucket.totalAmount = Number((bucket.totalAmount + amount).toFixed(2));
      bucket.count += 1;
      bucket.items.push({
        id: row.id,
        title: row.title || 'Oferta / Contribuição',
        subtitle: row.subtitle || purposeName,
        amount,
        createdAt: row.createdAt || row.date || ''
      });
    }

    const purposes = Array.from(groupedMap.values())
      .map((p) => ({
        ...p,
        averageAmount: p.count > 0 ? Number((p.totalAmount / p.count).toFixed(2)) : 0
      }))
      .sort((a, b) => b.totalAmount - a.totalAmount);

    const totalAmount = Number(
      purposes.reduce((acc, p) => acc + p.totalAmount, 0).toFixed(2)
    );
    const totalCount = purposes.reduce((acc, p) => acc + p.count, 0);

    const purposesWithShare = purposes.map((p) => ({
      ...p,
      percentage: totalAmount > 0 ? Number(((p.totalAmount / totalAmount) * 100).toFixed(1)) : 0
    }));

    return res.status(200).json({
      ok: true,
      filters: {
        purpose: filterPurpose || 'ALL',
        period: filterPeriod
      },
      summary: {
        totalAmount,
        totalCount,
        purposesCount: purposesWithShare.length
      },
      purposes: purposesWithShare
    });
  } catch (err) {
    console.error('Erro em GET /api/admin/purpose-report:', err);
    return res.status(500).json({
      ok: false,
      error: 'Erro ao gerar relatório de propósitos.'
    });
  }});

app.get('/api/black-card', authMiddleware, async (req, res) => {
  try {
    const card = await prisma.blackCard.findUnique({
      where: { userId: req.user.id }
    });

    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, name: true, email: true, balance: true, hideBalance: true }
    });

    const snapshot = await buildFullSnapshot(req.user.id);

    return res.json({
      ok: true,
      linked: Boolean(card),
      blackCard: card
        ? {
            id: card.id,
            userId: card.userId,
            holderName: card.holderName || user?.name || 'MEMBRO DA FÉ',
            cardNumber: card.cardNumber || card.last4,
            last4: card.last4,
            nfcLimit: Number(card.nfcLimit ?? 500),
            blocked: Boolean(card.blocked),
            updatedAt: card.updatedAt
          }
        : null,
      data: snapshot
    });
  } catch (err) {
    console.error('Erro em GET /api/black-card:', err);
    return res.status(500).json({ error: 'Erro ao consultar cartão vinculado.' });
  }
});




// ============================================================================
// ORAÇÕES (CONSULTAR GET, CRIAR POST, ORAR E EXCLUIR DELETE)
// ============================================================================
app.get('/api/prayers', async (req, res) => {
  try {
    let authUserId = null;
    const header = req.headers.authorization || '';
    if (header.startsWith('Bearer ')) {
      try {
        const payload = jwt.verify(header.slice(7), JWT_SECRET);
        authUserId = Number(payload.userId) || null;
      } catch (_) {}
    }

    const prayersRows = await prisma.prayer.findMany({ orderBy: { id: 'desc' } });
    let likedSet = new Set();
    if (authUserId) {
      const userLikes = await prisma.prayerLike.findMany({ where: { userId: authUserId } });
      likedSet = new Set(userLikes.map(l => l.prayerId));
    }

    const prayers = prayersRows.map(p => ({
      id: p.id,
      userId: p.userId,
      author: p.author,
      category: p.category,
      message: p.message,
      prayingCount: p.prayingCount,
      userPrayed: likedSet.has(p.id),
      createdAt: p.createdAt
    }));

    return res.json({ prayers });
  } catch (err) {
    return res.status(500).json({ error: 'Erro ao consultar pedidos de oracao.' });
  }
});

app.post('/api/prayers', authMiddleware, async (req, res) => {
  try {
    const author = String(req.body?.author || req.user.name || 'Membro da Fe').trim();
    const category = String(req.body?.category || 'Proposito de Fe').trim();
    const message = String(req.body?.message || '').trim();
    if (!message) {
      return res.status(400).json({ error: 'Escreva seu pedido de oracao.' });
    }

    const created = await prisma.prayer.create({
      data: {
        userId: req.user.id,
        author,
        category,
        message,
        prayingCount: 1,
        createdAt: nowPtBr()
      }
    });

    await prisma.prayerLike.upsert({
      where: { userId_prayerId: { userId: req.user.id, prayerId: created.id } },
      update: {},
      create: { userId: req.user.id, prayerId: created.id }
    });

    const snapshot = await buildFullSnapshot(req.user.id);
    return res.status(201).json({
      prayer: {
        id: created.id,
        userId: created.userId,
        author: created.author,
        category: created.category,
        message: created.message,
        prayingCount: created.prayingCount,
        userPrayed: true,
        createdAt: created.createdAt
      },
      data: snapshot
    });
  } catch (err) {
    return res.status(500).json({ error: 'Erro ao salvar pedido de oracao.' });
  }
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

// Dashboard administrativo completo (dízimos, ofertas, ranking, presenças, cartões e NFC)
app.get('/api/admin/dashboard', async (req, res) => {
  try {
    const [users, services, attendances, prayers, blackCards, transactions] = await Promise.all([
      prisma.user.findMany({
        select: {
          id: true,
          name: true,
          email: true,
          balance: true,
          createdAt: true
        }
      }),
      prisma.service.findMany({
        orderBy: { id: 'asc' }
      }),
      prisma.serviceAttendance.findMany({
        where: { confirmed: true }
      }),
      prisma.prayer.findMany({
        orderBy: { id: 'desc' }
      }),
      prisma.blackCard.findMany(),
      prisma.transaction.findMany({
        orderBy: { id: 'desc' }
      })
    ]);

    const cardByUserId = new Map();
    for (const c of blackCards) {
      cardByUserId.set(Number(c.userId), c);
    }

    const confirmedCountByService = new Map();
    const confirmedServicesByUser = new Map();
    for (const att of attendances) {
      const sId = String(att.serviceId);
      confirmedCountByService.set(sId, (confirmedCountByService.get(sId) || 0) + 1);

      const uId = Number(att.userId);
      const currentList = confirmedServicesByUser.get(uId) || [];
      currentList.push(sId);
      confirmedServicesByUser.set(uId, currentList);
    }

    let totalTithe = 0;
    let totalOffering = 0;
    let totalDeposit = 0;
    let totalNfcSpent = 0;

    const memberStatsMap = new Map();
    for (const u of users) {
      const uid = Number(u.id);
      memberStatsMap.set(uid, {
        id: uid,
        name: u.name,
        email: u.email,
        balance: Number(u.balance ?? 0),
        titheAmount: 0,
        offeringAmount: 0,
        totalDonated: 0,
        depositAmount: 0,
        nfcSpent: 0,
        nfcTxCount: 0,
        confirmedServicesCount: (confirmedServicesByUser.get(uid) || []).length,
        confirmedServicesIds: confirmedServicesByUser.get(uid) || [],
        card: cardByUserId.get(uid) || null
      });
    }

    const nfcPayments = [];

    for (const tx of transactions) {
      const uid = Number(tx.userId);
      const amount = Number(tx.amount ?? 0);
      const txType = String(tx.txType || '').toLowerCase();
      const contribType = String(tx.contributionType || '').toLowerCase();
      const titleLower = String(tx.title || '').toLowerCase();
      const methodLower = String(tx.method || '').toLowerCase();

      const isDeposit = txType === 'deposit' || methodLower === 'pix';
      const isTithe =
        !isDeposit &&
        (txType === 'tithe' ||
          contribType.includes('dizimo') ||
          contribType.includes('dízimo') ||
          titleLower.includes('dizimo') ||
          titleLower.includes('dízimo'));
      const isOffering = !isDeposit && !isTithe;
      const isNfcOrCard =
        methodLower.includes('nfc') ||
        methodLower.includes('card') ||
        methodLower.includes('black') ||
        titleLower.includes('nfc') ||
        titleLower.includes('cartão') ||
        titleLower.includes('cartao');

      if (isDeposit) totalDeposit += amount;
      if (isTithe) totalTithe += amount;
      if (isOffering) totalOffering += amount;
      if (isNfcOrCard) totalNfcSpent += amount;

      const stat = memberStatsMap.get(uid);
      if (stat) {
        if (isDeposit) stat.depositAmount += amount;
        if (isTithe) {
          stat.titheAmount += amount;
          stat.totalDonated += amount;
        }
        if (isOffering) {
          stat.offeringAmount += amount;
          stat.totalDonated += amount;
        }
        if (isNfcOrCard) {
          stat.nfcSpent += amount;
          stat.nfcTxCount += 1;
        }
      }

      if (isNfcOrCard) {
        nfcPayments.push({
          id: tx.id,
          userId: uid,
          memberName: stat?.name || `Usuário #${uid}`,
          cardNumber: stat?.card?.cardNumber || stat?.card?.last4 || '-',
          title: tx.title,
          subtitle: tx.subtitle,
          method: tx.method,
          amount,
          createdAt: tx.createdAt
        });
      }
    }

    const members = Array.from(memberStatsMap.values()).sort(
      (a, b) => b.totalDonated - a.totalDonated
    );

    const enrichedServices = services.map((srv) => ({
      ...srv,
      confirmedCount: confirmedCountByService.get(String(srv.id)) || 0
    }));

    const activeCardsCount = blackCards.filter((c) => !c.blocked).length;
    const blockedCardsCount = blackCards.filter((c) => Boolean(c.blocked)).length;

    return res.json({
      ok: true,
      summary: {
        totalMembers: users.length,
        totalTithe,
        totalOffering,
        totalDonated: totalTithe + totalOffering,
        totalDeposit,
        activeCardsCount,
        blockedCardsCount,
        totalCardsCount: blackCards.length,
        totalNfcSpent,
        nfcPaymentsCount: nfcPayments.length,
        totalPrayers: prayers.length,
        totalConfirmations: attendances.length
      },
      topDonors: members.slice(0, 5),
      lowestDonors: [...members].sort((a, b) => a.totalDonated - b.totalDonated).slice(0, 5),
      members,
      services: enrichedServices,
      nfcPayments,
      prayers
    });
  } catch (err) {
    console.error('Erro em GET /api/admin/dashboard:', err);
    return res.status(500).json({ error: 'Erro ao carregar dashboard administrativo.' });
  }
});

// Editar culto existente pelo ID




// Limpar todos os pedidos de oração via POST
app.post('/api/admin/prayers/clear', async (req, res) => {
  try {
    await prisma.prayerLike.deleteMany({});
    const deleted = await prisma.prayer.deleteMany({});
    return res.json({
      ok: true,
      deletedCount: Number(deleted?.count || 0),
      message: `${Number(deleted?.count || 0)} pedido(s) de oração removido(s).`
    });
  } catch (err) {
    console.error('Erro em POST /api/admin/prayers/clear:', err);
    return res.status(500).json({ error: 'Erro ao limpar pedidos de oração.' });
  }
});





// Certifique-se de que o CORS do Express permite PUT e Authorization:
// app.use(cors({ origin: '*', methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'], allowedHeaders: ['Content-Type', 'Authorization'] }));

app.put('/api/admin/services/:id', async (req, res) => {
  const serviceId = decodeURIComponent(String(req.params?.id || '').trim());
  console.log('[PUT /api/admin/services/:id] INICIO', {
    serviceId,
    userId: req.user?.id,
    body: req.body
  });

  try {
    if (!serviceId) {
      return res.status(400).json({ ok: false, error: 'ID do culto é obrigatório.' });
    }

    const existing = await prisma.service.findUnique({ where: { id: serviceId } });
    if (!existing) {
      return res.status(404).json({ ok: false, error: `Culto "${serviceId}" não encontrado.` });
    }

    const body = req.body || {};

    const rawDay = body.dayLabel !== undefined ? body.dayLabel : body.day;
    const rawTime = body.timeLabel !== undefined ? body.timeLabel : body.time;
    const rawTitle = body.title;
    const rawTheme = body.theme !== undefined ? body.theme : body.category;
    const rawDescription = body.description;
    const rawParticipants = body.participants;

    const nextDayLabel =
      rawDay !== undefined && String(rawDay).trim() !== ''
        ? String(rawDay).trim()
        : existing.dayLabel;

    const nextTimeLabel =
      rawTime !== undefined && String(rawTime).trim() !== ''
        ? String(rawTime).trim()
        : existing.timeLabel;

    const nextTitle =
      rawTitle !== undefined && String(rawTitle).trim() !== ''
        ? String(rawTitle).trim()
        : existing.title;

    const nextTheme =
      rawTheme !== undefined && String(rawTheme).trim() !== ''
        ? String(rawTheme).trim()
        : existing.theme;

    const nextDescription =
      rawDescription !== undefined && String(rawDescription).trim() !== ''
        ? String(rawDescription).trim()
        : existing.description;

    const parsedParticipants = Number(rawParticipants);
    const nextParticipants =
      rawParticipants !== undefined && Number.isFinite(parsedParticipants)
        ? Math.max(0, Math.trunc(parsedParticipants))
        : existing.participants;

    const updated = await prisma.service.update({
      where: { id: serviceId },
      data: {
        dayLabel: nextDayLabel,
        timeLabel: nextTimeLabel,
        title: nextTitle,
        theme: nextTheme,
        description: nextDescription,
        participants: nextParticipants
      }
    });

    console.log('[PUT /api/admin/services/:id] UPDATED_OK', updated);

    const snapshot = typeof buildFullSnapshot === 'function'
      ? await buildFullSnapshot(req.user.id)
      : undefined;

    return res.status(200).json({
      ok: true,
      message: 'Culto atualizado com sucesso.',
      service: updated,
      ...(snapshot ? { data: snapshot } : {})
    });
  } catch (err) {
    console.error('[PUT /api/admin/services/:id] ERRO:', err);
    return res.status(500).json({
      ok: false,
      error: 'Erro ao atualizar dados do culto.',
      detail: err?.message || 'Erro desconhecido'
    });
  }
});



app.post('/api/admin/services', async (req, res) => {
  try {
    const title = String(req.body?.title || '').trim();
    const dayLabel = String(req.body?.dayLabel || req.body?.day || 'Domingo').trim();
    const timeLabel = String(req.body?.timeLabel || req.body?.time || '19h30').trim();
    const category = String(req.body?.category || req.body?.theme || `Culto de ${dayLabel}`).trim();
    const theme = String(req.body?.theme || req.body?.category || `Culto de ${dayLabel}`).trim();
    const description = String(
      req.body?.description || `${title} — ${dayLabel} às ${timeLabel}.`
    ).trim();
    const participants = Number(req.body?.participants ?? 0);

    if (!title) {
      return res.status(400).json({ error: 'Título do culto é obrigatório.' });
    }

    const baseSlug = title
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'culto';

    const id = String(req.body?.id || `${baseSlug}-${Date.now().toString().slice(-4)}`).trim();

    const created = await prisma.service.create({
      data: {
        id,
        title,
        dayLabel,
        timeLabel,
        category,
        theme,
        description,
        participants: Number.isFinite(participants) ? Math.max(0, Math.trunc(participants)) : 0
      }
    });

    return res.status(201).json({
      ok: true,
      message: 'Culto criado com sucesso.',
      service: created,
      data: { service: created }
    });
  } catch (err) {
    console.error('Erro em POST /api/admin/services:', err);
    return res.status(500).json({ error: 'Erro ao criar culto no banco de dados.' });
  }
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