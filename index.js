const express = require('express');
const mongoose = require('mongoose');
const swaggerUi = require('swagger-ui-express');
const swaggerDoc = require('./openapi.json');

const { autenticar, apenasAdmin } = require('./middleware/auth');
const crud = require('./routes/crud');
const authRoutes = require('./routes/auth');
const usuarioRoutes = require('./routes/usuario');
const loginRoutes = require('./routes/login');
const Cliente = require('./models/Cliente');
const Tecnico = require('./models/Tecnico');
const OrdemServico = require('./models/OrdemServico');

const app = express();
app.use(express.json());

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/assistencia_tecnica';
const PORT = process.env.PORT || 3000;

// Documentação Swagger: http://localhost:3000/api-docs
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDoc));

// Rotas públicas (login e cadastro)
app.use('/auth/v1', authRoutes);

// Rotas protegidas (exigem token)
app.use('/login/v1', autenticar, loginRoutes);                    // a própria conta
app.use('/usuario/v1', autenticar, apenasAdmin, usuarioRoutes);    // gerenciar usuários (só admin)
app.use('/cliente/v1', autenticar, crud(Cliente, '', id => OrdemServico.exists({ cliente: id })));
app.use('/tecnico/v1', autenticar, apenasAdmin, crud(Tecnico, '', id => OrdemServico.exists({ tecnico: id }))); // só admin
app.use('/ordem/v1', autenticar, crud(OrdemServico, 'cliente tecnico'));

// Tratamento de erros
app.use((err, req, res, next) => {
  if (err.code === 11000) {
    return res.status(409).json({ erro: 'E-mail já cadastrado' });
  }
  if (err.name === 'ValidationError' || err.name === 'CastError') {
    return res.status(400).json({ erro: err.message });
  }
  console.error(err);
  res.status(500).json({ erro: 'Erro interno do servidor' });
});

mongoose.connect(MONGO_URI)
  .then(() => {
    console.log('MongoDB conectado');
    app.listen(PORT, () => console.log(`API rodando em http://localhost:${PORT}`));
  })
  .catch(err => { console.error('Falha ao conectar no MongoDB:', err.message); process.exit(1); });
