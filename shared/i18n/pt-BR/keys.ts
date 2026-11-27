import type en from '../en/keys'

export default {
  'keys.group.general': 'Geral',
  'keys.group.voice': 'Voz e vídeo',
  'keys.group.arena': 'Arena',
  'keys.group.paintball': 'Paintball',

  'keys.action.chat': 'Abrir o chat',
  'keys.action.emoji': 'Emojis',
  'keys.action.people': 'Pessoas',
  'keys.action.guilds': 'Guildas',
  'keys.action.interact': 'Interagir (mesa, mural…)',
  'keys.action.myDesk': 'Ir para minha mesa',
  'keys.action.pushToTalk': 'Falar (segurar) · 2x abre/fecha o mic',
  'keys.action.toggleCam': 'Câmera (2x rápido)',
  'keys.action.punch': 'Soco',
  'keys.action.kick': 'Chute',
  'keys.action.energy': 'Energia',
  'keys.action.spin': 'Giro',
  'keys.action.block': 'Defesa (segurar)',
  'keys.action.shoot': 'Atirar (segurar = rajada)',

  'keys.key.space': 'Espaço',
  'keys.key.shiftLeft': 'Shift esq.',
  'keys.key.shiftRight': 'Shift dir.',
  'keys.key.ctrlLeft': 'Ctrl esq.',
  'keys.key.ctrlRight': 'Ctrl dir.',
  'keys.key.altLeft': 'Alt esq.',
  'keys.key.altRight': 'Alt dir.',
  'keys.key.numpad': 'Num {key}',

  'keys.err.reserved': '{key} é reservada (movimento, reações ou chat).',
  'keys.err.modifierOnly': 'Modificador sozinho só vale para falar ou defender.',

  'keys.help.mic': '🎙 Microfone: segure {key} para falar (push-to-talk). Aperte {key} duas vezes rápido para deixar o microfone aberto, e duas vezes de novo para voltar ao push-to-talk. Para desconectar o microfone, use o botão do mic na barra.',
  'keys.help.cam': '📷 Câmera: aperte {key} duas vezes rápido para ligar (pede confirmação) ou desligar.',
  'keys.capturing': 'aperte…',
  'keys.help.footer': 'Dá para usar combinações (ex.: ⌘/Ctrl + tecla). Movimento (WASD / setas, + Shift = patinete), reações (1–8), Enter e Esc são fixos.',
  'keys.reset': 'Restaurar padrões',

  'keys.notice.micDisconnected': '🔌 Microfone desconectado — conecte no botão do microfone',
  'keys.notice.micOpen': '🎙 Microfone ABERTO — {key} 2x para fechar',
  'keys.notice.micClosed': '🔇 Microfone fechado — segure {key} para falar',
  'keys.notice.noDesk': '🪑 Você ainda não tem mesa — escolha uma livre e reivindique',
} satisfies Record<keyof typeof en, string>
