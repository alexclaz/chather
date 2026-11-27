<script setup lang="ts">
/** Global office shortcuts (the keys come from useKeybinds). */
const { state, setMicMode, requestCam, setPtt, focusChat, showNotice, walkTo, myDeskId } = useOffice()
const { is, binds, label } = useKeybinds()

const DOUBLE_TAP_MS = 320
let lastTalkDown = 0
let lastCamDown = 0

/** Hold = talk; two quick taps = toggle between push-to-talk and open microphone. */
function talkDown(e: KeyboardEvent) {
  if (e.repeat) return
  if (state.micMode === 'off') {
    showNotice(tr('keys.notice.micDisconnected'), 2500)
    return
  }
  const now = Date.now()
  if (now - lastTalkDown < DOUBLE_TAP_MS) {
    lastTalkDown = 0
    const open = state.micMode !== 'open'
    setPtt(false)
    setMicMode(open ? 'open' : 'ptt')
    showNotice(open
      ? tr('keys.notice.micOpen', { key: label('pushToTalk') })
      : tr('keys.notice.micClosed', { key: label('pushToTalk') }), 2500)
    return
  }
  lastTalkDown = now
  setPtt(true)
}

function camDown(e: KeyboardEvent) {
  if (e.repeat) return
  const now = Date.now()
  if (now - lastCamDown < DOUBLE_TAP_MS) {
    lastCamDown = 0
    requestCam(!state.local.cam)
    return
  }
  lastCamDown = now
}

function goToMyDesk() {
  const desk = deskById(myDeskId() ?? '')
  if (desk) walkTo(desk.x, desk.y, true)
  else showNotice(tr('keys.notice.noDesk'), 2500)
}

function onKeyDown(e: KeyboardEvent) {
  const typing = isTypingTarget(e)
  if (is('pushToTalk', e)) {
    // letter keys are ignored while typing in the chat
    if (!(typing && isCharacterBind(binds.pushToTalk))) talkDown(e)
    return
  }
  if (typing || e.repeat) return
  if (is('toggleCam', e)) camDown(e)
  else if (is('chat', e)) {
    e.preventDefault()
    focusChat()
  }
  else if (is('myDesk', e)) goToMyDesk()
  else if (is('emoji', e)) state.emojiOpen = !state.emojiOpen
  else if (is('people', e)) state.sidePanel = state.sidePanel === 'people' ? null : 'people'
  else if (is('guilds', e)) state.guildsOpen = !state.guildsOpen
}

function onKeyUp(e: KeyboardEvent) {
  if (is('pushToTalk', e)) setPtt(false)
}

function onBlur() {
  setPtt(false)
}

onMounted(() => {
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('blur', onBlur)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('keyup', onKeyUp)
  window.removeEventListener('blur', onBlur)
})
</script>

<template>
  <span class="hidden" />
</template>
