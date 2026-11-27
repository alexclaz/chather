import type en from '../en/err'

export default {
  'err.adminOnly': 'Acesso restrito a administradores.',
  'err.superadminOnly': 'Acesso restrito ao superadmin.',
  'err.name': 'Informe um nome com pelo menos 2 caracteres.',
  'err.color': 'Cor inválida.',
  'err.email': 'E-mail inválido.',
  'err.invalid.hair': 'Cabelo inválido.',
  'err.invalid.skin': 'Tom de pele inválido.',
  'err.invalid.hairStyle': 'Penteado inválido.',
  'err.invalid.outfit': 'Roupa inválida.',
  'err.invalid.accessory': 'Acessório inválido.',
  'err.invalid.pet': 'Pet inválido.',
  'err.invalid.petStyle': 'Raça/cor do pet inválida.',
} satisfies Record<keyof typeof en, string>
