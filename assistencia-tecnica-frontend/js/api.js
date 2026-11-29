const api = axios.create({ baseURL: API_URL, timeout: 15000 });

const sessao = {
  get token() {
    return localStorage.getItem('token');
  },
  get usuario() {
    try {
      return JSON.parse(localStorage.getItem('usuario'));
    } catch {
      return null;
    }
  },
  salvar(token, usuario) {
    localStorage.setItem('token', token);
    localStorage.setItem('usuario', JSON.stringify(usuario));
  },
  limpar() {
    localStorage.removeItem('token');
    localStorage.removeItem('usuario');
  }
};

api.interceptors.request.use(config => {
  if (sessao.token) config.headers.Authorization = `Bearer ${sessao.token}`;
  return config;
});

api.interceptors.response.use(
  resposta => resposta,
  erro => {
    const rotaDeLogin = erro.config?.url?.startsWith('/auth/');
    const senhaIncorreta = erro.response?.data?.erro === 'Senha atual incorreta';
    if (erro.response?.status === 401 && !rotaDeLogin && !senhaIncorreta) {
      sessao.limpar();
      location.replace('index.html');
    }
    return Promise.reject(erro);
  }
);

function mensagemErro(erro) {
  if (!erro.response) return 'Não foi possível conectar à API.';
  return erro.response.data?.erro || 'Ocorreu um erro inesperado.';
}

const errosDeCampo = erro => erro.response?.data?.campos ?? {};
