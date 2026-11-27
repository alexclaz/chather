import type en from '../en/auth'

export default {
  'auth.title': 'Entrar · Chather',
  'auth.tagline': 'Ande, converse e colabore com o time',
  'auth.tab.login': 'ENTRAR',
  'auth.tab.register': 'CRIAR CONTA',
  'auth.field.name': 'Nome',
  'auth.field.email': 'E-mail',
  'auth.field.password': 'Senha',
  'auth.submit.login': 'START',
  'auth.submit.register': 'CRIAR CONTA',
  'auth.submit.loading': 'AGUARDE…',
  'auth.error.generic': 'Algo deu errado. Tente novamente.',
  'auth.error.badCredentials': 'E-mail ou senha incorretos.',
  'auth.error.blocked': 'Sua conta está bloqueada. Fale com o administrador.',
  'auth.error.companyDisabled': 'O acesso da sua empresa está desativado.',
  'auth.error.shortPassword': 'A senha precisa ter pelo menos 8 caracteres.',
  'auth.error.emailTaken': 'Este e-mail já está cadastrado.',
  'auth.error.deactivated': 'Sua conta foi desativada. Fale com o administrador.',
} satisfies Record<keyof typeof en, string>
