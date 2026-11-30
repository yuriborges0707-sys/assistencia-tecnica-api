const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const mongoose = require('mongoose');
const swaggerUi = require('swagger-ui-express');
const swaggerDoc = require('./openapi.json');
const { EM_ANDAMENTO } = require('./utils/disponibilidade');
const Cliente = require('./models/Cliente');
const Tecnico = require('./models/Tecnico');
const OrdemServico = require('./models/OrdemServico');

OrdemServico.exists({
  cliente: id,
  status: { $in: EM_ANDAMENTO }
})
OrdemServico.exists({
  tecnico: id,
  status: { $in: EM_ANDAMENTO }
})

swaggerDoc.servers = [
  {
    url: 'https://assistencia-tecnica-api-7ky4.onrender.com',
    description: 'Servidor de produção'
  }
];

const { autenticar, permitir } = require('./middleware/auth');
const { rotaNaoEncontrada, tratarErros } = require('./middleware/erros');
const authRoutes = require('./routes/auth');
const loginRoutes = require('./routes/login');
const usuarioRoutes = require('./routes/usuario');
const clienteRoutes = require('./routes/cliente');
const tecnicoRoutes = require('./routes/tecnico');
const pecaRoutes = require('./routes/peca');
const ordemRoutes = require('./routes/ordem');
const dashboardRoutes = require('./routes/dashboard');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/assistencia_tecnica';
const PORT = process.env.PORT || 3000;
const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:5500,http://127.0.0.1:5500';

const app = express();
app.set('json spaces', 2);

app.use(cors({
  origin: CORS_ORIGIN.split(',').map(origem => origem.trim()),
  exposedHeaders: ['X-Total-Count', 'X-Total-Pages']
}));

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDoc, {
  customSiteTitle: 'API Assistência Técnica',
  customCss: '.swagger-ui .topbar { display: none }',
  swaggerOptions: {
    persistAuthorization: true,
    docExpansion: 'list',
    filter: true,
    displayRequestDuration: true,
    // Roda no navegador: depois de um login feito pelo Swagger, aplica o token
    // sozinho (como se tivesse clicado em Authorize e colado o token).
    // Precisa ser "function", pois o swagger-ui-express copia o texto dela para a página.
    responseInterceptor: function (res) {
      if (res.ok && /\/auth\/v1\/login$/.test(res.url) && res.body && res.body.token) {
        window.ui.preauthorizeApiKey('bearerAuth', res.body.token);
      }
      return res;
    }
  }
}));

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(express.json({ limit: '100kb' }));

app.get('/health', (req, res) => {
  const conectado = mongoose.connection.readyState === 1;
  res.status(conectado ? 200 : 503).json({ status: conectado ? 'ok' : 'indisponivel' });
});

app.use('/auth/v1', authRoutes);
app.use('/login/v1', autenticar, loginRoutes);
app.use('/usuario/v1', autenticar, permitir('admin'), usuarioRoutes);
app.use('/cliente/v1', autenticar, permitir('admin', 'atendente'), clienteRoutes);
app.use('/tecnico/v1', autenticar, tecnicoRoutes);
app.use('/peca/v1', autenticar, pecaRoutes);
app.use('/ordem/v1', autenticar, ordemRoutes);
app.use('/dashboard/v1', autenticar, permitir('admin', 'atendente'), dashboardRoutes);

app.use(rotaNaoEncontrada);
app.use(tratarErros);

mongoose.connect(MONGO_URI)
  .then(() => {
    console.log('MongoDB conectado');
    app.listen(PORT, () => console.log(`API rodando em http://localhost:${PORT}`));
  })
  .catch(err => {
    console.error('Falha ao conectar no MongoDB:', err.message);
    process.exit(1);
  });
